// server/needs.ts and its routes, against a stand-in for Paperboat and paperboatd: which of the packages a script
// names aren't there, and installing them, one after the other, with what Julia says meanwhile.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Control } from "../server/control.ts";
import { Installs, missingPackages, OneAtATime, progress, projectHas } from "../server/needs.ts";
import type { JuliaSession } from "../server/session.ts";
import { daemon } from "./daemon.ts";
import { setEnv, tempDir } from "./helpers.ts";
import { events, put } from "./hubFiles.ts";
import { standIn } from "./needsStandIn.ts";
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

test("an answer says when a name couldn't be asked, and the next look has it", async (t) => {
  const { s } = await julix(t, { general: ["Later"], late: ["Later"] });
  t.mock.method(console, "error", () => {});
  const ask = async () => (await s.call("POST", "/api/needs", { names: ["Later"] })).json;
  assert.deepEqual(await ask(), { missing: [], unknown: true, installs: {} });
  assert.deepEqual(await ask(), { missing: ["Later"], installs: {} });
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

test("the folder's project is read as Julia reads it, and its manifest for the Julia that runs", () => {
  const root = tempDir("julix-project-");
  const deps = (...names: string[]) => names.map((n) => `[[deps.${n}]]\nuuid = "${uuid}"\n`).join("");
  const toml = (names: string[]) => `[deps]\n${names.map((n) => `${n} = "${uuid}"`).join("\n")}\n`;
  put(root, "Project.toml", toml(["Plain"]));
  put(root, "Manifest.toml", deps("Plain"));
  assert.deepEqual(projectHas(root, "1.11.9"), ["Plain"]);
  // the version's manifest goes before the plain one, another version's is not read
  put(root, "Manifest-v1.11.toml", deps("Other"));
  put(root, "Manifest-v1.12.toml", deps("Plain"));
  assert.deepEqual(projectHas(root, "1.11.9"), []);
  assert.deepEqual(projectHas(root, "1.10.0"), ["Plain"]);
  assert.deepEqual(projectHas(root), ["Plain"]); // no version to go by: the newest
  // JuliaProject.toml goes before Project.toml, and its JuliaManifest.toml before Manifest.toml
  put(root, "JuliaProject.toml", toml(["Julia"]));
  put(root, "JuliaManifest.toml", deps("Julia"));
  assert.deepEqual(projectHas(root, "1.10.0"), ["Julia"]);
  put(root, "JuliaManifest-v1.11.toml", deps());
  assert.deepEqual(projectHas(root, "1.11.9"), []);
  // a project may name its manifest
  put(root, "JuliaProject.toml", `manifest = "kept/My.toml"\n${toml(["Julia"])}`);
  put(root, "kept/My.toml", deps("Julia"));
  assert.deepEqual(projectHas(root, "1.11.9"), ["Julia"]);
});

/** A session that can't be asked, as while it runs a script. */
const busy = { loadable: async () => null, juliaVersion: async () => "1.11.9", could: new Set(["Kept"]) };

test("the names are asked four at a time, and after the end what was found by then is the answer", async () => {
  const tmp = tempDir("julix-slow-");
  const names = ["A", "B", "C", "D", "E", "F", "Kept"];
  const bin = standIn(tmp, { general: names, slow: ["B", "C", "D", "E", "F"] });
  const restore = setEnv({ PAPERBOAT_BIN: bin });
  const asked = () => (fs.existsSync(path.join(tmp, "infos")) ? fs.readFileSync(path.join(tmp, "infos"), "utf8") : "");
  try {
    const answer = missingPackages(tmp, busy as unknown as JuliaSession, names, 1500);
    // A answers at once, so four of the slow ones are on their way together, and the fifth waits
    for (let i = 0; asked().split("\n").length < 5; i++) {
      assert.ok(i < 100, asked());
      await delay(20);
    }
    await delay(100);
    assert.deepEqual(asked().trim().split("\n").sort(), ["B", "C", "D", "E"]);
    fs.writeFileSync(path.join(tmp, "go-info-C"), "");
    // what the session has said before it can load is not missing, and what has no answer yet is left out
    assert.deepEqual(await answer, { missing: ["A", "C"], unknown: true });
    // the ones on their way go on: the next look has them, and asks only for what none has asked
    for (const n of ["B", "D", "E", "F"]) fs.writeFileSync(path.join(tmp, `go-info-${n}`), "");
    assert.deepEqual(await missingPackages(tmp, busy as unknown as JuliaSession, names), {
      missing: ["A", "B", "C", "D", "E", "F"],
    });
    assert.deepEqual(asked().trim().split("\n").sort(), ["B", "C", "D", "E", "F"]);
  } finally {
    for (const n of names) fs.writeFileSync(path.join(tmp, `go-info-${n}`), "");
    restore();
  }
});

test("a script has one lookup at a time, and a newer one takes the waiting one's place", async () => {
  const lookups = new OneAtATime<string>();
  const began: string[] = [];
  const end: Record<string, () => void> = {};
  const look = (name: string) => () => {
    began.push(name);
    return new Promise<string>((r) => {
      end[name] = () => r(name);
    });
  };
  const first = lookups.run("a.jl", look("1"));
  const second = lookups.run("a.jl", look("2"));
  const third = lookups.run("a.jl", look("3"));
  const other = lookups.run("b.jl", look("b"));
  assert.deepEqual(began, ["1", "b"]); // another script doesn't wait
  end[1]();
  assert.equal(await first, "1");
  await delay(0);
  assert.deepEqual(began, ["1", "b", "3"]); // 2 never ran: 3 took its place
  end[3]();
  end.b();
  assert.deepEqual(await Promise.all([second, third, other]), ["3", "3", "b"]);
  // over, the next one runs at once
  const next = lookups.run("a.jl", look("4"));
  assert.equal(began.at(-1), "4");
  end[4]();
  assert.equal(await next, "4");
});

test("two windows on one script are each answered for the text they hold", async (t) => {
  const { s, go } = await julix(t, { general: ["Slow", "Example", "Compat"], slow: ["Slow"] });
  const ask = async (window: string, name: string) =>
    (await s.call("POST", "/api/needs", { names: [name], script: "a.jl", window })).json.missing;
  const going = ask("one", "Slow");
  await delay(200);
  // each window asks for its own text while that goes on
  const one = ask("one", "Example");
  await delay(200);
  const two = ask("two", "Compat");
  await delay(200);
  go("info-Slow");
  assert.deepEqual(await Promise.all([going, one, two]), [["Slow"], ["Example"], ["Compat"]]);
});

test("a registry that can't be asked offers nothing, and the server's log says why, once", async (t) => {
  const why = "could not read the General registry: GitHub's limit for this address is used up";
  const tmp = tempDir("julix-down-");
  const restore = setEnv({ PAPERBOAT_BIN: standIn(tmp, { general: ["Ask1", "Ask2", "Ask3"], down: why }) });
  t.after(restore);
  const log = t.mock.method(console, "error", () => {});
  const session = busy as unknown as JuliaSession;
  assert.deepEqual(await missingPackages(tmp, session, ["Ask1", "Ask2"]), { missing: [], unknown: true });
  assert.deepEqual(await missingPackages(tmp, session, ["Ask3"]), { missing: [], unknown: true });
  assert.deepEqual(
    log.mock.calls.map((c) => c.arguments),
    [[`julix: missing packages aren't offered, Julia's General registry couldn't be asked: ${why}`]],
  );
});

test("an install whose log gets no new line is stopped, says why, and can be tried again", async (t) => {
  const tmp = tempDir("julix-hang-");
  const restore = setEnv({ PAPERBOAT_BIN: standIn(tmp, { general: [] }) });
  const d = await daemon(tmp);
  const control = new Control(d.sock, false);
  const heard: { name: string; state: string; why?: string; again?: boolean }[] = [];
  const installs = new Installs(
    control,
    (e) => e.type === "install" && heard.push({ name: e.name, ...e.install }),
    50,
    600,
  );
  t.after(() => {
    installs.close();
    control.close();
    d.close();
    restore();
  });
  const of = (name: string) => heard.filter((h) => h.name === name).at(-1);
  const until = async (name: string, state: string) => {
    for (let i = 0; of(name)?.state !== state; i++) {
      assert.ok(i < 500, JSON.stringify(heard));
      await delay(20);
    }
  };
  let log = "   Installed Compat ─── v4.18.1\n";
  d.on.logs = () => log;
  // each command runs its Julia in a lease of its own
  d.on.ps = () => {
    if (!fs.existsSync(path.join(tmp, "adds"))) return [];
    const run = fs.readFileSync(path.join(tmp, "adds"), "utf8").trim().split("\n").length;
    return [{ id: `l${run}`, owner: "cli", mode: "exec", runtime: "julia@1.11.9" }];
  };
  installs.add("Stuck");
  installs.add("Next");
  await until("Stuck", "failed");
  assert.match(of("Stuck")?.why ?? "", /^stopped: nothing new in its log for /);
  assert.equal(of("Stuck")?.again, true);
  // the queue goes on; one whose log still grows is not stopped
  await until("Next", "installing");
  for (let i = 0; i < 12; i++) {
    log += `   Installed P${i} ─── v1.0.0\n`;
    await delay(150);
  }
  assert.equal(of("Next")?.state, "installing");
  fs.writeFileSync(path.join(tmp, "go-Next"), "");
  await until("Next", "done");
});
