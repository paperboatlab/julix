// server/needs.ts and its routes, against a stand-in for Paperboat and paperboatd: which of the packages a script
// names aren't there, and installing them, one after the other, with what Julia says meanwhile.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { progress } from "../server/needs.ts";
import { daemon } from "./daemon.ts";
import { fakeCli, tempDir } from "./helpers.ts";
import { events, put } from "./hubFiles.ts";
import { startServer } from "./server.ts";

// what `paperboat addon add julia-package` prints into its lease (paperboat 0.16.1, trimmed)
const RESOLVED = `   Resolving package versions...
    Updating \`/work/deps/environments/paperboat/Manifest.toml\`
  [34da2185] + Compat v4.18.1
⌅ [aea7be01] + PrecompileTools v1.2.1
  [2a0f44e3] + Base64 v1.11.0
`;
const COMPILING = `${RESOLVED}Precompiling project...
   2613.8 ms  ✓ Compat → CompatLinearAlgebraExt
   2791.7 ms  ✓ PrecompileTools
`;

test("an install's log says how far it is", () => {
  assert.equal(progress(RESOLVED), undefined);
  assert.equal(progress("    Updating registry\n   Installed Compat ─── v4.18.1\n"), "downloading");
  // of the two packages the Manifest gains (Base64 is Julia's own), one is compiled; an extension is none
  assert.equal(progress(COMPILING), "compiling 1 of 2");
  assert.equal(progress(`${COMPILING.replaceAll("\n", "\r\n")}   4415.5 ms  ✓ Compat\r\n`), "compiling 2 of 2");
});

/** A paperboat that records `installed` add-ons and knows the packages of `general`. `addon add X` writes its name to
 *  `adds`, waits for the file `go-X`, then installs it, or fails with `fails.X`; `busy` times it is refused first, as
 *  while another command changes something. */
function standIn(tmp: string, state: { general: string[]; fails?: Record<string, string>; busy?: number }) {
  const file = path.join(tmp, "state.json");
  fs.writeFileSync(file, JSON.stringify({ installed: ["Polynomials"], fails: {}, busy: 0, ...state }));
  return fakeCli(
    path.join(tmp, "paperboat"),
    `#!/usr/bin/env node
const fs = require("node:fs"), dir = ${JSON.stringify(tmp)}, file = ${JSON.stringify(file)};
const read = () => JSON.parse(fs.readFileSync(file, "utf8"));
const write = (s) => { fs.writeFileSync(file + ".tmp", JSON.stringify(s)); fs.renameSync(file + ".tmp", file); };
const say = (o, code = 0) => { console.log(JSON.stringify(o)); process.exit(code); };
const args = process.argv.slice(2).filter((a) => a !== "--json");
const line = args.join(" "), name = args[3], s = read();
if (line === "addon list julia-package")
  say(s.installed.map((name) => ({ kind: "julia-package", name, state: "installed" })));
else if (line.startsWith("package info julia"))
  s.general.includes(name) ? say({ name })
    : say({ error: "no package named " + name, msg: "paperboat.msg.no-registry-package" }, 2);
else if (line.startsWith("addon add julia-package")) {
  fs.appendFileSync(dir + "/adds", name + "\\n");
  if (s.busy) { write({ ...s, busy: s.busy - 1 }); say({ error: "Other is running", msg: "paperboat.msg.command-running" }, 2); }
  const go = () => {
    if (!fs.existsSync(dir + "/go-" + name)) return setTimeout(go, 20);
    const s = read();
    if (s.fails[name]) say({ error: s.fails[name] }, 2);
    write({ ...s, installed: [...s.installed, name] });
    say({});
  };
  go();
} else say(args[0] === "settings" ? {} : []);
`,
  );
}

/** Julix on a folder of its own with that paperboat; what it tells of installs, and the adds it has run. */
async function julix(t: TestContext, state: Parameters<typeof standIn>[1], files: Record<string, string> = {}) {
  const tmp = tempDir("julix-needs-"),
    lab = path.join(tmp, "lab");
  fs.mkdirSync(lab);
  for (const [name, text] of Object.entries(files)) put(lab, name, text);
  const d = await daemon(tmp);
  const s = await startServer(lab, { tmp, bin: standIn(tmp, state), daemon: d.sock });
  const page = await events(s);
  t.after(async () => {
    await page.stop();
    await s.close();
    d.close();
  });
  const installs = () =>
    (page.heard as { type: string; name: string; install: { state: string; step?: string; why?: string } }[])
      .filter((e) => e.type === "install")
      .map((e) => `${e.name} ${e.install.state}${e.install.step ? ` ${e.install.step}` : ""}`);
  return {
    s,
    d,
    page,
    installs,
    /** Resolves once the page heard this of an install. */
    hears: async (what: string) => {
      for (let i = 0; !installs().includes(what); i++) {
        assert.ok(i < 500, `${what} in ${installs()}`);
        await delay(20);
      }
    },
    adds: () => fs.readFileSync(path.join(tmp, "adds"), "utf8").trim().split("\n"),
    go: (name: string) => fs.writeFileSync(path.join(tmp, `go-${name}`), ""),
  };
}

const uuid = "00000000-0000-0000-0000-000000000000";

test("what a script misses is what nothing records and the General registry has", async (t) => {
  const { s } = await julix(
    t,
    { general: ["Example", "Listed", "Recorded", "Polynomials", "Own", "LinearAlgebra", "JulixPlot", "Nowhere_no"] },
    {
      "Project.toml": `name = "Own"\n\n[deps]\nRecorded = "${uuid}"\nListed = "${uuid}"\n`,
      "Manifest.toml": `manifest_format = "2.0"\n\n[[deps.Recorded]]\nuuid = "${uuid}"\n`,
    },
  );
  const names = ["Example", "Polynomials", "Recorded", "Listed", "Own", "LinearAlgebra", "Main", "JulixPlot"];
  const r = await s.call("POST", "/api/needs", { names: [...names, "Nowhere", "--project", "Example"] });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  // Listed: the project names it, but nothing has recorded its install
  assert.deepEqual(r.json, { missing: ["Example", "Listed"], installs: {} });
  assert.equal((await s.call("POST", "/api/needs", { names: "Example" })).status, 400);
});

test("installs go one after the other, each once, and say how far they are", async (t) => {
  const { s, d, hears, installs, adds, go } = await julix(t, { general: ["Example", "Compat"] });
  let log = "";
  d.on.ps = () => (log ? [{ id: "l1", owner: "cli", mode: "exec", runtime: "julia@1.11.9" }] : []);
  d.on.logs = () => log;
  await s.call("POST", "/api/needs/install", { names: ["Example", "Compat", "--force"] });
  await hears("Example installing");
  log = "   Installed Compat ─── v4.18.1\n";
  await hears("Example installing downloading");
  log = COMPILING;
  await hears("Example installing compiling 1 of 2");
  // a second window presses while one installs and the other waits
  const again = await s.call("POST", "/api/needs/install", { names: ["Example", "Compat"] });
  assert.equal(again.json.installs.Compat.state, "waits");
  assert.equal(again.json.installs.Example.state, "installing");
  const meanwhile = await s.call("POST", "/api/needs", { names: ["Example", "Compat"] });
  assert.deepEqual(meanwhile.json.missing, ["Example", "Compat"]);
  assert.deepEqual(Object.keys(meanwhile.json.installs), ["Example", "Compat"]);
  assert.deepEqual(adds(), ["Example"]);
  go("Example");
  go("Compat");
  await hears("Compat done");
  assert.ok(installs().indexOf("Example done") < installs().indexOf("Compat installing"), String(installs()));
  assert.deepEqual(adds(), ["Example", "Compat"]);
  assert.deepEqual((await s.call("POST", "/api/needs", { names: ["Example", "Compat"] })).json, {
    missing: [],
    installs: {},
  });
});

test("a refused install says why; one refused because Paperboat is busy waits and tries again", async (t) => {
  const why = "ERROR: Unsatisfiable requirements detected for package CSV";
  const { s, page, hears, installs, adds, go } = await julix(t, {
    general: ["CSV", "Example"],
    fails: { CSV: why },
    busy: 1,
  });
  go("CSV");
  go("Example");
  await s.call("POST", "/api/needs/install", { names: ["Example", "CSV"] });
  await hears("CSV failed");
  await hears("Example done");
  assert.deepEqual(adds(), ["Example", "Example", "CSV"]);
  // refused, it went back to waiting and stayed so until it could go: no row flickers
  assert.deepEqual(
    installs().filter((i) => i.startsWith("Example")),
    ["Example waits", "Example installing", "Example waits", "Example done"],
  );
  const failed = (page.heard as { install?: { state: string; why?: string } }[]).find(
    (e) => e.install?.state === "failed",
  );
  assert.equal(failed?.install?.why, why);
  // it is over: asked again, it may be pressed again
  assert.deepEqual((await s.call("POST", "/api/needs", { names: ["CSV"] })).json, { missing: ["CSV"], installs: {} });
});

test("after a lookup a package that comes is heard of, whether or not Julia runs", async (t) => {
  const { s, d, page } = await julix(t, { general: ["Example"] });
  await s.call("POST", "/api/needs", { names: ["Example"] });
  for (let i = 0; !page.count("packages"); i++) {
    assert.ok(i < 250, "no word of the package");
    d.tell({
      event: "packages.changed",
      kinds: ["julia-package"],
      added: [{ kind: "julia-package", name: "Example", version: "0.5.5" }],
    });
    await delay(20);
  }
  assert.deepEqual(d.leases, []); // and nothing was started for it
});
