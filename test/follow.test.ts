// A file of a shared hub that somebody has open, renamed, moved or trashed by anybody: the live document goes with it,
// and nothing typed is lost (server/openFiles.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { ChangeSet } from "@codemirror/state";
import { Folder, identity } from "../server/folder.ts";
import { openFiles } from "../server/openFiles.ts";
import { serveShared } from "../server/shared.ts";
import { tempDir } from "./helpers.ts";
import { listening, portOf } from "./server.ts";
import { openStream } from "./stream.ts";

type Fields = Record<string, unknown>;

const START = "k = 1\ngain = 2\n";

/** The hub "Furuta Lab", shared, and a way to open a window on one of its files. */
async function share(t: TestContext) {
  const folder = new Folder(tempDir("julix-follow-"), { hub: true });
  folder.create(".paperboat/hub.toml", 'id = "h_furuta"\n');
  folder.create("main.jl", START);
  const shared = serveShared(folder, (req) => {
    const session = req.headers.cookie;
    return session ? { session, name: session, color: 1 } : undefined;
  });
  const streams = new AbortController();
  t.after(() => {
    streams.abort();
    shared.close();
    fs.rmSync(folder.root, { recursive: true, force: true });
  });
  await listening(shared.server);
  const url = `http://127.0.0.1:${portOf(shared.server)}`;
  async function open(who: string, file = "main.jl") {
    const window = crypto.randomUUID(),
      headers = { cookie: who, origin: url, "content-type": "application/json" },
      events: Fields[] = [];
    // what this window calls its file: the page takes a new name as it is told one (client/live.ts)
    let name = file,
      stream: AbortController;
    async function listen() {
      stream = new AbortController();
      const response = await openStream(`${url}/events?window=${window}`, {
        headers,
        signal: AbortSignal.any([stream.signal, streams.signal]),
      });
      let text = "";
      void (async () => {
        for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
          text += chunk;
          const parts = text.split("\n\n");
          text = parts.pop()!;
          for (const part of parts) {
            if (!part.startsWith("data: ")) continue;
            const event = JSON.parse(part.slice(6)) as Fields;
            if (event.type === "file") name = event.at as string;
            events.push(event);
          }
        }
      })().catch(() => {});
    }
    await listen();
    let joined: Fields = {};
    const post = async (route: string, body: Fields = {}) => {
      const response = await fetch(`${url}/${route}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ ...body, path: name, window }),
      });
      return { status: response.status, body: (await response.json()) as Fields };
    };
    let text = "";
    return {
      events,
      post,
      async join() {
        const answer = await post("join");
        if (answer.body?.at) name = answer.body.at as string;
        if (answer.status === 200) {
          joined = answer.body;
          text = answer.body.text as string;
        }
        return answer;
      },
      /** Puts `insert` at the start of the file, from where this window stands. */
      async type(insert: string) {
        const answer = await post("steps", {
          session: joined.session,
          epoch: joined.epoch,
          version: joined.version,
          steps: [ChangeSet.of({ from: 0, insert }, text.length).toJSON()],
        });
        if (answer.status === 200) {
          text = insert + text;
          joined = { ...joined, version: answer.body.version };
        }
        return answer;
      },
      leaveStream: () => stream.abort(),
      listen,
    };
  }
  const trashed = () => folder.trashed()[0].id;
  return { folder, url, open, trashed, read: (file: string) => fs.readFileSync(path.join(folder.root, file), "utf8") };
}

async function until<T>(what: string, look: () => T | undefined): Promise<T> {
  for (let i = 0; i < 800; i++) {
    const found = look();
    if (found !== undefined) return found;
    await delay(10);
  }
  throw new Error(`Timed out: ${what}`);
}
const told = (events: Fields[], what: (e: Fields) => boolean) => until("an event", () => events.find(what));

test("a renamed or moved file takes its people and what they type with it", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae"),
    sam = await w.open("Sam");
  await rae.join();
  await sam.join();
  const list = async (tabs: string) =>
    (await (await fetch(`${w.url}/tree?${tabs}`, { headers: { cookie: "Kim" } })).json()) as Fields;
  assert.deepEqual((await list("tab=main.jl")).moved, {});
  fs.mkdirSync(path.join(w.folder.root, "sim"));
  fs.renameSync(path.join(w.folder.root, "main.jl"), path.join(w.folder.root, "sim/model.jl"));
  for (const page of [rae, sam]) {
    const moved = await told(page.events, (e) => e.type === "file" && e.at === "sim/model.jl");
    assert.equal(moved.path, "main.jl"); // said under the name the window had
  }
  assert.equal((await rae.type("# Rae\n")).status, 200);
  assert.equal(w.read("sim/model.jl"), `# Rae\n${START}`);
  assert.ok(!fs.existsSync(path.join(w.folder.root, "main.jl")), "the old name stays gone");
  const step = await told(sam.events, (e) => e.type === "live-steps");
  assert.equal(step.path, "sim/model.jl");
  // a page that only has a tab of it learns the new name as it lists the files again
  assert.deepEqual((await list("tab=main.jl&tab=never.jl")).moved, { "main.jl": "sim/model.jl" });
  // somebody who opens it by its new name has the same document
  const kim = await w.open("Kim", "sim/model.jl");
  const joined = (await kim.join()).body;
  assert.equal(joined.text, `# Rae\n${START}`);
  assert.equal(joined.version, 1);
});

test("a line the page was told is saved is in a recovery copy once another program's save drops it", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae");
  await rae.join();
  assert.equal((await rae.type("mine = 4\n")).status, 200);
  await told(rae.events, (e) => e.type === "live-saved");
  // another program saves what it had read before the line was typed
  fs.writeFileSync(path.join(w.folder.root, "main.jl"), "k = 1\ngain = 6\n");
  await told(rae.events, (e) => e.type === "live-steps" || e.type === "live-resync");
  const dir = path.join(w.folder.data, "recovery");
  const copies = fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".jl"));
  assert.deepEqual(
    copies.map((name) => fs.readFileSync(path.join(dir, name), "utf8")),
    [`mine = 4\n${START}`],
  );
});

test("a file opened by its new name before the rename was noticed is still one document", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae");
  const first = (await rae.join()).body;
  fs.renameSync(path.join(w.folder.root, "main.jl"), path.join(w.folder.root, "model.jl"));
  const sam = await w.open("Sam", "model.jl");
  const second = (await sam.join()).body;
  assert.equal(second.session, first.session);
  await told(rae.events, (e) => e.type === "file" && e.at === "model.jl");
});

test("a file opened as it comes back from the trash, before that was noticed, is still one document", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae");
  const first = (await rae.join()).body;
  w.folder.trash("main.jl");
  const entry = w.trashed();
  await told(rae.events, (e) => e.type === "file" && e.trash === entry);
  w.folder.restore(entry);
  const sam = await w.open("Sam");
  assert.equal((await sam.join()).body.session, first.session);
  await told(rae.events, (e) => e.type === "file" && e.at === "main.jl" && !e.trash);
  assert.equal((await rae.type("# Rae\n")).status, 200);
  await told(sam.events, (e) => e.type === "live-steps");
  assert.equal(w.read("main.jl"), `# Rae\n${START}`);
});

// another program may take the file between the share's write and its reading the file back
for (const gone of ["trashed", "renamed"] as const)
  test(`a file ${gone} just as the share has written it is followed, not taken for lost`, async (t) => {
    const w = await share(t);
    const rae = await w.open("Rae");
    await rae.join();
    const read = w.folder.read.bind(w.folder);
    let entry = "";
    let done = false;
    t.mock.method(w.folder, "read", (...of: Parameters<Folder["read"]>) => {
      if (!done && w.read("main.jl").startsWith("# late\n")) {
        done = true;
        if (gone === "renamed") w.folder.rename("main.jl", "other.jl");
        else {
          w.folder.trash("main.jl");
          entry = w.trashed();
        }
      }
      return read(...of);
    });
    await rae.type("# late\n");
    assert.ok(done);
    const said = await told(rae.events, (e) => e.type === "file" && (e.lost === true || !!e.trash || e.at !== e.path));
    const at = gone === "renamed" ? "other.jl" : "main.jl";
    assert.deepEqual([said.lost, said.at, said.trash], [false, at, entry || undefined]);
    if (entry) {
      w.folder.restore(entry);
      await told(rae.events, (e) => e.type === "file" && e.at === at && !e.trash);
    }
    assert.equal((await rae.type("# more\n")).status, 200);
    assert.equal(w.read(at), `# more\n# late\n${START}`);
  });

test("a trashed file is held until it is back, and a new one of its name is another file", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae");
  await rae.join();
  w.folder.trash("main.jl");
  const entry = w.trashed();
  await told(rae.events, (e) => e.type === "file" && e.trash === entry);
  await told(rae.events, (e) => e.type === "live-held" && e.why === "Moved to the trash");
  assert.equal((await rae.type("# late\n")).status, 409);
  assert.deepEqual((await rae.join()).body, { busy: true, trash: entry });

  w.folder.restore(entry);
  await told(rae.events, (e) => e.type === "file" && e.at === "main.jl" && !e.trash);
  assert.equal((await rae.type("# late\n")).status, 200, "what was typed goes in once the file is back");
  assert.equal(w.read("main.jl"), `# late\n${START}`);

  // again, and somebody makes a new file of that name meanwhile
  rae.events.length = 0;
  w.folder.trash("main.jl");
  const second = w.trashed();
  await told(rae.events, (e) => e.type === "file" && e.trash === second);
  w.folder.create("main.jl", "other = 1\n");
  const sam = await w.open("Sam");
  assert.equal((await sam.join()).body.text, "other = 1\n");
  assert.equal((await rae.type("# never\n")).status, 409);
  const back = w.folder.restore(second).path;
  await told(rae.events, (e) => e.type === "file" && e.at === back);
  assert.equal((await rae.type("# mine\n")).status, 200);
  assert.equal(w.read(back), `# mine\n# late\n${START}`);
  assert.equal(w.read("main.jl"), "other = 1\n");
});

test("a window that was away finds its file, renamed or in the trash", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae");
  await rae.join();
  async function away(change: () => void) {
    rae.leaveStream();
    await delay(1300); // nobody is on it: the document is let go
    change();
    await rae.listen();
  }
  await away(() => fs.renameSync(path.join(w.folder.root, "main.jl"), path.join(w.folder.root, "model.jl")));
  assert.deepEqual((await rae.join()).body, { busy: true, at: "model.jl" });
  assert.equal((await rae.join()).body.text, START);
  await away(() => w.folder.trash("model.jl"));
  const entry = w.trashed();
  assert.deepEqual((await rae.join()).body, { busy: true, trash: entry });
  w.folder.restore(entry);
  const restored = await rae.join();
  assert.equal(restored.status, 200);
  assert.equal(restored.body.text, START);
});

test("a folder back from the trash with a link in a file's place ends the sharing for nobody", async (t) => {
  const w = await share(t);
  fs.mkdirSync(path.join(w.folder.root, "sim"));
  for (const file of ["sim/a.jl", "sim/b.jl"]) fs.writeFileSync(path.join(w.folder.root, file), START);
  const rae = await w.open("Rae", "sim/a.jl"),
    sam = await w.open("Sam", "sim/b.jl");
  await rae.join();
  await sam.join();
  w.folder.trash("sim");
  const entry = w.trashed();
  for (const page of [rae, sam]) await told(page.events, (e) => e.type === "file" && e.trash === entry);
  // another program leaves a link out of the hub where the second file was
  const outside = path.join(tempDir("julix-outside-"), "x.jl");
  t.after(() => fs.rmSync(path.dirname(outside), { recursive: true, force: true }));
  fs.writeFileSync(outside, "outside\n");
  const kept = w.folder.inTrash(entry, "sim/b.jl");
  fs.rmSync(kept);
  fs.symlinkSync(outside, kept);
  w.folder.restore(entry);
  await told(sam.events, (e) => e.type === "file" && e.lost === true);
  assert.deepEqual((await sam.join()).body, { busy: true, lost: true });
  assert.equal((await rae.join()).status, 200);
  assert.equal((await rae.type("# Rae\n")).status, 200);
  assert.equal(w.read("sim/a.jl"), `# Rae\n${START}`);
  assert.equal(fs.readFileSync(outside, "utf8"), "outside\n");
});

test("a trash entry that fails to come back leaves the others to be looked at", async (t) => {
  const folder = new Folder(tempDir("julix-follow-"), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'id = "h_furuta"\n');
  const set: string[] = [],
    back: string[] = [];
  const files = openFiles(
    folder,
    {
      moved() {},
      deleted() {},
      trashed: (_path: string, entry: string) => void set.push(entry),
      restored(entry: string) {
        if (entry === set[0]) throw new Error("no");
        back.push(entry);
      },
      window: () => ({ refused: { status: 403, body: null } }),
    },
    { saw() {}, nodeAt: () => undefined, renamed() {} },
  );
  for (const file of ["a.jl", "b.jl"]) {
    folder.create(file, START);
    const doc = files.open(
      file,
      () => true,
      () => {},
    );
    folder.trash(file);
    // gone at two looks
    doc.refresh();
    doc.refresh();
    await until("set aside", () => (set.length > (file === "a.jl" ? 0 : 1) ? true : undefined));
  }
  for (const entry of set) folder.restore(entry);
  const said = t.mock.method(console, "error", () => {});
  await files.sweep();
  assert.deepEqual(back, [set[1]]);
  assert.equal(said.mock.callCount(), 1);
});

test("a file chosen again after it was renamed or trashed is found, by a page that never saw the change", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae");
  await rae.join();
  assert.equal((await rae.type("# Rae\n")).status, 200); // a save: the file is another one than any list saw
  rae.leaveStream();
  await delay(1300); // nobody is on it
  fs.renameSync(path.join(w.folder.root, "main.jl"), path.join(w.folder.root, "model.jl"));
  // a tab behind another is chosen: a new connection, which knows only the old name
  const again = await w.open("Rae");
  assert.deepEqual((await again.join()).body, { busy: true, at: "model.jl" });
  assert.equal((await again.join()).body.text, `# Rae\n${START}`);
  again.leaveStream();
  await delay(1300);
  w.folder.trash("model.jl");
  const later = await w.open("Rae", "model.jl");
  assert.deepEqual((await later.join()).body, { busy: true, trash: w.trashed() });
  assert.equal((await (await w.open("Rae", "never.jl")).join()).status, 404);
});

test("a deleted file's inode on a new file is no rename: the tab is held and the new file keeps its bytes", async (t) => {
  const w = await share(t);
  const rae = await w.open("Rae");
  await rae.join();
  const main = path.join(w.folder.root, "main.jl");
  const { ino } = fs.statSync(main);
  // deleted for good, then files made until the drive gives one the same number
  fs.rmSync(main);
  let taken = "";
  for (let i = 0; i < 2000 && !taken; i++) {
    fs.writeFileSync(path.join(w.folder.root, `made-${i}.jl`), "other = 1\n");
    if (fs.statSync(path.join(w.folder.root, `made-${i}.jl`)).ino === ino) taken = `made-${i}.jl`;
  }
  if (!taken) return t.skip("this drive gave no new file the deleted one's inode");
  await told(rae.events, (e) => e.type === "file" && e.lost === true);
  assert.deepEqual(
    rae.events.filter((e) => e.type === "file" && e.at !== "main.jl"),
    [],
    "the tab stays on its own name",
  );
  assert.equal((await rae.type("# unsent\n")).status, 409);
  assert.deepEqual((await rae.join()).body, { busy: true, lost: true });
  assert.equal(w.read(taken), "other = 1\n");
  assert.ok(!fs.existsSync(main), "nothing is written back");
  // a file at its place again is the tab's own, as anywhere
  fs.writeFileSync(main, START);
  await told(rae.events, (e) => e.type === "file" && e.lost === false);
  assert.equal((await rae.join()).status, 200);
});

test("where a drive keeps no birth time, a file written later is another file", () => {
  const was = { dev: 1, ino: 2, birthtimeMs: 0, mtimeMs: 100, size: 3 };
  assert.equal(identity({ ...was }), identity(was)); // a rename leaves both
  assert.notEqual(identity({ ...was, mtimeMs: 200 }), identity(was));
  assert.notEqual(identity({ ...was, size: 4 }), identity(was));
  // with one, the time it was made tells them apart however they were written
  assert.notEqual(identity({ ...was, birthtimeMs: 60 }), identity({ ...was, birthtimeMs: 50 }));
  assert.equal(identity({ ...was, birthtimeMs: 50, mtimeMs: 900 }), identity({ ...was, birthtimeMs: 50 }));
});
