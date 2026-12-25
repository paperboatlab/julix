// What a shared hub answers with is read beneath its folder.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mock, test, type TestContext } from "node:test";
import { Folder } from "../server/folder.ts";
import { liveDocument } from "../server/liveDocument.ts";
import { serveShared } from "../server/shared.ts";

const skip = process.platform === "win32" && "a link takes a right Windows doesn't give";
const PIN = { kind: "variable", name: "mine", time: "2026-01-02T03:04:05Z", type: "Float64", summary: "1.0" };
const BOARDS = ".paperboat/julix/boards";

/** A hub, and a folder beside it with files of the same names that say `other`. */
function places(t: TestContext) {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "read-beneath-")));
  t.after(() => fs.rmSync(top, { recursive: true, force: true }));
  const put = (at: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(top, at)), { recursive: true });
    fs.writeFileSync(path.join(top, at), text);
  };
  put("hub/.paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_beneath"\n');
  put("hub/.paperboat/kept/r.pbr", "other");
  for (const [dir, text] of [
    ["hub/runs", "mine"],
    ["beside", "other"],
  ]) {
    put(`${dir}/r.pbr`, text);
    put(`${dir}/a.jl`, `${text} = 1\n`);
  }
  return { folder: new Folder(path.join(top, "hub"), { hub: true }), put, beside: path.join(top, "beside") };
}

/** Runs `ask`, and says whether a file beneath `at` was opened. */
async function meanwhile<T>(at: string, to: string, ask: () => T | Promise<T>): Promise<T> {
  let opened = 0,
    swapped = false; // readFileSync opens its file by openSync
  const during =
    <A extends unknown[], R>(call: (...a: A) => R) =>
    (...a: A): R => {
      if (swapped || typeof a[0] !== "string" || !`${a[0]}/`.startsWith(`${at}/`)) return call(...a);
      opened++;
      swapped = true;
      fs.renameSync(at, `${at}.aside`);
      fs.symlinkSync(to, at);
      try {
        return call(...a);
      } finally {
        fs.unlinkSync(at);
        fs.renameSync(`${at}.aside`, at);
        swapped = false;
      }
    };
  const mocks = [
    mock.method(fs, "openSync", during(fs.openSync)),
    mock.method(fs, "readFileSync", during(fs.readFileSync as (...a: unknown[]) => unknown)),
  ];
  try {
    return await ask();
  } finally {
    for (const m of mocks) m.mock.restore();
    assert.ok(opened > 0, "a file was opened");
  }
}

test("a shared hub's results files and Boards are read beneath its folder", { skip }, async (t) => {
  const { folder, put, beside } = places(t);
  const mount = serveShared(folder, () => ({ session: "s", name: "Rae", color: 1, execute: false }));
  t.after(() => mount.close());
  await new Promise((done) => mount.server.on("listening", done));
  const at = `http://127.0.0.1:${(mount.server.address() as { port: number }).port}`;
  const asks = async (method: string, route: string, body?: object) => {
    const headers = { origin: at, "content-type": "application/json" };
    const answer = await fetch(at + route, { method, headers, body: body && JSON.stringify(body) });
    return { status: answer.status, body: await answer.json() };
  };
  const results = async () => {
    const { status, body } = await asks("GET", "/api/boards/results?path=runs/r.pbr");
    return { status, text: body.pbr && Buffer.from(body.pbr, "base64").toString() };
  };
  const inHub = (rel: string) => path.join(folder.root, rel);

  assert.deepEqual(await results(), { status: 200, text: "mine" });
  assert.equal((await meanwhile(inHub("runs"), beside, results)).status, 400);
  assert.equal((await meanwhile(inHub("runs/r.pbr"), path.join(beside, "r.pbr"), results)).status, 400);
  // a place in the hub that it doesn't show
  assert.equal((await meanwhile(inHub("runs"), inHub(".paperboat/kept"), results)).status, 404);
  assert.deepEqual(await results(), { status: 200, text: "mine" });

  const board = { name: "Mine", columns: 6, cards: [] };
  assert.equal((await asks("PUT", "/api/boards/plots", { board, rev: null, fresh: true })).status, 200);
  assert.equal((await asks("PUT", "/api/boards/plots/pins/c1", { pin: PIN })).status, 200);
  const list = () => asks("GET", "/api/boards");
  assert.equal((await list()).body.boards[0].board.name, "Mine"); // written, so read from its file from now on
  put("beside/plots.toml", fs.readFileSync(inHub(`${BOARDS}/plots.toml`), "utf8").replace("Mine", "other"));
  put("beside/plots/c1.json", JSON.stringify({ ...PIN, name: "other" }));
  const pinned = () => asks("GET", "/api/boards/plots/pins/c1");
  assert.equal((await pinned()).body.name, "mine");
  assert.equal((await meanwhile(inHub(BOARDS), beside, pinned)).status, 404);
  const listed = await meanwhile(inHub(BOARDS), beside, list);
  assert.deepEqual(
    [listed.body.boards, listed.body.bad.map((b: { file: string }) => b.file)],
    [[], ["plots"]],
    JSON.stringify(listed.body),
  );
  assert.equal((await list()).body.boards[0].board.name, "Mine");
});

test("a live document is its own file's text", { skip }, async (t) => {
  const { folder, put, beside } = places(t);
  put("hub/other/a.jl", "other = 1\n");
  const told: unknown[] = [];
  const doc = liveDocument(
    folder,
    "runs/a.jl",
    () => true,
    (event) => told.push(event),
  );
  const scope = { workspace: folder.root, window: "one", actor: "first", document: "runs/a.jl" };
  const join = () => doc.handle(scope, "join", {});
  assert.equal(join().body?.text, "mine = 1\n");
  // outside the hub, and another file of the hub: no link leads to a live document
  for (const to of [beside, path.join(folder.root, "other")])
    assert.deepEqual(await meanwhile(path.join(folder.root, "runs"), to, join), { status: 409, body: { busy: true } });
  assert.deepEqual(told, []);
  assert.equal(join().body?.text, "mine = 1\n");
});
