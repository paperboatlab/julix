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

test("every route of the desktop is listed for a shared hub, and only listed Julia routes answer there", () => {
  assert.deepEqual(Object.keys(GUEST).sort(), [...ROUTES].sort());
  for (const route of ROUTES) assert.equal(!!guestRoute(route), GUEST[route] === "julia", route);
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
  return { asks, folder, user, signOut: () => (signedIn = false) };
}

test("without the permission to run code, no route of the desktop answers a guest", async (t) => {
  const { asks, signOut } = await shared(t, false);
  for (const route of [...ROUTES, "GET /api/events", "GET /api/nothing"])
    assert.equal((await asks(route)).status, 403, route);
  signOut();
  assert.equal((await asks("GET /api/runs")).status, 401);
});

test("with the permission, the session's routes answer and the host's stay closed", async (t) => {
  const { asks, signOut } = await shared(t, true);
  for (const route of ROUTES) if (GUEST[route] !== "julia") assert.equal((await asks(route)).status, 403, route);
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

test("a guest's start adds no package to the hub's project", async (t) => {
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "guest-start-")), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_guest"\n');
  const control = new Control();
  const leases: string[] = [];
  t.mock.method(control, "connect", async () => {});
  t.mock.method(control, "call", async (op: string, args?: { mode?: string }) => {
    if (op === "acquire") leases.push(args?.mode ?? "");
    if (op === "runtimes.list") return { runtimes: [] };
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
  const { asks, user } = await shared(t, true);
  const stream = await asks("GET /api/events");
  assert.equal(stream.status, 200);
  const reader = (stream.body as ReadableStream<Uint8Array>).getReader();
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
