// What someone in a shared hub edits in Julix: its text files, never another app's, a hidden one, the hub's packages or
// anything through a link; and a change made outside meanwhile joins what they are typing (server/liveDocument.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { ChangeSet } from "@codemirror/state";
import { Folder } from "../server/folder.ts";
import { leaves, mountShared } from "../server/gateway.ts";
import { destination, liveDocument } from "../server/liveDocument.ts";
import { lister, serveShared } from "../server/shared.ts";
import { fileText } from "@paperboatlab/collab/text";
import { tempDir } from "./helpers.ts";
import { caller, listening, portOf } from "./server.ts";
import { openStream } from "./stream.ts";

/** The hub "Furuta Lab" holding `files`. */
function hub(t: TestContext, files: Record<string, string>) {
  const folder = new Folder(tempDir("julix-hub-"), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  for (const [name, text] of Object.entries({ ".paperboat/hub.toml": 'id = "h_furuta"\n', ...files }))
    folder.create(name, text);
  return folder;
}

const EDITED = ["main.jl", "sim/pendulum.jl", "notes.txt", "data.csv", "Project.toml"];
const NOT_EDITED = [
  "log.md", // Malachite's
  "flow.psf", // Simplicial's
  ".env",
  ".git/config",
  ".paperboat/hub.toml",
  "sim/.cache/x.jl",
  "packages/mytools/src/mytools.jl", // installed on the host's computer
  "Lib/Gains/gains.jl",
  "other/a.jl", // a hub of its own
];

test("every text file of the hub is edited here, never another app's, a hidden one or a package's", async (t) => {
  const folder = hub(t, {
    ".paperboat/hub.toml": 'id = "h_furuta"\nname = "Furuta Lab"\n\n[packages]\ngains = { path = "lib/gains" }\n',
    "other/.paperboat/hub.toml": 'id = "h_other"\n',
    ...Object.fromEntries([...EDITED, ...NOT_EDITED.filter((f) => f !== ".paperboat/hub.toml")].map((f) => [f, "a\n"])),
  });
  for (const file of EDITED) assert.equal(destination(folder, file), path.join(folder.root, file), file);
  for (const file of NOT_EDITED) assert.throws(() => destination(folder, file), file);
  // nothing through a link, wherever it leads; no other place by any spelling
  const out = tempDir("julix-out-");
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  fs.writeFileSync(path.join(out, "secret.jl"), "s = 1\n");
  fs.symlinkSync(path.join(out, "secret.jl"), path.join(folder.root, "out.jl"));
  fs.symlinkSync(out, path.join(folder.root, "away"));
  fs.symlinkSync(path.join(folder.root, "main.jl"), path.join(folder.root, "alias.jl"));
  for (const file of ["out.jl", "away/secret.jl", "alias.jl", "../secret.jl", path.join(out, "secret.jl"), "sim//x"])
    assert.throws(() => destination(folder, file), file);
  // the listing a page gets: the same files, and no binary one
  folder.create("plot.png", "\u0000\u0001");
  const shared = serveShared(folder, () => ({ session: "s", name: "Rae", color: 1 }));
  t.after(() => shared.close());
  await listening(shared.server);
  const call = caller(`http://127.0.0.1:${portOf(shared.server)}`);
  const { json } = await call("GET", "/access");
  assert.deepEqual([...json.live].sort(), [...EDITED].sort());
  assert.deepEqual((await call("GET", "/tree")).json.live, json.live);
  assert.ok(!JSON.stringify(json.tree).includes(".paperboat"));
  // nor a script nobody here may open; a package's other files are there to be read in their app
  for (const file of ["packages/mytools/src/mytools.jl", "Lib/Gains/gains.jl", "other/a.jl", "alias.jl", "away"])
    assert.ok(!JSON.stringify(json.tree).includes(`"${file}"`), file);
});

test("a change made outside joins the live text as a step: what is being typed stays", (t) => {
  const start = "\ufeffk = 1\r\ngain = 2\r\nt = 0:0.01:5\r\n";
  const folder = hub(t, { "main.jl": start });
  const events: Record<string, unknown>[] = [];
  const doc = liveDocument(
    folder,
    "main.jl",
    () => true,
    (e) => events.push(e),
  );
  const scope = { workspace: folder.root, window: "one", actor: "first", document: "main.jl" };
  // someone types on the first line; the step reaches the file
  const base = doc.order.position;
  const typed = ChangeSet.of({ from: 5, insert: "0" }, fileText.read(start).editor.doc.length);
  assert.equal(doc.handle(scope, "steps", { ...base, steps: [typed.toJSON()] }).status, 200);
  // another app saves the file it had read, its own line changed
  const theirs = folder.read("main.jl").replace("gain = 2", "gain = 2.5  # tuned\r\nk2 = 7");
  events.length = 0;
  fs.writeFileSync(path.join(folder.root, "main.jl"), theirs);
  doc.refresh();
  assert.deepEqual(
    events.map((e) => e.type),
    ["live-steps", "live-saved"],
    "a step to everyone, not a restart",
  );
  assert.equal(doc.content(), theirs);
  assert.equal(doc.head().epoch, base.epoch);
  assert.equal(doc.head().saved, true);
  assert.equal(fs.existsSync(path.join(folder.data, "recovery")), false, "nothing was displaced");
  // a step made before that save is told what it missed, and isn't lost
  const late = doc.handle(scope, "steps", { ...base, version: 1, steps: [typed.toJSON()] });
  assert.equal(late.status, 409);
  assert.equal(((late.body?.steps ?? []) as unknown[]).length, 1);
});

test("endings and a last line that change outside still arrive whole", (t) => {
  for (const [before, after] of [
    ["a\nb\nc\n", "a\r\nb\r\nc\r\n"],
    ["a\nb", "a\nb\n"],
    ["a\nb\n", "a\nb"],
    ["", "a\n"],
    ["one\ntwo\nthree\n", "three\none\n"],
  ]) {
    const folder = hub(t, { "main.jl": before });
    const events: Record<string, unknown>[] = [];
    const doc = liveDocument(
      folder,
      "main.jl",
      () => true,
      (e) => events.push(e),
    );
    fs.writeFileSync(path.join(folder.root, "main.jl"), after);
    doc.refresh();
    assert.equal(doc.content(), after, JSON.stringify([before, after]));
    assert.equal(events[0]?.type, "live-steps", JSON.stringify([before, after]));
  }
});

test("a text that keeps no line of the file is another one: the pages start again from it", (t) => {
  for (const after of ["", "using Plots\nplot(sin)\n"]) {
    const folder = hub(t, { "main.jl": "k = 1\ngain = 2\n" });
    const events: Record<string, unknown>[] = [];
    const doc = liveDocument(
      folder,
      "main.jl",
      () => true,
      (e) => events.push(e),
    );
    const { epoch } = doc.head();
    fs.writeFileSync(path.join(folder.root, "main.jl"), after);
    doc.refresh();
    assert.equal(doc.content(), after);
    assert.deepEqual(
      events.map((e) => e.type),
      ["live-resync"],
    );
    assert.equal(doc.head().epoch, epoch + 1);
  }
});

test("a line typed here that another program's save drops is kept in a recovery copy", (t) => {
  const start = "k = 1\ngain = 2\n",
    line = { from: start.length, insert: "mine = 4\n" };
  for (const [what, change, theirs, kept] of [
    ["a new line", line, "k = 1\ngain = 6\n", true],
    ["a new line, the file as it was", line, start, true],
    ["a changed line", { from: 13, to: 14, insert: "20" }, "k = 5\ngain = 2\n", true],
    ["the program had read the line", line, "k = 1\ngain = 6\nmine = 4\n", false],
    ["nothing was typed", undefined, "k = 1\n", false],
  ] as const)
    for (const another of [false, true]) {
      const folder = hub(t, { "main.jl": start }),
        at = path.join(folder.root, "main.jl");
      const doc = liveDocument(
        folder,
        "main.jl",
        () => true,
        () => {},
      );
      const scope = { workspace: folder.root, window: "one", actor: "first", document: "main.jl" };
      const steps = change ? [ChangeSet.of(change, doc.size()).toJSON()] : [];
      assert.equal(doc.handle(scope, "steps", { ...doc.head(), steps }).status, 200);
      const typed = folder.read("main.jl");
      if (another) fs.rmSync(at); // git puts another file in its place
      fs.writeFileSync(at, theirs);
      doc.refresh();
      assert.equal(doc.content(), theirs, what);
      const dir = path.join(folder.data, "recovery");
      const copies = (fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, encoding: "utf8" }) : [])
        .filter((name) => name.endsWith(".jl"))
        .map((name) => fs.readFileSync(path.join(dir, name), "utf8"));
      assert.deepEqual(copies, kept ? [typed] : [], what);
    }
});

test("while the hub's own file can't be read, its packages stay closed: by the last list read, else all of it", async (t) => {
  const own = ".paperboat/hub.toml";
  const toml = 'id = "h_furuta"\n\n[packages]\ngains = { path = "lib/gains" }\nplant = { path = "linked" }\n';
  const files = { "main.jl": "k = 1\n", "lib/gains/gains.jl": "g = 1\n", "code/plant/plant.jl": "p = 1\n" };
  const folder = hub(t, { [own]: toml, ...files });
  fs.symlinkSync(path.join(folder.root, "code/plant"), path.join(folder.root, "linked"));
  const closed = ["lib/gains/gains.jl", "code/plant/plant.jl"]; // the second as where the named link leads
  const rules = () => {
    assert.ok(destination(folder, "main.jl"));
    for (const file of closed) assert.throws(() => destination(folder, file), /packages/, file);
  };
  rules();
  const at = path.join(folder.root, own);
  for (const lose of [() => fs.writeFileSync(at, ""), () => fs.rmSync(at), () => fs.mkdirSync(at)]) {
    lose();
    rules();
  }
  assert.deepEqual((await lister(folder).list()).live, ["main.jl"]);
  // a hub whose file was never read: nothing is edited, so nothing is offered
  const unread = hub(t, { ...files });
  fs.writeFileSync(path.join(unread.root, own), "");
  for (const file of ["main.jl", ...closed]) assert.throws(() => destination(unread, file), /can't be read/, file);
  assert.deepEqual((await lister(unread).list()).live, []);
});

test("a file that another program moved is found, also right after it was written or while a list is read", async (t) => {
  const folder = hub(t, { "Guide.md": "one\n", "Other.md": "two\n" });
  // a list that is read is given out only once `open` says so
  let open: Promise<void> | undefined;
  const read = folder.treeInTurns.bind(folder);
  folder.treeInTurns = async (seen) => {
    const entries = await read(seen);
    await open;
    return entries;
  };
  const shared = serveShared(folder, () => ({ session: "s", name: "Rae", color: 1 }));
  t.after(() => shared.close());
  await listening(shared.server);
  const call = caller(`http://127.0.0.1:${portOf(shared.server)}`);
  const moved = async (tab: string) => (await call("GET", `/tree?tab=${tab}`)).json.moved;
  await call("GET", "/access");
  const at = (name: string) => path.join(folder.root, name);

  // another program writes it (a new file in its place), a page that reads the new text tells of it, and it moves on;
  // a page that tells of it too late, with nothing at the old name, takes nothing back
  fs.writeFileSync(at("new.tmp"), "one more\n");
  fs.renameSync(at("new.tmp"), at("Guide.md"));
  await call("GET", "/note?path=Guide.md");
  fs.renameSync(at("Guide.md"), at("Notes.md"));
  await call("GET", "/note?path=Guide.md");
  assert.deepEqual(await moved("Guide.md"), { "Guide.md": "Notes.md" });

  // moved after a list has passed it, and asked for while that list is still being read
  let go!: () => void;
  open = new Promise((resolve) => {
    go = resolve;
  });
  const listing = call("GET", "/access");
  await new Promise((resolve) => setTimeout(resolve, 100));
  fs.renameSync(at("Other.md"), at("Else.md"));
  const asked = moved("Other.md");
  await new Promise((resolve) => setTimeout(resolve, 50));
  go();
  assert.deepEqual(await asked, { "Other.md": "Else.md" });
  await listing;

  // into a hidden folder: no page hears where
  fs.mkdirSync(at(".private"));
  fs.renameSync(at("Else.md"), at(".private/Else.md"));
  assert.deepEqual(await moved("Else.md"), {});
});

test("a file type the share leaves to another app has no live text here, also after a rename to it", async (t) => {
  const model = "model Tank\n  Real h;\nend Tank;\n",
    name = ".paperboat/hub.toml";
  const folder = hub(t, { [name]: 'id = "h_furuta"\nschema = 3\n', "main.jl": "k = 1\n", "Tank.mo": model });
  const at = (file: string) => path.join(folder.root, file);
  const person = { actor: "rae", name: "Rae", color: 1, session: "s" };
  /** The hub as `paperboat share` mounts it, and a window in it that opens `file`. */
  async function share(leave?: string[]) {
    const mount = await mountShared(folder.root, { execute: false, leave }, () => person);
    const base = `http://127.0.0.1:${mount.port}`,
      window = crypto.randomUUID(),
      stop = new AbortController();
    t.after(() => {
      stop.abort();
      mount.close();
    });
    const events: Record<string, unknown>[] = [];
    const stream = await openStream(`${base}/events?window=${window}&actor=rae`, { signal: stop.signal });
    void (async () => {
      for await (const chunk of stream.body.pipeThrough(new TextDecoderStream()))
        for (const line of chunk.split("\n")) if (line.startsWith("data: ")) events.push(JSON.parse(line.slice(6)));
    })().catch(() => {});
    const post = async (route: string, body: object) => {
      const r = await fetch(`${base}/${route}`, {
        method: "POST",
        headers: { origin: base, "content-type": "application/json" },
        body: JSON.stringify({ window, ...body }),
      });
      return { status: r.status, body: await r.json().catch(() => null) };
    };
    const live = async () => (await (await fetch(`${base}/tree`)).json()).live as string[];
    return { post, live, events, tree: async () => JSON.stringify((await (await fetch(`${base}/tree`)).json()).tree) };
  }
  // no other app has it (Articula isn't shared): Julix edits it, as any text of the hub
  const alone = await share();
  assert.deepEqual((await alone.live()).sort(), ["Tank.mo", "main.jl"]);
  assert.equal((await alone.post("join", { path: "Tank.mo" })).status, 200);

  assert.equal(leaves, true, "what the share asks before it shares Articula beside this Julix");
  const beside = await share(["mo"]);
  assert.deepEqual(await beside.live(), ["main.jl"]);
  assert.match(await beside.tree(), /"Tank\.mo"/, "listed: a click opens it in its app");
  for (const path of ["Tank.mo", "tank.MO"]) assert.equal((await beside.post("join", { path })).status, 404, path);
  // a script open here becomes a model: its text is let go, and nothing typed here reaches the file any more
  const open = await beside.post("join", { path: "main.jl" });
  assert.equal(open.status, 200);
  fs.renameSync(at("main.jl"), at("Valve.mo"));
  for (let i = 0; i < 100 && !beside.events.some((e) => e.type === "file" && e.lost); i++)
    await new Promise((resolve) => setTimeout(resolve, 100));
  assert.ok(beside.events.some((e) => e.type === "file" && e.lost));
  const { session, epoch, version } = open.body;
  const steps = [ChangeSet.of({ from: 0, insert: "x" }, 6).toJSON()];
  const late = await beside.post("steps", { path: "main.jl", session, epoch, version, steps });
  assert.notEqual(late.status, 200);
  assert.equal(fs.readFileSync(at("Valve.mo"), "utf8"), "k = 1\n");
  assert.ok(!fs.existsSync(at("main.jl")));
  assert.equal((await beside.post("join", { path: "Valve.mo" })).status, 404);
});
