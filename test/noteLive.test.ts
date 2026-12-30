// A note open in a shared hub's page (client/noteLive.ts) while it is renamed, moved, trashed or deleted: the page goes
// on in it under its new name, by Malachite's log or else by the hub's list, and what was typed meanwhile goes with it.
// Malachite and Julix's server are stand-ins here; test/gateway.test.ts has the real ones.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { type TestContext, test } from "node:test";
import { ChangeSet } from "@codemirror/state";
import type * as NoteLive from "../client/noteLive.ts";
import { bundled } from "./bundle.ts";

const { connectNote } = await bundled<typeof NoteLive>("client/noteLive.ts");

/** A hub with Guide.md in it, and a page on the note. The clock moves only as the test says. */
async function page(t: TestContext) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2026-12-24T03:00:00Z") });
  const files = new Map([["Guide.md", "one\n\ntwo\n"]]);
  const log: { time: string; action: string; target: string; details?: { from: string } }[] = [];
  /** The names Malachite answers with where the note has moved (Malachite 0.16 and newer). */
  const says: Record<string, string> = {};
  /** What Julix's own server knows of where a file went. */
  const listed: Record<string, string> = {};
  /** What is in the trash, the oldest first; Malachite lists the newest first, each with its age. */
  const trash: { id: string; path: string; time: string }[] = [];
  const asked: string[] = [];
  /** Malachite answers with an error for now. */
  const broken = { now: false };
  /** The sockets of the page's event streams (the kit's eventSocket). */
  const streams: { onmessage?: (e: { data: string }) => void }[] = [];
  const answer = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { date: new Date().toUTCString() } });
  const before = { fetch: globalThis.fetch, WebSocket: globalThis.WebSocket, location: globalThis.location };
  Object.assign(globalThis, {
    fetch: async (route: string, init?: { method?: string; body: string }) => {
      const { pathname, searchParams } = new URL(route, "http://hub/julix/");
      const path = searchParams.get("path") ?? "";
      asked.push(`${init?.method ?? "GET"} ${pathname}${path && ` ${path}`}`);
      if (pathname === "/julix/tree") return answer(200, { moved: listed });
      if (pathname === "/julix/note") return answer(200, {});
      if (pathname === "/malachite/api/log") return answer(200, log.toReversed());
      if (pathname === "/malachite/api/trash") {
        const aged = trash.map((e) => ({ ...e, age: Date.now() - Date.parse(e.time) }));
        return answer(200, aged.reverse());
      }
      assert.equal(pathname, "/malachite/api/note");
      if (broken.now) return answer(503, {});
      const text = files.get(path);
      if (text === undefined) return says[path] ? answer(409, { moved: says[path] }) : answer(404, {});
      if (init?.method !== "PUT") return answer(200, { text });
      const sent = JSON.parse(init.body);
      if (sent.base !== createHash("sha256").update(text).digest("hex")) return answer(409, {});
      files.set(path, sent.text);
      return answer(200, {});
    },
    location: { href: "http://hub/julix/" },
    WebSocket: class {
      onmessage?: (e: { data: string }) => void;
      constructor() {
        streams.push(this);
      }
      close() {}
    },
  });
  /** Whatever is under way is done. */
  const settled = async () => {
    for (let i = 0; i < 40; i++) await new Promise(setImmediate);
  };
  const note = connectNote("Guide.md", () => assert.fail("access ended"));
  t.after(() => {
    note.close();
    Object.assign(globalThis, before);
  });
  // the server's first message: the stream is open
  streams[0].onmessage?.({ data: ":\n\n" });
  await settled();
  assert.equal(note.session.text, "one\n\ntwo\n");
  return {
    note,
    files,
    log,
    listed,
    says,
    trash,
    asked,
    broken,
    /** Time goes by. */
    async wait(ms: number) {
      t.mock.timers.tick(ms);
      await settled();
    },
    /** The trash takes an entry of this name, now. */
    bin(id: string, path: string) {
      trash.push({ id, path, time: new Date().toISOString() });
    },
    /** Malachite says that these changed. */
    async changed(...changed: string[]) {
      streams.at(-1)?.onmessage?.({ data: `data: ${JSON.stringify({ type: "files", changed })}\n\n` });
      await settled();
    },
    /** The files go there; `told`: by Malachite, which writes it in its log. */
    move(from: string, to: string, told = true) {
      for (const [name, text] of [...files])
        if (name === from || name.startsWith(`${from}/`)) {
          files.delete(name);
          files.set(to + name.slice(from.length), text);
        }
      if (told) log.push({ time: new Date().toISOString(), action: "file.moved", target: to, details: { from } });
    },
    type(words: string, at = note.session.text.length) {
      const { length } = note.session.state.editor.doc;
      note.session.edit(ChangeSet.of({ from: at, insert: words }, length));
    },
  };
}

test("a note that Malachite renames is followed by its log, whatever the hub's list knows", async (t) => {
  const p = await page(t);
  await p.wait(5000);
  p.move("Guide.md", "Notes.md");
  await p.changed("Guide.md", "Notes.md");
  assert.deepEqual([p.note.at, p.note.lost, p.note.trashed], ["Notes.md", false, undefined]);
  p.type("three\n");
  await p.wait(300);
  assert.deepEqual([...p.files], [["Notes.md", "one\n\ntwo\nthree\n"]], "and written under that name only");

  // twice before the page looks, the second time by its folder
  await p.wait(5000);
  p.move("Notes.md", "lab/Notes.md");
  p.move("lab", "bench");
  await p.changed("Notes.md", "lab", "bench");
  assert.equal(p.note.at, "bench/Notes.md");
  // into the trash under its new name
  p.files.delete("bench/Notes.md");
  p.bin("t1", "bench/Notes.md");
  await p.changed("bench/Notes.md");
  assert.deepEqual([p.note.at, p.note.lost, p.note.trashed], ["bench/Notes.md", false, "t1"]);
});

test("a note that Malachite answers with its new name is followed there, and written under it", async (t) => {
  const p = await page(t);
  await p.wait(5000);
  p.move("Guide.md", "Notes.md", false);
  p.says["Guide.md"] = "Notes.md";
  await p.changed("Guide.md", "Notes.md");
  assert.deepEqual([p.note.at, p.note.lost, p.note.trashed], ["Notes.md", false, undefined]);
  p.type("three\n");
  await p.wait(300);
  assert.deepEqual([...p.files], [["Notes.md", "one\n\ntwo\nthree\n"]]);

  // a hidden name is not followed
  p.move("Notes.md", ".private/Notes.md", false);
  p.says["Notes.md"] = ".private/Notes.md";
  await p.changed("Notes.md");
  assert.deepEqual([p.note.at, p.note.lost], ["Notes.md", true]);
  assert.ok(!p.asked.some((a) => a.includes("private")));
});

test("a note that is gone is offered what took it to the trash, never an older entry of its name", async (t) => {
  const p = await page(t);
  // another note of this name went to the trash while the page was open, before the page last read this one
  await p.wait(5000);
  p.bin("old", "Guide.md");
  await p.wait(5000);
  await p.changed("Guide.md");
  // deleted outside the apps: nothing in the trash took it
  p.files.delete("Guide.md");
  await p.changed("Guide.md");
  assert.deepEqual([p.note.lost, p.note.trashed], [true, undefined]);
  // it is there again, and then goes to the trash
  p.files.set("Guide.md", "one\n\ntwo\n");
  await p.wait(2000);
  assert.equal(p.note.lost, false);
  await p.wait(5000);
  p.files.delete("Guide.md");
  p.bin("new", "Guide.md");
  await p.changed("Guide.md");
  assert.deepEqual([p.note.lost, p.note.trashed], [false, "new"]);
});

test("a move before the page read the note says nothing of it", async (t) => {
  const p = await page(t);
  // another note once had this name
  p.log.push({ time: "2026-12-20T10:00:00Z", action: "file.moved", target: "Old.md", details: { from: "Guide.md" } });
  p.files.set("Old.md", "another note\n");
  p.files.delete("Guide.md");
  await p.changed("Guide.md");
  assert.deepEqual([p.note.at, p.note.lost], ["Guide.md", true]);
  assert.equal(p.note.session.text, "one\n\ntwo\n");
});

test("a note moved to a hidden name is no longer there, and the name isn't told", async (t) => {
  const p = await page(t);
  await p.wait(5000);
  p.move("Guide.md", ".private/Guide.md");
  await p.changed("Guide.md");
  await p.wait(1000);
  assert.deepEqual([p.note.at, p.note.lost], ["Guide.md", true]);
  assert.ok(!p.asked.some((a) => a.includes("private")), "nor asked for");
  // back in sight, under another name
  p.move(".private/Guide.md", "Open.md");
  await p.wait(2000);
  assert.deepEqual([p.note.at, p.note.lost], ["Open.md", false]);
});

test("what was typed while the note was nowhere is joined with what others typed in it meanwhile", async (t) => {
  const p = await page(t);
  await p.wait(5000);
  // another program moved it, and the hub's list doesn't know yet
  p.move("Guide.md", "Notes.md", false);
  await p.changed("Guide.md", "Notes.md");
  assert.equal(p.note.lost, true);
  p.type(" mine", "one".length);
  p.files.set("Notes.md", "one\n\ntwo of theirs\n");
  await p.wait(400);
  assert.equal(p.files.has("Guide.md"), false, "never written under the old name");
  p.listed["Guide.md"] = "Notes.md";
  await p.wait(1000);
  assert.deepEqual([p.note.at, p.note.lost], ["Notes.md", false]);
  await p.wait(300);
  assert.deepEqual([...p.files], [["Notes.md", "one mine\n\ntwo of theirs\n"]]);
  assert.equal(p.note.session.text, "one mine\n\ntwo of theirs\n");
});

test("a deleted note is looked for ever less often, typed in or not, and no more once it is closed", async (t) => {
  const p = await page(t);
  p.files.delete("Guide.md");
  await p.changed("Guide.md");
  const looks = () => p.asked.filter((a) => a === "GET /malachite/api/note Guide.md").length;
  const first = looks();
  const at: number[] = [];
  for (let second = 1; second <= 60; second++) {
    p.type("x");
    p.broken.now = second === 7; // one look that is answered with an error doesn't end them
    const was = looks();
    await p.wait(1000);
    if (looks() > was) at.push(second);
  }
  assert.deepEqual(at, [1, 3, 7, 15, 30, 45, 60]);
  assert.equal(looks(), first + 7, "once each time");
  p.note.close();
  await p.wait(60_000);
  assert.equal(looks(), first + 7);
});
