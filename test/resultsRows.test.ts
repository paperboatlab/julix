// A variable loaded from a results file (.pbr), in the Workspace panel: the file's signals listed under it, each with its
// size, its unit and a small curve, read by Paperboat's results service and followed while the file grows and as it is
// edited; one of them open as the kit's plot; and a results file opened from Files loaded as a variable of the session.
// No Julia: the variables are the news the server would send, and series.test runs the Julia that says which file it is.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { type PbrAsk, withPbrFolder } from "@paperboatlab/ui/app-server";
import { Control } from "../server/control.ts";
import { Folder } from "../server/folder.ts";
import { JuliaSession, resultsNames } from "../server/session.ts";
import type { Run, Variable } from "../shared/types.ts";
import { type App, skip, startApp } from "./browser.ts";
import { row, variablesSay, workspace } from "./boardPage.ts";
import { daemon } from "./daemon.ts";
import { hearServer, serverSays } from "./figurePage.ts";
import { quietCli, setEnv, tempDir } from "./helpers.ts";
import { noService } from "./pbrService.ts";

test("a results file's variable has the file's name, as Julia can spell it", () => {
  const first = (file: string) => resultsNames(file)[0];
  assert.equal(first("runs/motor-step.pbr"), "motor_step");
  assert.equal(first("θ run (2).PBR"), "θ_run_2");
  assert.equal(first("2026-12-25 step.pbr"), "results_2026_12_25_step");
  assert.equal(first("---.pbr"), "results");
  assert.deepEqual(resultsNames("step.pbr").slice(0, 3), ["step", "step_2", "step_3"]);
});

test("loading one runs in the Console under a free name, from the folder that is in, and again under the same", async () => {
  const dir = tempDir("julix-load-");
  const ran: string[] = [],
    told: Run[] = [];
  const session = new JuliaSession(new Folder(dir), new Control(), (e) => e.type === "run" && told.push({ ...e.run }));
  const request = async (op: string, args?: { code: string; cell: string }, note?: (n: object) => void) => {
    const say = (text: string) => note?.({ type: "stream", name: "stdout", text });
    if (op === "variables") return [{ name: "step_2", type: "JulixBase.Results", summary: "" }];
    if (args?.cell === "julix: load results")
      say("step_2\tstep.pbr"); // `step` is Julia's, and the Console is in runs/
    else if (args?.cell === "julix: series") say('1\t{"results":"runs/step.pbr"}\n');
    else if (!args?.cell.startsWith("julix:")) ran.push(args?.code.trim() ?? "");
    return { data: null };
  };
  const up = Promise.resolve({ rt: { request }, lease: { backend: "native" }, source: "console", cell: "console" });
  Object.assign(session, { session: up, open: () => up });
  try {
    for (const times of [1, 2]) {
      session.loadResults("runs/step.pbr");
      for (let i = 0; i < 100 && told.at(-1)?.state !== "done"; i++) await new Promise((done) => setTimeout(done, 10));
      assert.equal(ran.at(-1), 'using JulixBase: load_results\nstep_2 = load_results("step.pbr")', `time ${times}`);
      assert.deepEqual([told.at(-1)?.state, told.at(-1)?.code], ["done", ran.at(-1)]);
      assert.equal(session.variables[0].results, "runs/step.pbr");
      told.length = 0;
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const loaded = (name: string, results: string): Variable => ({
  name,
  type: "JulixBase.Results",
  summary: `Results("${results}": 1 tables, 3 signals)`,
  results,
});
const SIGNALS = [
  { id: "w_meas", name: "Motor speed", unit: "rad/s", type: "f64", table: "main" },
  { id: "u_cmd", unit: "V", type: "f64", table: "main", interpolation: "hold" },
  { id: "note", type: "text", table: "main" },
];
const rows = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => from + i)
    .map((i) => `${i / 10},${150 * (1 - Math.exp(-i / 10))},${i < 5 ? 0 : 12},${i ? "" : "start"}\n`)
    .join("");

/** `run` with a page on a folder, the service, and the service's own way to that folder. */
async function withApp(name: string, run: (page: Page, ws: string, ask: PbrAsk) => Promise<void>) {
  const tmp = tempDir(`julix-results-${name}-`),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(path.join(ws, "runs"), { recursive: true });
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\n");
  const app: App = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat"), results: true });
  const back = setEnv({ PAPERBOAT_RUNTIME_DIR: path.join(tmp, "run") });
  try {
    await withPbrFolder({ dir: ws }, async (ask) => {
      const page = await app.page({ viewport: { width: 1400, height: 860 }, go: false });
      await hearServer(page);
      await page.goto(app.url);
      await page.getByRole("treeitem", { name: /a\.jl/ }).first().waitFor();
      await run(page, ws, ask);
    });
  } finally {
    back();
    await app.close();
  }
}

/** A run being written at `file`: what adds rows to it, and what ends it. */
async function begun(ask: PbrAsk, file: string) {
  const manifest = { title: "Motor step", origin: { app: "simplicial" } };
  const { id } = await ask<{ id: string }>("POST", "write", { body: { kind: "results", path: file, manifest } });
  const table = { id: "main", unit: "s" };
  await ask("POST", `write/${id}/results/table`, { body: { table, signals: SIGNALS } });
  return {
    add: (from: number, to: number) =>
      ask("POST", `write/${id}/results/rows`, { query: { table: "main" }, body: rows(from, to) }),
    finish: () => ask("POST", `write/${id}/finish`, { body: {} }),
  };
}
/** What the plot's ⋯ › `item` downloads as `name`. */
async function exported(page: Page, plot: Locator, item: string, name: string) {
  await plot.getByRole("button", { name: "More" }).click();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: item, exact: true }).click(),
  ]);
  assert.equal(file.suggestedFilename(), name);
  return fs.readFileSync(await file.path());
}
const curve = (page: Page, name: string) => row(page, name).locator("svg polyline");

test(
  "the signals of the file a variable was loaded from are listed under it, and follow the file",
  {
    skip: skip || noService,
    timeout: 120_000,
  },
  () =>
    withApp("rows", async (page, ws, ask) => {
      const run = await begun(ask, "runs/motor.pbr");
      await run.add(0, 20);
      await variablesSay(page, [loaded("motor", "runs/motor.pbr"), { name: "k", type: "Int64", summary: "3" }]);
      const panel = workspace(page);
      await row(page, "w_meas").waitFor();
      assert.match(await row(page, "motor").innerText(), /Results · 3 signals\s+runs\/motor\.pbr/);
      assert.match(await row(page, "w_meas").innerText(), /Motor speed · 20 · rad\/s/);
      assert.match(await row(page, "u_cmd").innerText(), /Signal · 20 · V/);
      await curve(page, "w_meas").waitFor();
      await curve(page, "u_cmd").waitFor();
      assert.equal(await curve(page, "note").count(), 0, "a text has no curve");
      await panel.getByText("Still being written").waitFor();

      // more of the run, then its end
      const drawn = await curve(page, "w_meas").getAttribute("points");
      await run.add(20, 60);
      await row(page, "w_meas").getByText("Motor speed · 60 · rad/s").waitFor();
      await page.waitForFunction(
        ([was]) => document.querySelector(".var-recorded polyline")?.getAttribute("points") !== was,
        [drawn],
      );
      await run.finish();
      await panel.getByText("Still being written").waitFor({ state: "detached" });

      // one open: the kit's plot of that signal
      await row(page, "w_meas").click();
      const plot = panel.locator(".pb-results");
      await plot.locator("canvas").first().waitFor();
      assert.match(await plot.innerText(), /w_meas|Motor speed/);
      assert.doesNotMatch(await plot.innerText(), /u_cmd/);

      // its picture, drawn by the kit: the trace, its name and its unit, as SVG and as PNG at twice the size
      const svg = (await exported(page, plot, "Picture, SVG", "motor-step.svg")).toString("utf8");
      assert.match(svg, /^<svg [^>]*width="\d+"/);
      for (const text of ["Motor speed", "rad/s"]) assert.ok(svg.includes(text), `the SVG says ${text}`);
      assert.doesNotMatch(svg, /u_cmd|NaN/);
      const points = Math.max(...[...svg.matchAll(/ (?:d|points)="([^"]+)"/g)].map((m) => m[1].split(/[ML ]+/).length));
      assert.ok(points > 30, `the trace's samples are in the SVG: ${points}`);
      const png = await exported(page, plot, "Picture, PNG", "motor-step.png");
      assert.equal(png.subarray(1, 4).toString("latin1"), "PNG");
      const size = (name: string) => Number(new RegExp(`^<svg [^>]*${name}="(\\d+)"`).exec(svg)?.[1]);
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2 * size("width"), 2 * size("height")]);
      // an export that fails says why
      await page.route(/\/export\b/, (r) => r.fulfill({ status: 500, body: "" }));
      await plot.getByRole("button", { name: "More" }).click();
      await page.getByRole("menuitem", { name: "CSV, all", exact: true }).click();
      await page.locator(".toast", { hasText: "Export CSV, all: the pbr service refused export (500)" }).waitFor();
      for (const theme of process.env.JULIX_SHOTS ? ["light", "dark"] : []) {
        await page.evaluate((next) => {
          document.documentElement.dataset.theme = next;
        }, theme);
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(process.env.JULIX_SHOTS as string, `julix-results-${theme}.png`) });
      }

      // found by a signal's name, or by what it is called
      const filter = page.getByLabel("Filter variables");
      await filter.fill("speed");
      await row(page, "u_cmd").waitFor({ state: "detached" });
      assert.equal(await row(page, "w_meas").count(), 1);
      assert.equal(await row(page, "k").count(), 0);
      await filter.fill("motor");
      await row(page, "u_cmd").waitFor();
      await filter.press("Escape"); // takes the words out (paperboat-ui#1036)
      assert.equal(await filter.inputValue(), "");

      // an edit by any app shows, and a file that is gone says so
      await ask("POST", "edit", {
        query: { path: "runs/motor.pbr" },
        body: { app: "malachite", ops: [{ op: "set_signal", signal: "u_cmd", unit: "mV" }] },
      });
      await row(page, "u_cmd").getByText("Signal · 60 · mV").waitFor();
      fs.rmSync(path.join(ws, "runs/motor.pbr"));
      await panel.getByText("runs/motor.pbr: ").waitFor();
      assert.equal(await row(page, "u_cmd").count(), 0);
    }),
);

// A browser keeps six requests to one server open at most, and an event stream holds one for good: a stream a file left
// none for the script, the Console or the next file (julix#528). The files of a folder share one.
test("with seven results files listed the script is still saved and the Console runs, and a changed file is read again", {
  skip: skip || noService,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-results-seven-"),
    ws = path.join(tmp, "ws"),
    script = path.join(ws, "a.jl");
  fs.mkdirSync(path.join(ws, "runs"), { recursive: true });
  fs.writeFileSync(script, "x = 1\n");
  const julia = await daemon(tmp);
  const ran: string[] = [];
  julia.on.eval = (code, cell) => {
    if (!cell.startsWith("julix:")) ran.push(code.trim());
    return undefined;
  };
  const bin = quietCli(path.join(tmp, "paperboat"));
  const app = await startApp(ws, { tmp, bin, daemon: julia.sock, results: true });
  const back = setEnv({ PAPERBOAT_RUNTIME_DIR: path.join(tmp, "run") });
  try {
    await withPbrFolder({ dir: ws }, async (ask) => {
      // one in the folder itself, six in a folder in it, each of its own length
      const files = [
        "r0.pbr",
        "runs/r1.pbr",
        "runs/r2.pbr",
        "runs/r3.pbr",
        "runs/r4.pbr",
        "runs/r5.pbr",
        "runs/r6.pbr",
      ];
      for (const [i, file] of files.entries()) {
        const run = await begun(ask, file);
        await run.add(0, i + 5);
        await run.finish();
      }
      const page = await app.page({ viewport: { width: 1400, height: 860 }, go: false });
      await hearServer(page);
      await page.goto(app.url);
      await page.getByRole("treeitem", { name: /a\.jl/ }).dblclick();
      const editor = page.locator(".cm-content");
      await editor.getByText("x = 1").waitFor();
      await variablesSay(
        page,
        files.map((file, i) => loaded(`r${i}`, file)),
      );
      await page.waitForTimeout(1500); // each is read and followed

      await page.locator(".cm-line").first().click();
      await page.keyboard.press("End");
      await page.keyboard.type(" # kept");
      await page.keyboard.press("Control+s");
      const saved = () => fs.readFileSync(script, "utf8") === "x = 1 # kept\n";
      for (let i = 0; i < 100 && !saved(); i++) await page.waitForTimeout(50);
      assert.ok(saved(), "the script is saved");

      const listed = (text: string) => workspace(page).getByText(text);
      for (const i of files.keys()) await listed(`Motor speed · ${i + 5} · rad/s`).waitFor();
      for (const [file, rows] of [
        ["r0.pbr", 5],
        ["runs/r4.pbr", 9],
      ] as const) {
        await ask("POST", "edit", {
          query: { path: file },
          body: { app: "malachite", ops: [{ op: "set_signal", signal: "u_cmd", unit: "mV" }] },
        });
        await listed(`Signal · ${rows} · mV`).waitFor();
      }

      const field = page.getByRole("textbox", { name: "Julia expression" });
      await field.click();
      await page.keyboard.type("k = 2.5");
      await page.keyboard.press("Enter");
      for (let i = 0; i < 200 && !ran.includes("k = 2.5"); i++) await page.waitForTimeout(50);
      assert.ok(ran.includes("k = 2.5"), "the Console runs");
    });
  } finally {
    back();
    await app.close();
    julia.close();
  }
});

test(
  "a results file that isn't there, or isn't one, says so under its variable, and is read once it is there",
  {
    skip: skip || noService,
    timeout: 120_000,
  },
  () =>
    withApp("none", async (page, ws, ask) => {
      fs.writeFileSync(path.join(ws, "runs/bad.pbr"), "not a results file");
      const vars = [loaded("bad", "runs/bad.pbr"), loaded("late", "runs/late.pbr")];
      await variablesSay(page, vars);
      const notes = workspace(page).locator(".var-results-note");
      await notes.filter({ hasText: "runs/bad.pbr: " }).waitFor();
      await notes.filter({ hasText: "runs/late.pbr: " }).waitFor();
      const run = await begun(ask, "runs/late.pbr");
      await run.add(0, 5);
      await run.finish();
      await variablesSay(page, vars); // the session's news after the next run
      await row(page, "w_meas").getByText("Motor speed · 5 · rad/s").waitFor();
    }),
);

test(
  "a results file opened from Files is loaded as a variable, and before Julia runs it is offered",
  {
    skip: skip || noService,
    timeout: 120_000,
  },
  () =>
    withApp("open", async (page, _ws, ask) => {
      const run = await begun(ask, "motor-step.pbr");
      await run.add(0, 5);
      await run.finish();
      const asked: unknown[] = [];
      await page.route("**/api/results/load", (r) => {
        asked.push(r.request().postDataJSON());
        return r.fulfill({ json: {} });
      });
      const file = page.getByRole("treeitem", { name: /motor-step\.pbr/ });
      await file.click();
      const offer = page.locator(".toast", { hasText: "motor-step.pbr is a results file" });
      await offer.waitFor();
      assert.deepEqual(asked, [], "nothing runs unasked");
      await offer.getByRole("button", { name: "Load as a variable" }).click();
      await workspace(page)
        .getByRole("tab", { name: /Variables/, selected: true })
        .waitFor();
      assert.deepEqual(asked, [{ path: "motor-step.pbr" }]);

      await serverSays(page, { type: "session", state: "running" });
      await file.dblclick();
      for (let i = 0; i < 100 && asked.length < 2; i++) await page.waitForTimeout(50);
      await page.waitForTimeout(300);
      assert.equal(asked.length, 2, "loaded at once, and once for a double click");
    }),
);
