// A shared hub whose Paperboat says each person's right (server/gateway.ts, shared.ts): who may run code runs it, who
// may only edit starts nothing and hears nothing of the session, and a right taken away ends what waits and stops
// what runs. paperboatd and Julia are stand-ins (daemon.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { mountShared } from "../server/gateway.ts";
import type { Run, ServerEvent } from "../shared/types.ts";
import { daemon } from "./daemon.ts";
import { setEnv, tempDir } from "./helpers.ts";
import { put } from "./hubFiles.ts";
import { openStream } from "./stream.ts";

type May = "run" | "edit";

async function until(holds: () => unknown, ms = 5000) {
  const end = Date.now() + ms;
  while (!(await holds())) {
    assert.ok(Date.now() < end, `not in ${ms} ms: ${holds}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

/** A shared hub with Ada and Bo in it, as a Paperboat that grants `execute` to the share mounts it; `may`: what it says
 *  of each person, none from one that says no such thing. */
async function hub(t: TestContext, execute: boolean, may: { ada?: May; bo?: May } = {}) {
  const tmp = tempDir("julix-rights-"),
    root = path.join(tmp, "hub"),
    home = path.join(tmp, "share");
  put(root, ".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  put(root, "swing.jl", "x = 1\n");
  fs.mkdirSync(home);
  const d = await daemon(tmp);
  fs.symlinkSync(d.sock, path.join(tmp, "control.sock"));
  const restore = setEnv({
    PAPERBOAT_RUNTIME_DIR: tmp,
    PAPERBOAT_HOME: path.join(tmp, "home"),
    XDG_CONFIG_HOME: path.join(tmp, "config"),
  });
  const people = new Map(
    (["ada", "bo"] as const).map((id, i) => [
      id as string,
      { session: `session-${id}`, actor: id, name: id, color: i + 1, ...(may[id] ? { may: may[id] } : {}) },
    ]),
  );
  const mount = await mountShared(root, { execute, home }, (req) => {
    const person = people.get(String(req.headers["x-test"]));
    return person && { ...person };
  });
  const base = `http://127.0.0.1:${mount.port}`;
  const streams: AbortController[] = [];
  t.after(() => {
    for (const s of streams) s.abort();
    mount.close();
    d.close();
    restore();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
  /** One person's requests, with what else their browser sends. */
  function as(who: "ada" | "bo", more: Record<string, string> = {}) {
    const headers = { "x-test": who, ...more };
    const get = (at: string) => fetch(base + at, { headers });
    const post = (at: string, body: object = {}) =>
      fetch(base + at, {
        method: at === "/api/values" ? "PUT" : "POST",
        headers: { ...headers, origin: base, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    return {
      get,
      post,
      execute: async () => ((await (await get("/access")).json()) as { execute: boolean }).execute,
      run: (code: string) => post("/api/run", { kind: "console", code }),
      /** What their page of the session hears from now on. */
      async hear() {
        const stop = new AbortController();
        streams.push(stop);
        const res = await openStream(`${base}/api/events?actor=${who}`, { headers, signal: stop.signal });
        const heard: ServerEvent[] = [];
        void (async () => {
          let text = "";
          for await (const part of res.body.pipeThrough(new TextDecoderStream())) {
            text += part;
            const all = text.split("\n\n");
            text = all.pop()!;
            for (const one of all) if (one.startsWith("data: ")) heard.push(JSON.parse(one.slice(6)));
          }
        })().catch(() => {});
        await until(() => heard.length);
        return heard;
      },
    };
  }
  /** The codes Julia was given to run that hold `word`; each waits till `go` if it says "slow". */
  const ran: string[] = [];
  let go = () => {};
  const held = new Promise<void>((ok) => (go = ok));
  d.on.eval = (code, cell) => {
    if (cell.startsWith("julix:")) return undefined;
    ran.push(code.trim());
    return code.includes("slow") ? held.then(() => ({ "text/plain": "waited" })) : undefined;
  };
  return { base, people, as, ran, go: () => go(), daemon: d };
}

const runs = (heard: ServerEvent[]) =>
  new Map(heard.flatMap((e) => (e.type === "run" ? [[e.run.code, e.run] as const] : [])));
const state = (heard: ServerEvent[], code: string): Run["state"] | undefined => runs(heard).get(code)?.state;
const SESSION = new Set(["run", "output", "clc", "variables", "debug", "session", "figures"]);
/** The session's routes, each as a page asks it. */
const ASKS = ["/api/runs", "/api/variables", "/api/figures", "/api/debug", "/api/help?name=sin"];
const DOES = ["/api/run", "/api/session/start", "/api/restart", "/api/interrupt", "/api/session", "/api/values"];

test("Paperboat asks from nobody, and is told that each person's right is known here", async (t) => {
  const h = await hub(t, false);
  const probe = await fetch(`${h.base}/access`);
  assert.deepEqual([probe.status, probe.headers.get("x-paperboat-rights")], [401, "1"]);
});

test("a share starts Julia in a container, and none where only the computer's own Julia runs", async (t) => {
  const h = await hub(t, true);
  const native = { usable: true, sessions: true };
  h.daemon.on.backends = () => ({ native, podman: { usable: false, sessions: true } });
  const ada = h.as("ada"),
    heard = await ada.hear();
  // paperboatd's own words, which say what to install: Podman is asked for by name, and never the computer's own Julia
  const needs = "julia 1.11.9 can't run here, as there is no podman: install podman (podman.io)";
  h.daemon.on.refuses = (backend) => (backend === "podman" ? needs : undefined);
  assert.equal((await ada.run("y = 2")).status, 200);
  await until(() => state(heard, "y = 2") === "failed");
  assert.deepEqual(runs(heard).get("y = 2")?.outputs, [{ type: "error", error: { type: "julix", message: needs } }]);
  assert.ok(heard.some((e) => e.type === "session" && e.state === "stopped" && e.error === needs));
  assert.deepEqual(new Set(h.daemon.engines), new Set(["podman"]));
  assert.deepEqual(h.ran, []);
  h.daemon.on.refuses = undefined;
  h.daemon.engines.length = 0;

  // Docker is a container too, and is asked for by name
  h.daemon.on.backends = () => ({ native, podman: { usable: false }, docker: { usable: true, sessions: true } });
  assert.equal((await ada.run("z = 3")).status, 200);
  await until(() => state(heard, "z = 3") === "done");
  assert.ok(h.daemon.engines.length);
  assert.deepEqual(new Set(h.daemon.engines), new Set(["docker"]));
});

test("who may run code runs it; who may only edit starts nothing and hears nothing of the session", async (t) => {
  // as Paperboat mounts it while somebody in People may only edit: without the one grant for everybody
  const h = await hub(t, false, { ada: "run", bo: "edit" });
  const ada = h.as("ada"),
    bo = h.as("bo");
  assert.deepEqual([await ada.execute(), await bo.execute()], [true, false]);
  const b = await bo.hear();
  for (const at of ASKS) assert.equal((await bo.get(at)).status, 403, at);
  for (const at of DOES)
    assert.equal((await bo.post(at, { kind: "console", code: "1", command: "stop" })).status, 403, at);
  assert.equal(h.daemon.leases.length, 0, "who may only edit starts nothing");

  const a = await ada.hear();
  assert.equal((await ada.run("y = 2")).status, 200);
  await until(() => state(a, "y = 2") === "done");
  assert.ok(h.daemon.leases.includes("session"));
  assert.deepEqual(h.ran, ["y = 2"]);
  assert.deepEqual(a[0], { type: "access", execute: true, beat: 5000 });
  assert.deepEqual(b[0], { type: "access", execute: false, beat: 5000 });
  assert.deepEqual(
    b.filter((e) => SESSION.has(e.type)),
    [],
  );
});

test("a right taken away ends what waits, stops what runs, and is given back", async (t) => {
  const h = await hub(t, false, { ada: "run", bo: "run" });
  const ada = h.as("ada"),
    bo = h.as("bo"),
    watch = await bo.hear();
  // an interrupted Julia is back from what it held
  let interrupts = 0;
  h.daemon.on.control = (op) => {
    if (op !== "interrupt") return;
    interrupts++;
    h.go();
  };
  // two parts: what comes after its clear() is the same run
  const slow = "slow = 1\nclear()\nafter = 2";
  assert.equal((await ada.run(slow)).status, 200);
  await until(() => h.ran.includes("slow = 1"));
  assert.equal((await ada.run("waits = 1")).status, 200);
  h.people.get("ada")!.may = "edit";
  assert.equal(await ada.execute(), false);
  assert.equal((await ada.run("no = 1")).status, 403);
  assert.equal((await ada.post("/api/interrupt")).status, 403);
  await until(() => state(watch, slow) === "failed" && state(watch, "waits = 1") === "failed");
  assert.equal(interrupts, 1);
  assert.deepEqual(h.ran, ["slow = 1"]);
  h.people.get("ada")!.may = "run";
  assert.equal((await ada.run("again = 1")).status, 200);
  await until(() => state(watch, "again = 1") === "done");
});

test("a run that waits for Julia to start doesn't run once its right is taken", async (t) => {
  const h = await hub(t, false, { ada: "run", bo: "run" });
  let start = () => {};
  const starting = new Promise<void>((ok) => (start = ok));
  h.daemon.on.control = (op) => (op === "acquire" ? starting : undefined);
  const watch = await h.as("bo").hear();
  assert.equal((await h.as("ada").run("late = 1")).status, 200);
  await until(() => h.daemon.leases.length);
  h.people.get("ada")!.may = "edit";
  start();
  await until(() => state(watch, "late = 1") === "failed");
  assert.deepEqual(h.ran, []);
});

test("what a browser says of its own right counts for nothing", async (t) => {
  // the share's answer for the person counts: neither their browser's header nor Paperboat's one grant over it
  const h = await hub(t, true, { bo: "edit" });
  const bo = h.as("bo", { "x-paperboat-person-may": "run" });
  assert.equal(await bo.execute(), false);
  assert.equal((await bo.run("1")).status, 403);
  assert.equal(h.daemon.leases.length, 0);
});

test("an older Paperboat says no right per person: its one grant counts, as before, and a person's counts over it", async (t) => {
  const none = await hub(t, false);
  assert.equal(await none.as("ada").execute(), false);
  assert.equal((await none.as("ada").run("1")).status, 403);
  const h = await hub(t, true);
  assert.deepEqual([await h.as("ada").execute(), await h.as("bo").execute()], [true, true]);
  h.people.get("bo")!.may = "edit";
  assert.deepEqual([await h.as("ada").execute(), await h.as("bo").execute()], [true, false]);
});
