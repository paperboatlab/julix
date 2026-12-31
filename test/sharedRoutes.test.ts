import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Control } from "../server/control.ts";
import { Folder } from "../server/folder.ts";
import { ROUTES } from "../server/main.ts";
import { JuliaSession } from "../server/session.ts";
import { serveShared, type Access } from "../server/shared.ts";
import { GUEST, guestRoute } from "../server/sharedRoutes.ts";
import type { ServerEvent } from "../shared/types.ts";
import { quietCli, setEnv, tempDir } from "./helpers.ts";
import { boardNamed, noService, startService, titleOf } from "./pbrService.ts";
import { openStream } from "./stream.ts";

test("every route of the desktop is listed for a shared hub, and only the open ones answer there", () => {
  assert.deepEqual(Object.keys(GUEST).sort(), [...ROUTES].sort());
  for (const route of ROUTES) {
    const [method, at] = route.split(" ");
    const found = guestRoute(method, at.replace(/:\w+/g, "x"));
    const need = GUEST[route];
    assert.equal(found?.runs, need === "closed" ? undefined : need !== "hub", route);
    assert.equal(found?.host, need === "closed" ? undefined : need === "host", route);
  }
});

/** A shared hub with one person; `asks` sends one of the routes as their page would. */
async function shared(t: TestContext, execute: boolean, home?: string) {
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "guest-routes-")), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_guest"\n');
  folder.create("a.jl", "a = 1\n");
  const user: Access = { session: "s", name: "Rae", color: 1, execute };
  let signedIn = true;
  const mount = serveShared(folder, () => (signedIn ? user : undefined), new Control(), home);
  t.after(() => mount.close());
  await new Promise((done) => mount.server.on("listening", done));
  const { port } = mount.server.address() as { port: number };
  const asks = (route: string, body: object = {}, origin = `http://127.0.0.1:${port}`) => {
    const [method, at] = route.split(" ");
    return fetch(`http://127.0.0.1:${port}${at.replace(/:\w+/g, "x")}`, {
      method,
      headers: { origin, "content-type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(body),
    });
  };
  /** An event stream of the hub, as their page opens one. */
  const hears = (at: string) => openStream(`http://127.0.0.1:${port}${at}`);
  return { asks, hears, folder, user, signOut: () => (signedIn = false) };
}

test("without the permission to run code, only the hub's own routes answer a guest", async (t) => {
  const { asks, signOut } = await shared(t, false);
  for (const route of [...ROUTES, "GET /api/nothing"])
    if (GUEST[route] !== "hub") assert.equal((await asks(route)).status, 403, route);
  signOut();
  assert.equal((await asks("GET /api/boards")).status, 401);
});

test("where the host's home folder is, a guest is never told, also with the permission to run code", async (t) => {
  for (const execute of [false, true]) {
    const { asks } = await shared(t, execute);
    // what tells the host's own page, and the routes of Make a package, which say paths from it
    for (const route of ["GET /api/workspace", "POST /api/make/dry", "POST /api/make"]) {
      const answer = await asks(route, { name: "tools", files: ["a.jl"], where: "hub", licence: "MIT" });
      const text = await answer.text();
      assert.equal(answer.status, 403, route);
      assert.ok(!text.includes(os.homedir()), text);
    }
  }
});

test("a guest who may only edit makes, renames and removes the hub's Boards, as the desktop does", async (t) => {
  const { asks, hears, folder } = await shared(t, false);
  const reader = (await hears("/api/events")).body.getReader();
  t.after(() => void reader.cancel());
  const board = { name: "Plots", columns: 6, cards: [] };
  const made = await (await asks("PUT /api/boards/plots", { board, rev: null, fresh: true })).json();
  assert.equal(made.file, "plots");
  const renamed = await (await asks("POST /api/boards/plots/rename", { name: "Runs" })).json();
  assert.equal(renamed.file, "runs");
  const listed = await (await asks("GET /api/boards")).json();
  assert.deepEqual(
    listed.boards.map((b: { file: string }) => b.file),
    ["runs"],
  );
  // a change made on an older revision is refused, with the Board as it is now
  const stale = await asks("PUT /api/boards/runs", { board: { ...board, name: "Runs" }, rev: "old" });
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).board.name, "Runs");
  // a name that isn't a Board's file reaches nothing else of the hub
  const outside = await asks(`PUT /api/boards/${encodeURIComponent("../../hub")}`, { board, rev: null });
  assert.equal(outside.status, 400);
  assert.equal((await asks("DELETE /api/boards/runs")).status, 200);
  // the Boards' changes are told to them; nothing of the session is
  let heard = "";
  while (!heard.includes('"type":"boards"')) heard += new TextDecoder().decode((await reader.read()).value);
  assert.doesNotMatch(heard, /"type":"(session|run|output|variables)"/);
  assert.deepEqual(folder.read(".paperboat/hub.toml").split("\n")[1], 'name = "Test"');
});

test("a guest who may only edit hears of the hub's files that come and go, whoever wrote them, and not of a save", async (t) => {
  const { asks, hears, folder } = await shared(t, false);
  const reader = (await hears("/api/events")).body.getReader();
  t.after(() => void reader.cancel());
  const events: { type: string; changed?: string[] }[] = [];
  const pump = (async () => {
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read().catch(() => ({ done: true, value: undefined }));
      if (done) return;
      buf += new TextDecoder().decode(value);
      for (let n = buf.indexOf("\n\n"); n >= 0; n = buf.indexOf("\n\n")) {
        const m = /^data: (.*)$/m.exec(buf.slice(0, n));
        buf = buf.slice(n + 2);
        if (m) events.push(JSON.parse(m[1]));
      }
    }
  })();
  t.after(() => void pump.catch(() => {}));
  let seen = 0;
  /** Waits for a `files` event, heard since the last wait, that names `rel`. */
  const says = async (rel: string) => {
    for (let n = 0; !events.slice(seen).some((e) => e.type === "files" && e.changed?.includes(rel)); n++) {
      assert.ok(n < 200, `not heard: ${rel}`);
      await new Promise((done) => setTimeout(done, 25));
    }
    seen = events.length;
  };
  const tree = async () => (await asks("GET /tree")).text();
  // written by hand in the folder, and in a subfolder
  fs.writeFileSync(path.join(folder.root, "out.csv"), "1,2\n");
  await says("out.csv");
  assert.match(await tree(), /"path":"out\.csv"/);
  fs.mkdirSync(path.join(folder.root, "sub"));
  await says("sub"); // watched from now on
  fs.writeFileSync(path.join(folder.root, "sub", "in.csv"), "3\n");
  await says("sub/in.csv");
  assert.match(await tree(), /"path":"sub\/in\.csv"/);
  // saved, in place and as most programs do (a new file over the old): no name came or went, so no page is told
  fs.writeFileSync(path.join(folder.root, "sub", "in.csv"), "3,4\n");
  fs.writeFileSync(path.join(folder.root, "out.csv.tmp"), "5,6\n");
  fs.renameSync(path.join(folder.root, "out.csv.tmp"), path.join(folder.root, "out.csv"));
  await delay(500);
  assert.deepEqual(
    events.slice(seen).filter((e) => e.type === "files"),
    [],
  );
  // renamed, and deleted
  fs.renameSync(path.join(folder.root, "out.csv"), path.join(folder.root, "renamed.csv"));
  await says("renamed.csv");
  assert.match(await tree(), /"path":"renamed\.csv"/);
  fs.rmSync(path.join(folder.root, "sub", "in.csv"));
  await says("sub/in.csv");
  assert.doesNotMatch(await tree(), /in\.csv/);
  // a folder put in another's place: the same name, other files in it
  const made = fs.mkdtempSync(path.join(os.tmpdir(), "made-"));
  t.after(() => fs.rmSync(made, { recursive: true, force: true }));
  fs.mkdirSync(path.join(made, "sub"));
  fs.writeFileSync(path.join(made, "sub", "other.csv"), "7\n");
  fs.renameSync(path.join(folder.root, "sub"), path.join(made, "old"));
  fs.renameSync(path.join(made, "sub"), path.join(folder.root, "sub"));
  await says("sub");
  assert.match(await tree(), /"path":"sub\/other\.csv"/);
});

test("a Board or a pinned card that links out of the hub shows a guest nothing", async (t) => {
  const { asks, folder } = await shared(t, false);
  const boards = path.join(folder.root, ".paperboat/julix/boards");
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "outside-"));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  const board = { name: "Plots", columns: 6, cards: [] };
  await asks("PUT /api/boards/plots", { board, rev: null, fresh: true });
  await asks("GET /api/boards"); // which writes it
  fs.renameSync(path.join(boards, "plots.toml"), path.join(outside, "plots.toml"));
  fs.symlinkSync(path.join(outside, "plots.toml"), path.join(boards, "plots.toml"));
  assert.deepEqual((await (await asks("GET /api/boards")).json()).boards, []);
  assert.equal((await asks("PUT /api/boards/plots", { board, rev: "old" })).status, 404);
  const pin = { kind: "figure", run: "r", n: 1, time: "t", mime: "image/png", picture: "c2VjcmV0" };
  fs.writeFileSync(path.join(outside, "card.json"), JSON.stringify(pin));
  fs.mkdirSync(path.join(boards, "plots"));
  fs.symlinkSync(path.join(outside, "card.json"), path.join(boards, "plots/card.json"));
  assert.equal((await asks("GET /api/boards/plots/pins/card")).status, 404);
});

test("nothing the Boards answer or tell a guest holds where the hub is, also when a write fails", {
  skip: process.getuid?.() === 0 && "root writes anywhere",
}, async (t) => {
  const { asks, hears, folder } = await shared(t, false);
  const reader = (await hears("/api/events")).body.getReader();
  t.after(() => void reader.cancel());
  let said = "";
  const ask = async (route: string, body?: object) => {
    const answer = await asks(route, body);
    const text = await answer.text();
    said += `${route} ${answer.status} ${text}\n`;
    return { status: answer.status, text };
  };
  const board = { name: "Plots", columns: 6, cards: [] };
  const pin = { kind: "figure", run: "r", n: 1, time: "t", mime: "image/png", picture: "c2VjcmV0" };
  await ask("PUT /api/boards/plots", { board, rev: null, fresh: true });
  const listed = JSON.parse((await ask("GET /api/boards")).text); // which writes it
  assert.equal(listed.dir, ".paperboat/julix/boards");
  const boards = path.join(folder.root, ".paperboat/julix/boards");
  // nothing can be written: a waiting change, a rename, a pinned card, a removal
  fs.chmodSync(boards, 0o555);
  try {
    await ask("PUT /api/boards/other", { board, rev: null, fresh: true });
    await ask("GET /api/boards");
    await ask("POST /api/boards/plots/rename", { name: "Runs" });
    await ask("PUT /api/boards/plots/pins/c1", { pin });
    await ask("DELETE /api/boards/plots");
    // and a file that can't be read
    fs.chmodSync(path.join(boards, "plots.toml"), 0o000);
    await ask("GET /api/boards");
    await ask("GET /api/boards/plots/pins/c1");
    await ask("POST /api/boards/plots/rename", { name: "Runs" });
  } finally {
    fs.chmodSync(boards, 0o755); // for the hub to be removed
  }
  while (!said.includes('"type":"board-write"')) said += new TextDecoder().decode((await reader.read()).value);
  assert.match(said, /EACCES|read-only|permission/);
  for (const at of [folder.root, fs.realpathSync(folder.root), os.homedir()]) assert.ok(!said.includes(at), said);
});

/** Paperboat's results service for what `shared` answers. */
async function withService(t: TestContext) {
  const tmp = tempDir("guest-pbr-"),
    stop = await startService(path.join(tmp, "run")),
    back = setEnv({ PAPERBOAT_RUNTIME_DIR: path.join(tmp, "run") });
  t.after(async () => {
    back();
    await stop();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
}
const SAVE = "POST /api/boards/save";
const MANIFEST = (file: string) => `GET /__paperboat/pbr/manifest?path=${encodeURIComponent(file)}`;

test("a guest reads the results files the hub shows, for as long as they are let in, and changes none by the service", {
  skip: noService,
}, async (t) => {
  await withService(t);
  const { asks, hears, folder, signOut } = await shared(t, false);
  const status = async (route: string, body?: object) => (await asks(route, body)).status;
  assert.equal(await status(SAVE, { path: "runs/shown.pbr", results: boardNamed("Shown") }), 200);
  const at = (rel: string) => path.join(folder.root, rel);
  for (const kept of [".paperboat/trash/1/old.pbr", ".hidden/old.pbr"]) {
    fs.mkdirSync(path.dirname(at(kept)), { recursive: true });
    fs.copyFileSync(at("runs/shown.pbr"), at(kept));
    assert.equal(await status(MANIFEST(kept)), 400, kept);
    assert.equal(await status(MANIFEST(`x/../${kept}`)), 400, kept);
  }
  fs.symlinkSync(at(".hidden/old.pbr"), at("link.pbr"));
  assert.equal((await status(MANIFEST("link.pbr"))) >= 400, true);
  assert.equal((await (await asks(MANIFEST("runs/shown.pbr"))).json()).title, "Shown");

  const patch = { app: "julix", title: "Mine" };
  assert.equal(await status("PATCH /__paperboat/pbr/manifest?path=runs/shown.pbr", patch), 403);
  assert.equal(await status(MANIFEST("runs/shown.pbr").replace("manifest", "roots")), 403);

  // the news of a folder ends as the person is let in no more
  const news = await hears("/__paperboat/pbr/events?dir=runs");
  assert.equal(news.status, 200);
  const reader = news.body.getReader();
  t.after(() => reader.cancel().catch(() => {}));
  signOut();
  assert.equal(await status(MANIFEST("runs/shown.pbr")), 401);
  await assert.rejects(async () => {
    while (!(await reader.read()).done);
    throw new Error("ended");
  });
});

test("a guest saves a Board in the hub: under a name that is free, in what the hub lets them change", {
  skip: noService || (process.platform === "win32" && "a link takes a right Windows doesn't give"),
}, async (t) => {
  await withService(t);
  const { asks, folder } = await shared(t, false);
  const at = (rel: string) => path.join(folder.root, rel);
  fs.appendFileSync(at(".paperboat/hub.toml"), '\n[[package]]\nname = "Tools"\npath = "lib/Tools"\n');
  fs.mkdirSync(at("inner/.paperboat"), { recursive: true });
  fs.writeFileSync(at("inner/.paperboat/hub.toml"), "schema = 3\n");
  const beside = fs.mkdtempSync(path.join(os.tmpdir(), "guest-beside-"));
  t.after(() => fs.rmSync(beside, { recursive: true, force: true }));
  fs.symlinkSync(beside, at("out"));
  const save = async (to: string, title: string, replace?: boolean) => {
    const r = await asks(SAVE, { path: to, results: boardNamed(title), replace });
    return { status: r.status, said: await r.json() };
  };
  assert.deepEqual(await save("runs/a.pbr", "One"), { status: 200, said: { path: "runs/a.pbr" } });
  const again = await save("runs/a.pbr", "Two");
  assert.deepEqual([again.status, again.said.id], [409, "julix.msg.board-pbr-exists"]);
  assert.equal(titleOf(at("runs/a.pbr")), "One");
  assert.equal((await save("runs/a.pbr", "Two", true)).status, 200);
  assert.equal(titleOf(at("runs/a.pbr")), "Two");
  const before = fs.readdirSync(folder.root, { recursive: true }).sort();
  for (const to of [
    ".paperboat/a.pbr",
    ".Paperboat/a.pbr",
    "runs/.a.pbr",
    "../a.pbr",
    path.join(beside, "a.pbr"),
    "runs//a.pbr",
    "runs\\a.pbr",
    "packages/a.pbr",
    "lib/Tools/a.pbr",
    "inner/a.pbr",
    "inner/runs/a.pbr",
    "out/a.pbr",
    "a.toml",
  ]) {
    const { status, said } = await save(to, "No", true);
    assert.ok(status >= 400 && status < 500, `${to}: ${status}`);
    assert.ok(!JSON.stringify(said).includes(folder.root), JSON.stringify(said));
  }
  assert.deepEqual(fs.readdirSync(folder.root, { recursive: true }).sort(), before);
  assert.deepEqual(fs.readdirSync(beside), []);
});

test("with the permission, the session's routes answer and the host's stay closed", async (t) => {
  const { asks, signOut } = await shared(t, true);
  for (const route of ROUTES) if (GUEST[route] === "closed") assert.equal((await asks(route)).status, 403, route);
  assert.deepEqual(await (await asks("GET /api/runs")).json(), []);
  assert.deepEqual(await (await asks("GET /api/variables")).json(), []);
  assert.deepEqual(await (await asks("GET /api/debug")).json(), { paused: null });
  // what a route refuses of a desktop page, it refuses of a guest's
  assert.equal((await asks("POST /api/run", { kind: "nothing" })).status, 400);
  assert.equal((await asks("POST /api/run", { kind: "file", path: "../a.jl" })).status >= 400, true);
  // a page elsewhere can't drive it
  assert.equal((await asks("POST /api/run", { kind: "console", code: "1" }, "http://example.invalid")).status, 403);
  signOut();
  assert.equal((await asks("GET /api/runs")).status, 401);
});

test("only the host of a share installs packages, and only where they may run code", async (t) => {
  const { asks, user } = await shared(t, true);
  // nothing to install: what is asked here is who may ask
  const install = async () => (await asks("POST /api/needs/install", { names: [] })).status;
  assert.equal(await install(), 403);
  user.role = "guest";
  assert.equal(await install(), 403);
  user.role = "host";
  assert.equal(await install(), 200);
  user.execute = false;
  assert.equal(await install(), 403);
});

test("a guest who may run code reads a flow run's recorded series, as at the desktop", async (t) => {
  const asked: unknown[][] = [];
  t.mock.method(JuliaSession.prototype, "values", async (...args: unknown[]) => {
    asked.push(args);
    return null;
  });
  const { asks } = await shared(t, true);
  assert.equal((await asks("GET /api/values?name=out&recorded=w_meas")).status, 200);
  assert.deepEqual(asked, [["out", false, "w_meas"]]);
});

const PODMAN = { name: "julia", version: "1.11.9", modes: ["session", "exec"], backends: { podman: { usable: true } } };

test("a share's Julia, its package installs too, is asked for in a container; the host's as before", async (t) => {
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "guest-engine-")), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_guest"\n');
  // a package no depot holds: a start installs it before the session
  folder.create(
    "Manifest.toml",
    '[[deps.Absent]]\ngit-tree-sha1 = "71aa551c5c33f1a4415867fe06b7844faadb0ae9"\nuuid = "159f3aea-2a34-519c-b102-8c37f9878175"\nversion = "1.0.0"\n',
  );
  // the host's own start looks for the packages that come with Julix: a command line that has none to say
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "guest-engine-bin-"));
  const restore = setEnv({ PAPERBOAT_BIN: path.join(bin, "paperboat"), PAPERBOAT_HOME: path.join(bin, "home") });
  quietCli(path.join(bin, "paperboat"));
  t.after(() => {
    restore();
    fs.rmSync(bin, { recursive: true, force: true });
  });
  /** The lease requests of one start, which ends as its session lease fails. */
  async function asked(guest: boolean) {
    const control = new Control();
    const leases: [string, string | undefined][] = [];
    t.mock.method(control, "connect", async () => {});
    t.mock.method(control, "call", async (op: string, args?: { mode?: string; backend?: string }) => {
      if (op === "acquire") leases.push([args!.mode!, args!.backend]);
      if (op === "runtimes.list") return { runtimes: [PODMAN], order: ["podman", "docker", "native"] };
      if (op === "volumes" || op === "ps") return [];
      if (op === "logs") return { text: "JULIX-DONE\n" };
      return { id: "l", state: "failed", error: "ends here" };
    });
    let state = "";
    const session = new JuliaSession(
      folder,
      control,
      (e) => {
        if (e.type === "session") state = e.state;
      },
      { guest },
    );
    session.start(true);
    for (let i = 0; state !== "stopped"; i++) {
      assert.ok(i < 500);
      await delay(10);
    }
    return leases;
  }
  assert.deepEqual(await asked(true), [
    ["exec", "podman"],
    ["session", "podman"],
    ["session", "podman"],
  ]);
  const hosts = await asked(false);
  assert.ok(hosts.some(([mode]) => mode === "session"));
  assert.ok(hosts.every(([, backend]) => backend === undefined));
});

test("a guest's start adds no package to the hub's project", async (t) => {
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "guest-start-")), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_guest"\n');
  const control = new Control();
  const leases: string[] = [];
  t.mock.method(control, "connect", async () => {});
  t.mock.method(control, "call", async (op: string, args?: { mode?: string }) => {
    if (op === "acquire") leases.push(args?.mode ?? "");
    if (op === "runtimes.list") return { runtimes: [PODMAN] };
    if (op === "volumes" || op === "ps") return [];
    return { id: "l", state: "failed", error: "ends here" };
  });
  let state = "";
  const heard = (e: ServerEvent) => {
    if (e.type === "session") state = e.state;
  };
  const session = new JuliaSession(folder, control, heard, { guest: true });
  session.start(true);
  for (let i = 0; state !== "stopped"; i++) {
    assert.ok(i < 500);
    await delay(10);
  }
  // the start and its one retry, and no run of the package manager before them
  assert.deepEqual(leases, ["session", "session"]);
});

/** Julia that is up at once, and answers everything with a figure: nothing reaches paperboatd. */
const figureJulia = (t: TestContext) =>
  t.mock.method(
    JuliaSession.prototype as unknown as { open: () => unknown },
    "open",
    async function (this: JuliaSession) {
      this.state = "running";
      const request = async () => ({ data: { "image/svg+xml": "<svg/>" } });
      return { source: "a.jl", lease: { id: "test-lease" }, rt: { request } };
    },
  );

test("a guest's run says who started it, and what it leaves is kept in the share's folder", async (t) => {
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), "share-")),
    home = path.join(cache, "by-a-link");
  t.after(() => fs.rmSync(cache, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cache, "share"));
  // as on a computer whose cache folder is behind a link
  fs.symlinkSync(path.join(cache, "share"), home, "junction");
  figureJulia(t);
  const { asks, folder } = await shared(t, true, home);
  const run = await (await asks("POST /api/run", { kind: "file", path: "a.jl" })).json();
  assert.equal(run.by, "Rae");
  for (let i = 0; (await (await asks("GET /api/runs")).json())[0]?.state !== "done"; i++) {
    assert.ok(i < 500);
    await delay(10);
  }
  const figure = await asks(`GET /api/figure?run=${run.id}&n=1`);
  assert.equal(figure.status, 200);
  assert.equal(await figure.text(), "<svg/>");
  const kept = path.join(fs.realpathSync(home), "julix", "figures", run.id);
  assert.ok(fs.existsSync(path.join(kept, "1.svg")));
  assert.ok(fs.existsSync(path.join(kept, "run.json")));
  assert.ok(!fs.existsSync(path.join(folder.data, "figures")), "nothing of it among the hub's own");
});

test("the session's events end once the permission to run code is taken away", { timeout: 20000 }, async (t) => {
  figureJulia(t);
  const { hears, user } = await shared(t, true);
  const stream = await hears("/api/events");
  assert.equal(stream.status, 200);
  const reader = stream.body.getReader();
  let text = "";
  while (!text.includes('"type":"session"')) text += new TextDecoder().decode((await reader.read()).value);
  user.execute = false;
  while (!(await reader.read()).done);
});

test("a variable's change that waits is not made once its person may not run code", { timeout: 20000 }, async (t) => {
  const sent: string[] = [];
  let release!: () => void;
  const held = new Promise<void>((done) => (release = done));
  t.mock.method(Control.prototype, "call", async () => ({})); // the session below is nobody's: no paperboatd
  t.mock.method(
    JuliaSession.prototype as unknown as { open: () => unknown },
    "open",
    async function (this: JuliaSession) {
      const request = async (op: string, args?: { code?: string }) => {
        sent.push(args?.code ?? "");
        if (args?.code === "held()") await held;
        return op === "variables" ? [] : {};
      };
      const s = { source: "a.jl", lease: { id: "test-lease" }, rt: { request, close: () => {} } };
      this.state = "running";
      this.variables = [{ name: "gain", type: "Int64", summary: "1" }];
      (this as unknown as { session: Promise<unknown> }).session = Promise.resolve(s);
      return s;
    },
  );
  const { asks, user } = await shared(t, true);
  assert.equal((await asks("POST /api/run", { kind: "console", code: "held()" })).status, 200);
  while (!sent.includes("held()")) await delay(10);
  const write = asks("PUT /api/values", { name: "gain", value: 2 });
  await delay(200); // it waits behind the cell
  user.execute = false;
  release();
  assert.equal((await write).status, 403);
  assert.ok(!sent.some((code) => code.includes("gain")), "nothing of the change reached Julia");
});

test("a script stops once its person is out or may run no more, and nobody else's does", {
  timeout: 30000,
}, async (t) => {
  // Julia that holds a script whose code begins "long" until it is interrupted
  let interrupt = () => {};
  t.mock.method(Control.prototype, "call", async (op: string) => {
    if (op === "interrupt") interrupt();
    return {};
  });
  t.mock.method(
    JuliaSession.prototype as unknown as { open: () => unknown },
    "open",
    async function (this: JuliaSession) {
      const request = async (op: string, args?: { code?: string }) => {
        if (args?.code?.startsWith("long"))
          await new Promise<void>((_, stopped) => (interrupt = () => stopped(new Error("interrupted"))));
        return op === "variables" ? [] : {};
      };
      const s = { source: "a.jl", lease: { id: "test-lease" }, rt: { request, close: () => {} } };
      this.state = "running";
      (this as unknown as { session: Promise<unknown> }).session = Promise.resolve(s);
      return s;
    },
  );
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "guest-stop-")), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_guest"\n');
  const rae: Access = { session: "r", name: "Rae", color: 1, execute: true };
  const sam: Access = { session: "s", name: "Sam", color: 2, execute: true };
  const inHub = new Map([
    ["rae", rae],
    ["sam", sam],
    ["pat", { session: "p", name: "Pat", color: 3, execute: true }], // who looks on
  ]);
  const mount = serveShared(folder, (req) => inHub.get(String(req.headers["x-who"])), new Control());
  t.after(() => mount.close());
  await new Promise((done) => mount.server.on("listening", done));
  const at = `http://127.0.0.1:${(mount.server.address() as { port: number }).port}`;
  const run = async (who: string, code: string) => {
    const answer = await fetch(`${at}/api/run`, {
      method: "POST",
      headers: { origin: at, "x-who": who, "content-type": "application/json" },
      body: JSON.stringify({ kind: "console", code }),
    });
    assert.equal(answer.status, 200);
  };
  const states = async () => {
    const answer = await fetch(`${at}/api/runs`, { headers: { "x-who": "pat" } });
    return ((await answer.json()) as { state: string }[]).map((r) => r.state).join(" ");
  };
  const until = async (want: string) => {
    for (let i = 0; (await states()) !== want; i++) {
      assert.ok(i < 500, `${await states()}, not ${want}`);
      await delay(10);
    }
  };
  await run("rae", "long1()");
  await run("sam", "long2()");
  await until("running queued");

  // a window that is closed, or has lost its line, leaves the script going
  const window = new AbortController();
  await fetch(`${at}/api/events`, { headers: { "x-who": "rae" }, signal: window.signal });
  window.abort();
  await delay(1500);
  assert.equal(await states(), "running queued");

  rae.execute = false; // her right ends: hers stops, and the next one's turn comes
  await until("failed running");
  await delay(1500);
  assert.equal(await states(), "failed running", "somebody else's goes on");

  rae.execute = true;
  await run("rae", "next()");
  inHub.delete("sam"); // signed out, or taken out by the host: the share knows them no more
  await until("failed failed done");
});

test("same-second desktop and shared figures and records survive reopening", async (t) => {
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "guest-runs-")), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'id = "h_runs"\n');
  folder.create("a.jl", "a = 1\n");
  const child = `
 import {mock} from "node:test";
 import {Folder} from "./server/folder.ts";
 import {Control} from "./server/control.ts";
 import {JuliaSession} from "./server/session.ts";
 mock.timers.enable({apis:["Date"],now:1700000000000});
 const [root,kind,mime]=process.argv.slice(1);
 const s=new JuliaSession(new Folder(root,{hub:true}),new Control(),()=>{});
 s.open=async()=>({source:"a.jl",lease:{},rt:{request:async()=>({data:{[mime]:kind}})}});
 const run=s.run("file","a.jl",kind,1,undefined,kind==="desktop"?undefined:()=>true);
 await s.queue;
 console.log(run.id);
 `;
  const reopened = new JuliaSession(folder, new Control(), () => {}).figures;
  for (const mime of ["image/svg+xml", "image/png"]) {
    const ids = await Promise.all(
      ["desktop", "shared"].map(async (kind) =>
        (
          await promisify(execFile)(process.execPath, [
            "--input-type=module",
            "-e",
            child,
            folder.root,
            kind,
            kind === "desktop" ? "image/svg+xml" : mime,
          ])
        ).stdout.trim(),
      ),
    );
    assert.notEqual(ids[0], ids[1]);
    for (const [index, kind] of ["desktop", "shared"].entries()) {
      const id = ids[index];
      const file = reopened.file(id, 1);
      assert.equal(
        fs.readFileSync(file, "utf8"),
        kind === "shared" && mime === "image/png" ? Buffer.from(kind, "base64").toString() : kind,
      );
      assert.equal(JSON.parse(fs.readFileSync(path.join(reopened.dir(id), "run.json"), "utf8")).code, kind);
    }
  }
});

test("a shared hub's page reads an installed example: no path of the host, no hidden file, no link", async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "guest-examples-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const demo = path.join(tmp, "demo");
  for (const dir of ["data", "build"]) fs.mkdirSync(path.join(demo, dir), { recursive: true });
  for (const name of ["main.jl", "data/u.csv", "build/left.o", ".env"]) fs.writeFileSync(path.join(demo, name), "1\n");
  fs.writeFileSync(path.join(tmp, "outside.txt"), "the host's\n");
  fs.symlinkSync(path.join(tmp, "outside.txt"), path.join(demo, "link.txt"));
  const listed = { id: "julix/demo", name: "Demo", app: "julix", kind: "julia", description: "A demo" };
  // the CLI's answer to `example list`
  const cli = path.join(tmp, "paperboat");
  fs.writeFileSync(cli, `#!/bin/sh\necho '${JSON.stringify([{ ...listed, path: demo, source: "examples" }])}'\n`);
  fs.chmodSync(cli, 0o755);
  const before = process.env.PAPERBOAT_BIN;
  process.env.PAPERBOAT_BIN = cli;
  t.after(() => {
    if (before === undefined) delete process.env.PAPERBOAT_BIN;
    else process.env.PAPERBOAT_BIN = before;
  });
  const { asks, signOut } = await shared(t, false);
  assert.deepEqual(await (await asks("GET /examples")).json(), [{ ...listed, path: null }]);
  const files = (await (await asks("GET /examples?id=julix%2Fdemo")).json()) as { path: string; data: string }[];
  assert.deepEqual(files.map((f) => f.path).sort(), ["data/u.csv", "main.jl"]);
  assert.equal((await asks("GET /examples?id=julix%2Fnone")).status, 404);
  signOut();
  assert.equal((await asks("GET /examples")).status, 401);
});

test("a guest reads the host's docs for F1, and nothing else of dist/ through them", {
  skip: !fs.existsSync(new URL("../dist/docs/reader/help.json", import.meta.url)) && "no dist/docs (npm run build)",
}, async (t) => {
  const { asks, signOut } = await shared(t, false);
  const help = await asks("GET /docs/reader/help.json");
  assert.equal(help.status, 200);
  assert.ok((await help.json()).help["julix.panel.files"]);
  assert.equal((await asks("GET /docs/getting-started.html")).status, 200);
  assert.equal((await asks("GET /docs/no-such-page.html")).status, 404);
  assert.equal((await asks("GET /docs/..%2Findex.html")).status, 404);
  signOut();
  assert.equal((await asks("GET /docs/reader/help.json")).status, 401);
});
