// A save keeps a link pointing to its file: that file gets the new text, with its own permissions and mode. A link never
// leads a save out of the opened folder, and one to no file is refused. The server's routes: a script, Save as, a
// Board, a results file and a file opened by its path.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { mock, test } from "node:test";
import { quietCli, tempDir } from "./helpers.ts";
import { boardNamed, noService, titleOf } from "./pbrService.ts";
import { startServer } from "./server.ts";

const skip =
  (process.platform === "win32" && "a link takes a right Windows doesn't give") ||
  (process.getuid?.() === 0 && "root writes anywhere");
async function open(results = false) {
  const tmp = tempDir("julix-link-"),
    ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(path.join(ws, "lib"), { recursive: true });
  quietCli(cli);
  const at = (p: string) => path.join(ws, p);
  fs.writeFileSync(at("lib/a.jl"), "a = 1\n");
  fs.chmodSync(at("lib/a.jl"), 0o755);
  fs.symlinkSync("lib/a.jl", at("a.jl"));
  fs.writeFileSync(path.join(tmp, "outside.jl"), "outside\n");
  fs.symlinkSync("../outside.jl", at("out.jl"));
  fs.symlinkSync("none.jl", at("gone.jl"));
  const app = await startServer(ws, { tmp, bin: cli, results });
  return {
    ...app,
    tmp,
    at,
    text: (p: string) => fs.readFileSync(at(p), "utf8"),
    link: (p: string) => fs.readlinkSync(at(p)),
    put: (p: string, body: object) => app.call("PUT", `/api/file?path=${p}`, body),
  };
}

test("a script's save and Save as go to the file a link points to, and the link stays", { skip }, async () => {
  const app = await open();
  try {
    const was = await app.call("GET", "/api/file?path=a.jl");
    const r = await app.put("a.jl", { text: "a = 2\n", base: was.json.hash });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(app.text("lib/a.jl"), "a = 2\n");
    assert.equal(app.link("a.jl"), "lib/a.jl");
    assert.equal(fs.statSync(app.at("lib/a.jl")).mode & 0o7777, 0o755);
    // changed on disk since: asked over the file the link points to
    fs.writeFileSync(app.at("lib/a.jl"), "elsewhere\n");
    assert.equal((await app.put("a.jl", { text: "a = 3\n", base: r.json.hash })).status, 409);
    const as = await app.call("POST", "/api/saveas", { path: app.at("a.jl"), text: "a = 4\n" });
    assert.equal(as.status, 200, JSON.stringify(as.json));
    assert.equal(app.text("lib/a.jl"), "a = 4\n");
    assert.equal(app.link("a.jl"), "lib/a.jl");
    // the read-only check is the file's
    fs.chmodSync(app.at("lib/a.jl"), 0o444);
    const no = await app.put("a.jl", { text: "a = 5\n" });
    assert.deepEqual([no.status, no.json.error], [403, "a.jl is read-only"]);
    assert.equal(app.text("lib/a.jl"), "a = 4\n");
  } finally {
    await app.close();
  }
});

test("a link never leads a save out of the opened folder, also one changed while saving", { skip }, async () => {
  const app = await open();
  const outside = () => fs.readFileSync(path.join(app.tmp, "outside.jl"), "utf8");
  try {
    assert.ok((await app.put("out.jl", { text: "new\n" })).status >= 400);
    const as = await app.call("POST", "/api/saveas", { path: app.at("out.jl"), text: "new\n" });
    assert.deepEqual([as.status, as.json.error], [403, "out.jl is a link that leads out of the folder"]);
    assert.equal(app.link("out.jl"), "../outside.jl");
    // pointed out after the server looked at it, while the new text is being written
    const write = fs.writeFileSync;
    const moved = mock.method(fs, "writeFileSync", (to: fs.PathOrFileDescriptor, data: string, o?: object) => {
      write(to, data, o as fs.WriteFileOptions);
      fs.rmSync(app.at("a.jl"));
      fs.symlinkSync("../outside.jl", app.at("a.jl"));
    });
    try {
      const r = await app.put("a.jl", { text: "new\n" });
      assert.deepEqual([r.status, r.json.error], [403, "a.jl is a link that leads out of the folder"]);
    } finally {
      moved.mock.restore();
    }
    assert.equal(outside(), "outside\n");
    assert.equal(app.text("lib/a.jl"), "a = 1\n");
    assert.deepEqual(
      fs.readdirSync(app.tmp).filter((n) => n.endsWith(".tmp")),
      [],
    );
  } finally {
    await app.close();
  }
});

test("a save through a link to no file is refused in plain words, and nothing is made", { skip }, async () => {
  const app = await open();
  try {
    for (const [method, route, body] of [
      ["PUT", "/api/file?path=gone.jl", { text: "new\n" }],
      ["POST", "/api/saveas", { path: app.at("gone.jl"), text: "new\n" }],
    ] as const) {
      const r = await app.call(method, route, body);
      assert.deepEqual([r.status, r.json.error], [403, "gone.jl is a link to a file that isn't there"], route);
      assert.equal(r.json.id, "julix.msg.file-not-written");
    }
    assert.equal(app.link("gone.jl"), "none.jl");
    assert.equal(fs.existsSync(app.at("none.jl")), false);
  } finally {
    await app.close();
  }
});

test("a results file saved onto a link, and a file opened by a link's path, keep the link", {
  skip: skip || noService,
}, async () => {
  const app = await open(true);
  try {
    fs.writeFileSync(app.at("lib/r.pbr"), "old");
    fs.symlinkSync("lib/r.pbr", app.at("r.pbr"));
    const r = await app.call("POST", "/api/boards/save", {
      path: app.at("r.pbr"),
      results: boardNamed("Linked"),
      replace: true,
    });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(titleOf(app.at("lib/r.pbr")), "Linked");
    assert.equal(app.link("r.pbr"), "lib/r.pbr");
    // from outside the folder too; a link to no file is refused
    const save = (name: string) =>
      app.call("POST", "/api/boards/save", {
        path: path.join(app.tmp, name),
        results: boardNamed("Again"),
        replace: true,
      });
    fs.mkdirSync(path.join(app.tmp, "kept"));
    fs.writeFileSync(path.join(app.tmp, "kept/s.pbr"), "old");
    fs.symlinkSync("kept/s.pbr", path.join(app.tmp, "s.pbr"));
    assert.equal((await save("s.pbr")).status, 200);
    assert.equal(titleOf(path.join(app.tmp, "kept/s.pbr")), "Again");
    assert.equal(fs.readlinkSync(path.join(app.tmp, "s.pbr")), "kept/s.pbr");
    fs.symlinkSync("kept/none.pbr", path.join(app.tmp, "gone.pbr"));
    const gone = await save("gone.pbr");
    assert.deepEqual([gone.status, gone.json.id], [400, "julix.msg.file-not-written"]);
    assert.match(gone.json.error, /link/);
    assert.equal(fs.readlinkSync(path.join(app.tmp, "gone.pbr")), "kept/none.pbr");
    assert.deepEqual(fs.readdirSync(path.join(app.tmp, "kept")), ["s.pbr"]);
    const opened = await app.call("POST", "/api/open", { path: app.at("a.jl") });
    assert.equal(opened.status, 200, JSON.stringify(opened.json));
    assert.equal((await app.put(opened.json.path, { text: "a = 2\n" })).status, 200);
    assert.equal(app.text("a.jl"), "a = 2\n");
    assert.equal(app.link("a.jl"), "lib/a.jl");
  } finally {
    await app.close();
  }
});

test("a linked Board is listed, saved through its link, and keeps the link when renamed", { skip }, async () => {
  const app = await open();
  try {
    const board = { name: "Compare", columns: 6, cards: [] };
    assert.equal((await app.call("PUT", "/api/boards/compare", { board })).status, 200);
    await app.call("GET", "/api/boards"); // writes what was waiting
    const boards = ".julix/boards";
    fs.renameSync(app.at(`${boards}/compare.toml`), app.at("lib/compare.toml"));
    fs.symlinkSync("../../lib/compare.toml", app.at(`${boards}/compare.toml`));
    fs.writeFileSync(app.at("outside.toml"), "");
    fs.symlinkSync("../../../outside.jl", app.at(`${boards}/out.toml`));
    const listed = (await app.call("GET", "/api/boards")).json;
    assert.deepEqual(
      [listed.boards.map((b: { file: string }) => b.file), listed.bad],
      [["compare"], []],
      "a link that leads out is no Board",
    );
    assert.equal((await app.call("PUT", "/api/boards/compare", { board: { ...board, columns: 8 } })).status, 200);
    await app.call("GET", "/api/boards");
    assert.match(app.text("lib/compare.toml"), /columns = 8/);
    assert.equal(app.link(`${boards}/compare.toml`), "../../lib/compare.toml");
    const renamed = await app.call("POST", "/api/boards/compare/rename", { name: "Other" });
    assert.equal(renamed.status, 200, JSON.stringify(renamed.json));
    assert.equal(app.link(`${boards}/other.toml`), "../../lib/compare.toml");
    assert.match(app.text("lib/compare.toml"), /name = "Other"/);
    assert.deepEqual(fs.readdirSync(app.at(boards)).sort(), ["other.toml", "out.toml"]);
  } finally {
    await app.close();
  }
});
