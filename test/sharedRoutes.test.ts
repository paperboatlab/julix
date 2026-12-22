import assert from "node:assert/strict";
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
async function shared(t: TestContext, execute: boolean) {
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "guest-routes-")), { hub: true });
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Test"\nid = "h_guest"\n');
  folder.create("a.jl", "a = 1\n");
  const user: Access = { session: "s", name: "Rae", color: 1, execute };
  let signedIn = true;
  const mount = serveShared(folder, () => (signedIn ? user : undefined), new Control());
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
  return { asks, signOut: () => (signedIn = false) };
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
