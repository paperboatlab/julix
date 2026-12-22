// Opening a folder never runs code that comes from it; a person's own first run does (server/autostart.ts). Julix's
// server on a synthetic hub, with a stand-in for paperboatd that counts the leases asked for: no Podman, no Julia.
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { test } from "node:test";
import { quietCli, tempDir } from "./helpers.ts";
import { type Started, startServer } from "./server.ts";

const PLOT = "a0581f93-fa5f-40d4-84b8-c56ea884187e",
  GAINS = "5b1e2c1a-90c4-4c0e-9f6b-3f3a5a1d7e42";
/** JulixPlot listed, so no start adds it to the project. */
const PROJECT = `[deps]\nJulixPlot = "${PLOT}"\n`;
const manifest = (entry = "") => `julia_version = "1.11.9"\nmanifest_format = "2.0"\n${entry}`;
const from = (name: string, uuid: string, folder: string) =>
  `\n[[deps.${name}]]\npath = "${folder}"\nuuid = "${uuid}"\nversion = "0.1.0"\n`;

const until = async (what: string, ok: () => unknown, ms = 10_000) => {
  for (const end = Date.now() + ms; !(await ok()); await new Promise((r) => setTimeout(r, 20)))
    assert.ok(Date.now() < end, `waited for ${what}`);
};

/** A paperboatd whose Julia answers everything at once; `leases` are the modes of the leases asked for. */
async function daemon(dir: string) {
  const sock = path.join(dir, "d.sock"),
    ipc = path.join(dir, "ipc");
  fs.mkdirSync(ipc);
  const leases: string[] = [],
    open = new Set<net.Socket>();
  const frame = (c: net.Socket, m: object) => {
    const body = Buffer.from(JSON.stringify(m));
    const head = Buffer.alloc(4);
    head.writeUInt32LE(body.length);
    c.write(Buffer.concat([head, body]));
  };
  const runtime = net.createServer((c) => {
    open.add(c);
    c.on("error", () => {});
    frame(c, { type: "hello", protocol: "paperboat-runtime/0", runtime: { name: "julia", version: "1.11.9" } });
    let buf = Buffer.alloc(0);
    c.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 4 && buf.length >= 4 + buf.readUInt32LE(0)) {
        const m = JSON.parse(buf.subarray(4, 4 + buf.readUInt32LE(0)).toString());
        buf = buf.subarray(4 + buf.readUInt32LE(0));
        frame(c, { id: m.id, ok: true, result: m.op === "variables" ? [] : {} });
      }
    });
  });
  const control = net.createServer((c) => {
    open.add(c);
    c.setEncoding("utf8");
    c.on("error", () => {});
    c.on("data", (d: string) => {
      for (const line of d.split("\n").filter(Boolean)) {
        const m = JSON.parse(line);
        if (m.op === "acquire") leases.push(m.args.mode);
        const result =
          {
            acquire: { id: m.args?.mode, state: "running", ipc },
            "runtimes.list": { runtimes: [{ name: "julia", version: "1.11.9", modes: ["session", "exec"] }] },
            volumes: [],
            ps: [],
            logs: { text: "JULIX-DONE\n" },
          }[m.op as string] ?? {};
        c.write(`${JSON.stringify({ id: m.id, ok: true, result })}\n`);
      }
    });
  });
  await new Promise<void>((r) => runtime.listen(path.join(ipc, "runtime.sock"), r));
  await new Promise<void>((r) => control.listen(sock, r));
  return {
    sock,
    leases,
    close: () => {
      for (const c of open) c.destroy();
      control.close();
      runtime.close();
    },
  };
}

/** The hub "Furuta Lab" holding `files`, on a computer that has never started it; `open` starts Julix on it. */
async function computer(files: Record<string, string>) {
  const base = tempDir("julix-open-"),
    root = path.join(base, "Furuta Lab"),
    cli = path.join(base, "paperboat");
  const write = (name: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  };
  write(".paperboat/hub.toml", 'id = "h_furuta"\nname = "Furuta Lab"\n');
  for (const [name, text] of Object.entries(files)) write(name, text);
  quietCli(cli);
  const d = await daemon(base);
  let runs = 0,
    app: Started | undefined;
  const close = async () => {
    await app?.close();
    app = undefined;
  };
  return {
    write,
    leases: d.leases,
    async open() {
      await close();
      d.leases.length = 0;
      app = await startServer(root, {
        tmp: path.join(base, `run${++runs}`),
        home: path.join(base, "home"), // the computer's: it outlives the server
        bin: cli,
        daemon: d.sock,
        eager: true,
      });
      return app;
    },
    async end() {
      await close();
      d.close();
      fs.rmSync(base, { recursive: true, force: true });
    },
  };
}

type Computer = Awaited<ReturnType<typeof computer>>;
const state = async (app: Started) => (await app.call("GET", "/api/workspace")).json;

/** Opened: no lease is asked for, and the page hears that Julia waits, and what changed. */
async function waits(c: Computer, changed: string[] = []) {
  const app = await c.open();
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(c.leases, [], "nothing runs as the folder opens");
  const v = await state(app);
  assert.equal(v.session, "stopped");
  assert.deepEqual(v.waits, { changed });
  return app;
}

/** A person presses Start, and Julia comes up: what the folder holds now was asked for. */
async function start(app: Started) {
  await app.call("POST", "/api/session/start");
  await until("running", async () => (await state(app)).session === "running");
}

async function startsByItself(c: Computer) {
  const app = await c.open();
  await until("Julia, unasked", async () => (await state(app)).session === "running");
  assert.ok(c.leases.includes("session"));
}

test("a Manifest that takes JulixPlot from a folder in the hub never starts Julia by itself", async () => {
  const c = await computer({
    "Project.toml": PROJECT,
    "Manifest.toml": manifest(from("JulixPlot", PLOT, "tools/JulixPlot")),
    "tools/JulixPlot/src/JulixPlot.jl": "module JulixPlot\nend\n",
  });
  try {
    await start(await c.open());
    await waits(c); // though a person started it, with the same files
  } finally {
    await c.end();
  }
});

test("a package with a build step, from a folder in the hub, never starts Julia by itself", async () => {
  const c = await computer({
    "Project.toml": `${PROJECT}Gains = "${GAINS}"\n\n[sources]\nGains = {path = "tools/Gains"}\n`,
    "Manifest.toml": manifest(from("Gains", GAINS, "tools/Gains")),
    "tools/Gains/src/Gains.jl": "module Gains\nend\n",
    "tools/Gains/deps/build.jl": 'println("built")\n',
  });
  try {
    await start(await c.open());
    await waits(c);
    c.write("tools/Gains/src/Gains.jl", "module Gains\nK = 2\nend\n"); // the code changed, the Manifest didn't
    await waits(c);
  } finally {
    await c.end();
  }
});

test("LocalPreferences.toml added since the last start a person asked for: Julia waits, and says which file", async () => {
  const c = await computer({ "Project.toml": PROJECT });
  try {
    await start(await c.open());
    c.write("LocalPreferences.toml", '[JulixPlot]\nbackend = "other"\n');
    const app = await waits(c, ["LocalPreferences.toml"]);
    assert.deepEqual((await app.call("GET", "/api/help?q=sin")).json, []); // Help doesn't start it either
    assert.deepEqual(c.leases, []);
    await start(app);
    await startsByItself(c);
  } finally {
    await c.end();
  }
});

test("an unknown hub waits; the first run starts Julia; unchanged, it then starts by itself", async () => {
  const c = await computer({ "Project.toml": PROJECT, "Manifest.toml": manifest(), "a.jl": "x = 1\n" });
  try {
    const app = await waits(c);
    await app.call("POST", "/api/run", { kind: "file", path: "a.jl" });
    await until("the run", async () => (await app.call("GET", "/api/runs")).json[0]?.state === "done");
    await startsByItself(c);
    c.write("a.jl", "x = 2\n"); // a script is not what decides what loads
    await startsByItself(c);
    c.write("Manifest.toml", manifest("# updated\n"));
    await waits(c, ["Manifest.toml"]);
  } finally {
    await c.end();
  }
});
