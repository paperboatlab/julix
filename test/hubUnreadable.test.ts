// A hub whose own file, `.paperboat/hub.toml`, can't be read for a moment (a cloud or network drive still fetching it:
// no access, busy, an empty placeholder), is not a plain folder; nor is a folder the hub list has whose file has no id,
// or isn't there at all (the drive has not brought it yet). On every way in the person is told which hub and why and
// nothing is opened or written; a hub that is open stays open as it is; what is no hub is still a plain folder.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { mountShared } from "../server/gateway.ts";
import { hubAt, HubUnreadable } from "../server/hubs.ts";
import { JuliaSession } from "../server/session.ts";
import { fakeCli, quietCli, tempDir } from "./helpers.ts";
import { BOARD, HUB, list, names, put, under } from "./hubFiles.ts";
import { startServer } from "./server.ts";

const THEN = { skip: process.platform === "win32" };
/** How the file is spoiled, what the person is told, and whether the test can run here (no access is not
 *  enforced for root). */
const SHUT = { status: 503, id: "julix.msg.hub-unreadable" };
const HOW = {
  unreadable: { ...SHUT, why: /permission denied/, skip: THEN.skip || process.getuid?.() === 0 },
  empty: { ...SHUT, why: /empty/, skip: THEN.skip },
  "without an id": { ...SHUT, why: /has no id/, skip: THEN.skip },
  "not there": { status: 410, id: "julix.msg.not-a-hub", why: /isn't a hub/, skip: THEN.skip },
} as const;
const NOW = ["unreadable", "empty", "without an id", "not there"] as const;
const file = (lab: string) => path.join(lab, ".paperboat", "hub.toml");
const spoil = (lab: string, how: (typeof NOW)[number]) => {
  if (how === "unreadable") fs.chmodSync(file(lab), 0);
  else if (how === "not there") fs.rmSync(file(lab));
  else fs.writeFileSync(file(lab), how === "empty" ? "" : 'name = "Furuta Lab"\n');
};
const mend = (lab: string) => {
  if (fs.existsSync(file(lab))) fs.chmodSync(file(lab), 0o644);
  fs.writeFileSync(file(lab), HUB);
};

/** A hub, as a person has one: its Boards, a script to trash, one in a folder of it. */
function makeHub(dir: string) {
  put(dir, ".paperboat/hub.toml", HUB);
  put(dir, ".paperboat/julix/boards/mine.toml", BOARD);
  put(dir, "pendulum.jl", "x = 1\n");
  put(dir, "gone.jl", "y = 2\n");
  put(dir, "sub/fit.jl", "2\n");
}
/** `paperboat hub list`, which names the hub, as `notHub` while its folder has no hub.toml, as Paperboat's does. */
const listing = (tmp: string, lab: string) => {
  const hub = { id: "h_furuta", name: "Furuta Lab", path: lab, shown: lab, place: "local" };
  const list = (h: object) => `echo '${JSON.stringify([h])}'`;
  return fakeCli(
    path.join(tmp, "paperboat"),
    `#!/bin/sh
case "$1 $2" in
  "hub list") if [ -e '${file(lab)}' ]; then ${list(hub)}; else ${list({ ...hub, missing: true, notHub: true })}; fi ;;
  *) echo '[]' ;;
esac
`,
  );
};
const nothingPlain = (lab: string) => {
  for (const d of [lab, path.join(lab, "sub")])
    assert.equal(fs.existsSync(path.join(d, ".julix")), false, `no .julix/ made in ${path.basename(d)}`);
};

for (const how of NOW)
  test(`a hub whose hub.toml is ${how} opens nowhere as a plain folder: by a folder, an id or a file in it`, {
    skip: HOW[how].skip,
  }, async () => {
    const tmp = tempDir("julix-unreadable-");
    const lab = path.join(tmp, "lab"),
      other = path.join(tmp, "other");
    makeHub(lab);
    fs.mkdirSync(other);
    const mine = under(lab, ".paperboat/julix");
    const { call, close } = await startServer(other, { tmp, home: path.join(tmp, "pbhome"), bin: listing(tmp, lab) });
    try {
      spoil(lab, how);
      const was = (await call("GET", "/api/workspace")).json.workspace;
      const recent = (await call("GET", "/api/recent")).json;
      // a folder refused for being on the list is named as the list names it
      const listed = how === "not there" || how === "without an id";
      const lab_ = listed ? /Furuta Lab/ : /lab/;
      const ways = [
        ["by a folder", lab_, () => call("POST", "/api/workspace", { kind: "folder", path: lab })],
        ["by an id", /Furuta Lab/, () => call("POST", "/api/workspace", { kind: "hub", id: "h_furuta" })],
        ["by a file in it", lab_, () => call("POST", "/api/open", { path: path.join(lab, "sub", "fit.jl") })],
        ["by a file at its top", lab_, () => call("POST", "/api/open", { path: path.join(lab, "gone.jl") })],
      ] as const;
      // the list's entry stands for its folder and the files directly in it; a file that can't be read, for all of it
      for (const [way, who, go] of ways.filter(([way]) => !listed || way !== "by a file in it")) {
        const r = await go();
        assert.equal(r.status, HOW[how].status, way);
        assert.equal(r.json.id, HOW[how].id, way);
        assert.match(r.json.error, who, `${way}: names the hub`);
        assert.match(r.json.error, HOW[how].why, `${way}: and why`);
        assert.deepEqual((await call("GET", "/api/workspace")).json.workspace, was, `${way}: nothing opened`);
      }
      assert.deepEqual((await call("GET", "/api/recent")).json, recent, "no recent entry");
      nothingPlain(lab);
      assert.deepEqual(under(lab, ".paperboat/julix"), mine, "the hub's own files as they were");
      // once it can be read, the same ways in open the hub
      mend(lab);
      assert.deepEqual((await call("POST", "/api/workspace", { kind: "folder", path: lab })).json.kind, "hub");
    } finally {
      try {
        fs.chmodSync(file(lab), 0o644);
      } catch {}
      await close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

for (const how of NOW)
  test(`a hub that is open stays one, as it is, when its hub.toml reads ${how}: Open in Julix, a page load, Open folder`, {
    skip: HOW[how].skip,
  }, async (t) => {
    const restarted = t.mock.method(JuliaSession.prototype, "restart");
    const tmp = tempDir("julix-stays-");
    const lab = path.join(tmp, "lab");
    makeHub(lab);
    const { call, close, url } = await startServer(lab, {
      tmp,
      home: path.join(tmp, "pbhome"),
      bin: listing(tmp, lab),
    });
    try {
      assert.equal((await call("GET", "/api/workspace")).json.workspace.kind, "hub");
      spoil(lab, how);
      // Malachite's Open in Julix on the running window, and a page that loads (it asks the workspace)
      await fetch(`${url}?open=pendulum.jl`);
      assert.equal((await call("GET", "/api/workspace")).json.workspace.kind, "hub", "a page load");
      // the same folder again, and the same hub by its id: answered as it is, no error
      const folder = await call("POST", "/api/workspace", { kind: "folder", path: lab });
      assert.deepEqual([folder.status, folder.json.kind, folder.json.hub], [200, "hub", "h_furuta"]);
      const byId = await call("POST", "/api/workspace", { kind: "hub", id: "h_furuta" });
      assert.deepEqual([byId.status, byId.json.kind], [200, "hub"]);
      // what is written goes where the hub keeps it
      assert.equal(
        (await call("PUT", "/api/boards/damping", { board: { name: "Damping", cards: [] }, rev: null })).status,
        200,
      );
      const boards = await list(call);
      assert.equal(boards.dir, path.join(lab, ".paperboat", "julix", "boards"));
      assert.deepEqual(names(boards).sort(), ["damping", "mine"]);
      assert.equal((await call("POST", "/api/trash", { path: "gone.jl" })).status, 200);
      assert.equal(fs.readdirSync(path.join(lab, ".paperboat", "trash")).length, 1, "the hub's trash");
      nothingPlain(lab);
      assert.equal(restarted.mock.callCount(), 0, "the Julia session is not ended");
    } finally {
      try {
        fs.chmodSync(file(lab), 0o644);
      } catch {}
      await close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

test("a folder made a hub while Julix is open is a hub from the next page load, unless code runs", async (t) => {
  const busy = t.mock.method(JuliaSession.prototype, "busy", () => true);
  const tmp = tempDir("julix-became-");
  const lab = path.join(tmp, "lab");
  put(lab, "pendulum.jl", "x = 1\n");
  const { call, close } = await startServer(lab, {
    tmp,
    home: path.join(tmp, "pbhome"),
    bin: quietCli(path.join(tmp, "paperboat")),
  });
  const kind = async () => (await call("GET", "/api/workspace")).json.workspace.kind;
  try {
    assert.equal(await kind(), "folder");
    put(lab, ".paperboat/hub.toml", HUB);
    assert.equal(await kind(), "folder", "a run is going: the session stays");
    busy.mock.mockImplementation(() => false);
    assert.equal(await kind(), "hub");
    assert.equal((await list(call)).dir, path.join(lab, ".paperboat", "julix", "boards"));
  } finally {
    await close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a hub the list marks as no hub, or as unreadable, is not called missing when opened by its id", {
  skip: HOW.empty.skip,
}, async () => {
  const tmp = tempDir("julix-marked-");
  const plain = path.join(tmp, "plain"),
    lab = path.join(tmp, "lab");
  put(plain, "pendulum.jl", "x = 1\n");
  makeHub(lab);
  spoil(lab, "empty");
  // as `paperboat hub list --json` gives them: `missing` with why, when the folder is there
  const marked = [
    { id: "h_plain", name: "Plain", path: plain, missing: true, notHub: true },
    { id: "h_furuta", name: "Furuta Lab", path: lab, missing: true, problem: "the file is empty" },
    { id: "h_gone", name: "Gone", path: path.join(tmp, "gone"), missing: true },
  ];
  const bin = fakeCli(
    path.join(tmp, "paperboat"),
    `#!/bin/sh\ncase "$1 $2" in\n  "hub list") echo '${JSON.stringify(marked)}' ;;\n  *) echo '[]' ;;\nesac\n`,
  );
  const { call, close } = await startServer(null, { tmp, home: path.join(tmp, "pbhome"), bin });
  const open = async (id: string) => (await call("POST", "/api/workspace", { kind: "hub", id })).json;
  try {
    const said = await open("h_plain");
    assert.deepEqual([said.id, said.error], ["julix.msg.not-a-hub", "Plain isn't a hub"]);
    assert.equal((await open("h_furuta")).id, "julix.msg.hub-unreadable");
    assert.equal((await open("h_gone")).id, "julix.msg.hub-missing");
    assert.equal((await call("GET", "/api/workspace")).json.workspace, null, "nothing opened");
    nothingPlain(lab);
    assert.equal(fs.existsSync(path.join(plain, ".julix")), false);
  } finally {
    await close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

for (const how of NOW)
  test(`Open in Julix on a window that moved on, hub.toml ${how}: it stays where it is and the person is told`, {
    skip: HOW[how].skip,
  }, async () => {
    const tmp = tempDir("julix-moved-");
    const lab = path.join(tmp, "lab"),
      other = path.join(tmp, "other");
    makeHub(lab);
    fs.mkdirSync(other);
    const { call, close, url } = await startServer(lab, {
      tmp,
      home: path.join(tmp, "pbhome"),
      bin: listing(tmp, lab),
    });
    try {
      assert.equal((await call("POST", "/api/workspace", { kind: "folder", path: other })).json.kind, "folder");
      spoil(lab, how);
      await fetch(`${url}?open=pendulum.jl`);
      const said = (await call("GET", "/api/workspace")).json;
      assert.equal(said.workspace.root, other, "it did not go back");
      assert.equal(said.refused?.id, HOW[how].id);
      assert.match(said.refused.error, HOW[how].why);
      assert.equal((await call("GET", "/api/workspace")).json.refused, undefined, "said once");
      nothingPlain(lab);
    } finally {
      try {
        fs.chmodSync(file(lab), 0o644);
      } catch {}
      await close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

for (const how of NOW)
  test(`Julix started on a hub whose hub.toml is ${how} says so on its Start page and opens nothing`, {
    skip: HOW[how].skip,
  }, async () => {
    const tmp = tempDir("julix-start-");
    const lab = path.join(tmp, "lab");
    makeHub(lab);
    spoil(lab, how);
    const { call, close } = await startServer(lab, { tmp, home: path.join(tmp, "pbhome"), bin: listing(tmp, lab) });
    try {
      const said = (await call("GET", "/api/workspace")).json;
      assert.equal(said.workspace, null, "no workspace: the Start page");
      assert.equal(said.refused?.id, HOW[how].id);
      assert.match(said.refused.error, how === "not there" || how === "without an id" ? /Furuta Lab/ : /lab/);
      assert.match(said.refused.error, HOW[how].why);
      nothingPlain(lab);
      // a reload or a second page is told too
      assert.equal((await call("GET", "/api/workspace")).json.refused?.id, HOW[how].id);
      // and a load once the file can be read opens the hub
      mend(lab);
      const later = (await call("GET", "/api/workspace")).json;
      assert.deepEqual([later.workspace?.kind, later.workspace?.hub, later.refused], ["hub", "h_furuta", undefined]);
      // closed since: it stays closed
      await call("POST", "/api/workspace", { kind: null });
      assert.equal((await call("GET", "/api/workspace")).json.workspace, null);
    } finally {
      try {
        fs.chmodSync(file(lab), 0o644);
      } catch {}
      await close();
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

// Paperboat shares a hub it has on its list: a share asks no list, and takes one with no file or no id as it is
for (const how of ["unreadable", "empty"] as const)
  test(`a shared session does not start on a hub whose hub.toml is ${how}, and names the hub and why`, {
    skip: HOW[how].skip,
  }, async () => {
    const tmp = tempDir("julix-shared-");
    const lab = path.join(tmp, "lab");
    makeHub(lab);
    const grant = { execute: false };
    const person = { actor: "current", name: "Rae", color: 1, session: crypto.randomUUID() };
    try {
      spoil(lab, how);
      await assert.rejects(
        mountShared(lab, grant, () => person),
        (e: Error) => /lab/.test(e.message) && HOW[how].why.test(e.message),
      );
      nothingPlain(lab);
      mend(lab);
      const mount = await mountShared(lab, grant, () => person);
      mount.close();
    } finally {
      try {
        fs.chmodSync(file(lab), 0o644);
      } catch {}
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

test("what the list hasn't got stays a plain folder: no hub.toml, or one with no id", THEN, async () => {
  const tmp = tempDir("julix-nohub-");
  const none = path.join(tmp, "none"),
    docs = path.join(tmp, "docs"),
    other = path.join(tmp, "other"),
    lab = path.join(tmp, "lab");
  put(none, "a.jl", "1\n");
  put(docs, ".paperboat/hub.toml", 'name = "Docs"\n');
  put(docs, "guide/a.jl", "1\n");
  fs.mkdirSync(other);
  makeHub(lab);
  const { call, close } = await startServer(other, { tmp, home: path.join(tmp, "pbhome"), bin: listing(tmp, lab) });
  try {
    for (const dir of [none, docs]) {
      const w = (await call("POST", "/api/workspace", { kind: "folder", path: dir })).json;
      assert.equal(w.kind, "folder", dir);
      assert.equal((await list(call)).dir, path.join(dir, ".julix", "boards"), dir);
    }
    await call("POST", "/api/workspace", { kind: null });
    const opened = await call("POST", "/api/open", { path: path.join(docs, "guide", "a.jl") });
    assert.deepEqual([opened.status, opened.json.workspace.root], [200, path.join(docs, "guide")]);
  } finally {
    await close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a stale entry refuses its folder and the files directly in it, nothing further down", THEN, async () => {
  const tmp = tempDir("julix-stale-");
  const outer = path.join(tmp, "outer"),
    stale = path.join(outer, "stale"),
    other = path.join(tmp, "other");
  makeHub(outer);
  put(stale, "a.jl", "1\n");
  put(stale, "sub/deep/b.jl", "2\n");
  fs.mkdirSync(other);
  const { call, close } = await startServer(other, { tmp, home: path.join(tmp, "pbhome"), bin: listing(tmp, stale) });
  const open = (file: string) => call("POST", "/api/open", { path: path.join(stale, file) });
  const folder = (dir: string) => call("POST", "/api/workspace", { kind: "folder", path: dir });
  try {
    for (const r of [await folder(stale), await open("a.jl")]) assert.equal(r.json.id, "julix.msg.not-a-hub");
    // further down it is as any folder: opened by itself a plain one, a file in it under the hub that holds it
    assert.equal((await folder(path.join(stale, "sub"))).json.kind, "folder");
    await call("POST", "/api/workspace", { kind: null });
    assert.equal((await open("sub/deep/b.jl")).json.workspace.root, outer);
  } finally {
    await close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a hub list that doesn't answer holds a folder two seconds, and it opens as a plain one", THEN, async () => {
  const tmp = tempDir("julix-slowlist-");
  const plain = path.join(tmp, "plain");
  put(plain, "a.jl", "1\n");
  const bin = fakeCli(
    path.join(tmp, "paperboat"),
    `#!/bin/sh\ncase "$1 $2" in\n  "hub list") exec sleep 30 ;;\n  *) echo '[]' ;;\nesac\n`,
  );
  const started = Date.now();
  const { call, close } = await startServer(plain, { tmp, home: path.join(tmp, "pbhome"), bin });
  try {
    assert.equal((await call("GET", "/api/workspace")).json.workspace.kind, "folder");
    const took = Date.now() - started;
    assert.ok(took >= 2000 && took < 8000, `${took} ms`);
  } finally {
    await close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("hubAt answers a hub, none, or unreadable (thrown, naming the hub it is given and why)", THEN, () => {
  const tmp = tempDir("julix-hubat-");
  try {
    const hub = path.join(tmp, "lab");
    makeHub(hub);
    assert.deepEqual(hubAt(hub), { id: "h_furuta", name: "Furuta Lab", path: hub });
    // none: no file, no folder, a file where the folder would be, a file with no id
    assert.equal(hubAt(path.join(tmp, "nothing")), undefined);
    put(tmp, "plain/a.jl", "1\n");
    assert.equal(hubAt(path.join(tmp, "plain")), undefined);
    put(tmp, "blocked/.paperboat", "a file, not a folder\n");
    assert.equal(hubAt(path.join(tmp, "blocked")), undefined);
    put(tmp, "docs/.paperboat/hub.toml", 'name = "Docs"\n');
    assert.equal(hubAt(path.join(tmp, "docs")), undefined);
    // unreadable: empty, and an error that is not "not there" (a folder where the file is)
    fs.writeFileSync(file(hub), " \n");
    assert.throws(
      () => hubAt(hub),
      (e: Error) => e instanceof HubUnreadable && /lab.*empty/.test(e.message),
    );
    assert.throws(() => hubAt(hub, "Furuta Lab"), /Furuta Lab's settings \(the file is empty\)/);
    fs.rmSync(file(hub));
    fs.mkdirSync(file(hub));
    assert.throws(
      () => hubAt(hub, "Furuta Lab"),
      (e: Error) => e instanceof HubUnreadable && e.status === 503,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
