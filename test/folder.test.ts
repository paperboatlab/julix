import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Folder, FolderError, hashOf, watchTree } from "../server/folder.ts";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "julix-"));

test("paths stay in the folder, symlinks too", () => {
  const f = new Folder(tmp()), out = tmp();
  fs.symlinkSync(out, path.join(f.root, "link"));
  for (const p of ["../x.jl", "../../etc/passwd", "a/../../x", "link/x.jl", "bad\0"]) assert.throws(() => f.resolve(p), FolderError, p);
  assert.equal(f.resolve("a/b.jl"), path.join(f.root, "a", "b.jl"));
  assert.equal(f.resolve("/etc/passwd"), path.join(f.root, "etc", "passwd"));   // absolute means from the folder
});

test("write, create a free name, rename, trash", () => {
  const f = new Folder(tmp());
  assert.equal(f.create("s.jl", "1"), "s.jl");
  assert.equal(f.create("s.jl", "2"), "s-2.jl");
  f.write("s.jl", "x = 1\n");
  assert.equal(f.read("s.jl"), "x = 1\n");
  f.rename("s-2.jl", "sub/t.jl");
  assert.deepEqual(f.tree().map((e) => e.path), ["sub", "s.jl"]);
  f.trash("s.jl");
  assert.equal(fs.existsSync(path.join(f.root, "s.jl")), false);
  assert.equal(fs.readdirSync(path.join(f.root, ".julix", "trash")).length, 1);
  assert.deepEqual(f.tree().map((e) => e.path), ["sub"]);   // .julix stays out of the tree
  fs.mkdirSync(path.join(f.root, ".malachite"));
  fs.writeFileSync(path.join(f.root, ".malachite", "hub.toml"), "schema = 2\n");
  assert.deepEqual(f.tree().map((e) => e.path), ["sub"]);   // a hub's own files too
});

test("Duplicate copies a file to a free name", () => {
  const f = new Folder(tmp());
  f.write("01.jl", "a = 1\n");
  assert.equal(f.copyIn("01.jl", "01.jl"), "01-2.jl");
  assert.equal(f.read("01-2.jl"), "a = 1\n");
});

test("the watch sees every write, in place or renamed over, ours or not, in new folders too (#53)", async () => {
  const f = new Folder(tmp());
  fs.writeFileSync(path.join(f.root, "a.jl"), "0\n");
  const seen: string[] = [];
  const w = watchTree(f.root, (rel) => seen.push(rel));
  const sees = async (rel: string, write: () => void) => {
    seen.length = 0;
    write();
    for (const end = Date.now() + 3000; !seen.includes(rel); await new Promise((r) => setTimeout(r, 20)))
      if (Date.now() > end) assert.fail(`no change seen for ${rel} (saw ${seen.join(", ") || "none"})`);
  };
  try {
    const a = path.join(f.root, "a.jl");
    for (let i = 0; i < 3; i++) {
      await sees("a.jl", () => f.write("a.jl", `${i}\n`));   // Julix's save: a temp file renamed over
      await sees("a.jl", () => fs.writeFileSync(a, `in place ${i}\n`));   // echo x > a.jl
      await sees("a.jl", () => { fs.writeFileSync(`${a}~`, `${i}\n`); fs.renameSync(`${a}~`, a); });   // another editor's atomic save
    }
    await sees("sub", () => fs.mkdirSync(path.join(f.root, "sub")));
    await sees("sub/b.jl", () => f.write("sub/b.jl", "1\n"));
    await sees("sub/b.jl", () => fs.writeFileSync(path.join(f.root, "sub", "b.jl"), "2\n"));
    await sees("moved", () => fs.renameSync(path.join(f.root, "sub"), path.join(f.root, "moved")));
    await sees("moved/b.jl", () => fs.writeFileSync(path.join(f.root, "moved", "b.jl"), "3\n"));
    // hidden folders and our temp files stay out
    fs.mkdirSync(path.join(f.root, ".julix"));
    await sees("a.jl", () => { fs.writeFileSync(path.join(f.root, ".julix", "x"), "1"); fs.writeFileSync(a, "last\n"); });
    assert.deepEqual(seen.filter((p) => p.startsWith(".") || p.endsWith(".tmp")), []);
  } finally { w.close(); }
});

test("a save names the text it was made over: refused once the file holds something else", () => {
  const f = new Folder(tmp());
  f.write("a.jl", "1\n");
  f.write("a.jl", "2\n", hashOf("1\n"));
  assert.equal(f.read("a.jl"), "2\n");
  fs.writeFileSync(path.join(f.root, "a.jl"), "theirs\n");   // changed elsewhere
  assert.throws(() => f.write("a.jl", "mine\n", hashOf("2\n")), (e: FolderError) => e.status === 409);
  assert.equal(f.read("a.jl"), "theirs\n");
  assert.deepEqual(fs.readdirSync(f.root).filter((n) => n.endsWith(".tmp")), []);   // the refused text's temp file is gone
  f.write("a.jl", "mine\n");   // Keep mine: no base
  assert.equal(f.read("a.jl"), "mine\n");
  f.write("new.jl", "x\n", hashOf("gone"));   // nothing there: nothing to write over
  assert.equal(f.read("new.jl"), "x\n");
});

/** What `watchTree` reports while `act` runs, once it has gone quiet. */
async function seenDuring(w: (changed: (rel: string) => void) => { close(): void }, act: () => void, ms = 400) {
  const seen: string[] = [];
  const h = w((rel) => seen.push(rel));
  try { act(); await new Promise((r) => setTimeout(r, ms)); return seen; } finally { h.close(); }
}

test("the watch doesn't follow a symlinked folder out of the workspace", { skip: process.platform !== "linux" && "Linux's watch" }, async () => {
  const f = new Folder(tmp()), out = tmp();
  fs.mkdirSync(path.join(out, "deep", "er"), { recursive: true });
  const watches: string[] = [];
  const counting = ((p: string, ...rest: unknown[]) => { watches.push(p); return (fs.watch as (...a: unknown[]) => fs.FSWatcher)(p, ...rest); }) as typeof fs.watch;
  const linked = path.join(f.root, "link");
  let seen = await seenDuring((c) => watchTree(f.root, c, counting), () => fs.symlinkSync(out, linked));
  assert.deepEqual(seen, ["link"]);   // the link itself is news, what is behind it is not
  seen = await seenDuring((c) => watchTree(f.root, c, counting), () => fs.writeFileSync(path.join(out, "deep", "er", "secret.txt"), "x"));
  assert.deepEqual(seen, []);
  assert.deepEqual([...new Set(watches)], [f.root]);   // a link there at the start isn't followed either
});

test("out of watches (EMFILE): said in the log, and the folder is scanned instead", { skip: process.platform !== "linux" && "Linux's watch" }, async (t) => {
  const f = new Folder(tmp());
  fs.mkdirSync(path.join(f.root, "sub"));
  const full = (() => { throw Object.assign(new Error("too many open files"), { code: "EMFILE" }); }) as typeof fs.watch;
  const log = t.mock.method(console, "error", () => {});
  const seen = await seenDuring((c) => watchTree(f.root, c, full), () => setTimeout(() => fs.writeFileSync(path.join(f.root, "sub", "a.jl"), "1\n"), 100), 4500);
  assert.ok(seen.includes("sub/a.jl"), seen.join(", "));
  assert.match(String(log.mock.calls[0]?.arguments[0]), /EMFILE.*scanning it every 2 s/);
});

test("on macOS and Windows: fs.watch's recursive, the same paths left out", async () => {
  const f = new Folder(tmp());
  fs.mkdirSync(path.join(f.root, ".julix"));
  fs.mkdirSync(path.join(f.root, "sub"));
  const seen = await seenDuring((c) => watchTree(f.root, c, fs.watch, "darwin"), () => {
    fs.writeFileSync(path.join(f.root, ".julix", "x"), "1");
    f.write("sub/a.jl", "1\n");
  });
  assert.ok(seen.includes("sub/a.jl"), seen.join(", "));
  assert.deepEqual(seen.filter((p) => p.startsWith(".") || p.endsWith(".tmp")), []);
});
