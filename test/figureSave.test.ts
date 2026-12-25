// The Figure panel's Save: where the dialog opens (the folder opened, or the documents folder for an example), what
// its answer means, and the server writing the figure (never Julia), as SVG or PNG as the figure offers, so an
// example's figure saves too but never into an example. Then in a browser (needs the built page and a Chrome, as
// keys.test.ts): the panel's key opens the system's save dialog with that default, and the file is written.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Browser, Page } from "playwright-core";
import { figureStem, saveFolder, saveTarget } from "../client/figure/save.ts";
import { Control } from "../server/control.ts";
import { scratchFor } from "../server/examples.ts";
import { serve } from "../server/main.ts";
import { launch, skip } from "./browser.ts";
import { setEnv, tempDir } from "./helpers.ts";
import { caller, listening, portOf } from "./server.ts";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text>1</text></svg>';
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

test("Save's default name and folder, and what the dialog's answer means", () => {
  assert.equal(figureStem("sub/plot.jl", 2), "plot-figure-2");
  assert.equal(figureStem("console", 1), "repl-figure-1");
  assert.equal(saveFolder({ root: "/home/u/work" }, "/home/u/Documents"), "/home/u/work");
  assert.equal(
    saveFolder({ root: "/x/paperboat-examples/julix/01", readOnly: true }, "/home/u/Documents"),
    "/home/u/Documents",
  );
  assert.equal(saveFolder(null, "/home/u/Documents"), "/home/u/Documents");
  assert.deepEqual(saveTarget("/w/a.svg", ["svg", "png"]), { path: "/w/a.svg", format: "svg" });
  assert.deepEqual(saveTarget("/w/a.PNG", ["svg", "png"]), { path: "/w/a.PNG", format: "png" });
  assert.deepEqual(saveTarget("/w/a", ["svg", "png"]), { path: "/w/a.svg", format: "svg" }); // none: the first offered
  assert.deepEqual(saveTarget("/w/a.pdf", ["png"]), { path: "/w/a.pdf.png", format: "png" });
  assert.deepEqual(saveTarget("/w/a.svg", ["png"]), { refused: "svg" }); // a JulixPlot figure no longer kept
});

/** A paperboat CLI that knows one Julix example (its root, so it is read-only) and no hubs. */
function cli(tmp: string, ex: string) {
  const p = path.join(tmp, "paperboat");
  const ENTRY = {
    id: "julix/01-numerics",
    app: "julix",
    kind: "julix",
    name: "01 Numerics",
    description: "",
    path: ex,
    root: path.dirname(ex),
  };
  fs.writeFileSync(
    p,
    `#!/bin/sh
case "$*" in
  "example list --app julix --json") echo '${JSON.stringify([ENTRY])}' ;;
  "hub list --json") echo '[]' ;;
  *) echo '{"error": "no"}'; exit 2 ;;
esac
`,
    { mode: 0o755 },
  );
  return p;
}

/** A run's figures as a session leaves them: an SVG, a PNG and a JulixPlot scene. */
function figures(data: string, run = "r1") {
  const dir = path.join(data, "figures", run);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "1.svg"), SVG);
  fs.writeFileSync(path.join(dir, "2.png"), PNG);
  fs.writeFileSync(path.join(dir, "3.json"), JSON.stringify({ scene: { id: "figure-1" }, buffers: "" }));
  fs.writeFileSync(
    path.join(dir, "run.json"),
    JSON.stringify({ id: run, kind: "file", source: "sub/plot.jl", started: new Date().toISOString() }),
  );
}

/** A folder and an example (under the CLI's examples root), the documents folder, and the env a server reads. */
function places() {
  const tmp = tempDir("julix-figsave-");
  const ws = path.join(tmp, "work"),
    ex = path.join(tmp, "examples", "julix", "01-numerics"),
    docs = path.join(tmp, "Documents");
  for (const d of [ws, ex, docs]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(ex, "main.jl"), "1\n");
  const restoreEnv = setEnv({
    PAPERBOAT_HOME: path.join(tmp, "home"),
    PAPERBOAT_BIN: cli(tmp, ex),
    XDG_DOCUMENTS_DIR: docs,
    XDG_CONFIG_HOME: path.join(tmp, "config"),
  });
  const restore = () => {
    restoreEnv();
    fs.rmSync(tmp, { recursive: true, force: true });
  };
  return { tmp, ws, ex, docs, restore };
}

async function started(dir: string, tmp: string) {
  // no Julia: a Control on a socket nothing listens on, never started
  const { server, ready } = serve(dir, { port: 0, control: new Control(path.join(tmp, "control.sock"), false) });
  await listening(server);
  await ready;
  const port = portOf(server);
  return { server, port, call: caller(`http://127.0.0.1:${port}`) };
}

test("the server saves a figure where it is asked, as SVG or PNG as the figure offers; never into an example", {
  skip: process.platform === "win32",
}, async () => {
  const { tmp, ws, ex, docs, restore } = places();
  const one = await started(ws, tmp);
  try {
    figures(path.join(ws, ".julix"));
    const { call } = one;
    assert.equal((await call("GET", "/api/workspace")).json.documents, docs);
    assert.deepEqual((await call("GET", "/api/figure/formats?run=r1&n=1")).json, { formats: ["svg"] });
    assert.deepEqual((await call("GET", "/api/figure/formats?run=r1&n=2")).json, { formats: ["png"] });
    const scene = (await call("GET", "/api/figure/formats?run=r1&n=3")).json; // no session keeps it: PNG, as drawn
    assert.deepEqual(scene.formats, ["png"]);
    assert.match(scene.why, /SVG needs the figure from the running session; run the script again/);

    // an image figure: its own bytes, beside the script, the user's file
    const to = path.join(ws, "sub", "plot-figure-1.svg");
    assert.deepEqual((await call("POST", "/api/figure/save", { run: "r1", n: 1, path: to })).json, { path: to });
    assert.equal(fs.readFileSync(to, "utf8"), SVG);
    assert.equal(fs.statSync(to).uid, process.getuid?.());
    assert.equal(
      (await call("POST", "/api/figure/save", { run: "r1", n: 2, path: path.join(ws, "p.png") })).status,
      200,
    );
    assert.deepEqual(fs.readFileSync(path.join(ws, "p.png")), PNG);
    // what it doesn't save as is refused, and nothing is written
    for (const [n, p] of [
      [1, "x.png"],
      [2, "x.svg"],
      [3, "x.svg"],
      [1, "x.pdf"],
    ] as const) {
      const r = await call("POST", "/api/figure/save", { run: "r1", n, path: path.join(ws, p) });
      assert.ok(r.status === 409 || r.status === 400, `${n} ${p}: ${r.status}`);
      assert.equal(fs.existsSync(path.join(ws, p)), false);
    }
    assert.match(
      (await call("POST", "/api/figure/save", { run: "r1", n: 3, path: path.join(ws, "x.svg") })).json.error,
      /run the script again to save it as SVG/,
    );
    // a JulixPlot figure no longer kept: the PNG the page drew, and only a PNG
    assert.equal(
      (
        await call("POST", "/api/figure/save", {
          run: "r1",
          n: 3,
          path: path.join(ws, "s.png"),
          png: PNG.toString("base64"),
        })
      ).status,
      200,
    );
    assert.deepEqual(fs.readFileSync(path.join(ws, "s.png")), PNG);
    assert.equal(
      (
        await call("POST", "/api/figure/save", {
          run: "r1",
          n: 3,
          path: path.join(ws, "t.png"),
          png: Buffer.from("<svg/>").toString("base64"),
        })
      ).status,
      409,
    );
    assert.equal(
      (await call("POST", "/api/figure/save", { run: "r1", n: 3, path: path.join(ws, "u.png") })).status,
      409,
    );
    // never into an example
    const r = await call("POST", "/api/figure/save", { run: "r1", n: 1, path: path.join(ex, "f.svg") });
    assert.equal(r.status, 403);
    assert.match(r.json.error, /is an example and can't be changed: copy it/);
    assert.equal(fs.existsSync(path.join(ex, "f.svg")), false);
  } finally {
    one.server.close();
  }
  // an example's window: its figures (in its scratch folder) save, to the documents folder; never into it
  const two = await started(ex, tmp);
  try {
    const w = (await two.call("GET", "/api/workspace")).json.workspace;
    assert.equal(w.readOnly, true);
    figures(scratchFor(ex), "r2");
    const to = path.join(docs, "main-figure-1.svg");
    assert.equal((await two.call("POST", "/api/figure/save", { run: "r2", n: 1, path: to })).status, 200);
    assert.equal(fs.readFileSync(to, "utf8"), SVG);
    assert.equal(
      (await two.call("POST", "/api/figure/save", { run: "r2", n: 1, path: path.join(ex, "f.svg") })).status,
      403,
    );
    assert.deepEqual(fs.readdirSync(ex), ["main.jl"]);
  } finally {
    two.server.close();
    fs.rmSync(scratchFor(ex), { recursive: true, force: true });
    restore();
  }
});

/** A page with a stand-in for the Paperboat window's shell: its save dialog answers `answer(suggested)` and records
 *  what it was asked. */
async function page(browser: Browser, port: number, answer: string) {
  const p = await (await browser.newContext()).newPage();
  const asked: unknown[][] = [];
  await p.exposeFunction("pbAsked", (...a: unknown[]) => {
    asked.push(a);
  });
  await p.addInitScript((to) => {
    (window as unknown as { paperboatShell: unknown }).paperboatShell = {
      pickFile: async () => null,
      pickFolder: async () => null,
      reveal: () => {},
      pickSave: async (name: string, types: string[], title: string) => {
        await (window as unknown as { pbAsked: (...a: unknown[]) => Promise<void> }).pbAsked(name, types, title);
        return to.replace("$DEFAULT", name);
      },
    };
  }, answer);
  await p.goto(`http://127.0.0.1:${port}/`);
  return { p, asked };
}

async function showFigure(p: Page, n: number) {
  await p.getByRole("tab", { name: /Figures/ }).click();
  // the Figures list's row (the panel's own hide key is "Hide Figure 1" too)
  await p.locator(".pb-picture-card-face", { hasText: `Figure ${n}` }).click();
  await p.locator(".figp .panel-head b", { hasText: `Figure ${n}` }).waitFor();
}

test("in a browser: the Figure panel's Save key opens the save dialog in the folder, with the figure's name; an example's in Documents", {
  skip,
  timeout: 120_000,
}, async () => {
  const { tmp, ws, ex, docs, restore } = places();
  figures(path.join(ws, ".julix"));
  figures(scratchFor(ex), "r2");
  const one = await started(ws, tmp),
    two = await started(ex, tmp);
  const browser = await launch();
  try {
    // the folder opened: the default is beside it, the figure's name, SVG offered; the answer is written
    const a = await page(browser, one.port, "$DEFAULT");
    await showFigure(a.p, 1);
    const save = a.p.getByRole("button", { name: "Save the figure… (SVG or PNG)" });
    assert.equal(await save.getAttribute("title"), "Save the figure… (SVG or PNG)"); // its tooltip
    await save.click();
    await a.p.getByText("Saved plot-figure-1.svg").waitFor();
    assert.deepEqual(a.asked, [[path.join(ws, "plot-figure-1.svg"), ["svg"], "Save the figure"]]);
    assert.equal(fs.readFileSync(path.join(ws, "plot-figure-1.svg"), "utf8"), SVG);
    if (process.env.PB_SHOTS) await a.p.screenshot({ path: path.join(process.env.PB_SHOTS, "julix-figure-save.png") });
    // a PNG figure: offered as PNG
    await showFigure(a.p, 2);
    await save.click();
    await a.p.getByText("Saved plot-figure-2.png").waitFor();
    assert.deepEqual(a.asked.at(-1), [path.join(ws, "plot-figure-2.png"), ["png"], "Save the figure"]);

    // an example: the documents folder, and the file goes there
    const b = await page(browser, two.port, "$DEFAULT");
    await showFigure(b.p, 1);
    await b.p.getByRole("button", { name: "Save the figure… (SVG or PNG)" }).click();
    await b.p.getByText("Saved plot-figure-1.svg").waitFor();
    assert.deepEqual(b.asked, [[path.join(docs, "plot-figure-1.svg"), ["svg"], "Save the figure"]]);
    assert.equal(fs.readFileSync(path.join(docs, "plot-figure-1.svg"), "utf8"), SVG);
    assert.deepEqual(fs.readdirSync(ex), ["main.jl"]);
    // answered with a .png for an SVG figure: refused, said so, nothing written
    const c = await page(browser, one.port, path.join(ws, "wrong.png"));
    await showFigure(c.p, 1);
    await c.p.getByRole("button", { name: "Save the figure… (SVG or PNG)" }).click();
    await c.p.getByText("Not saved as PNG").waitFor();
    assert.equal(fs.existsSync(path.join(ws, "wrong.png")), false);
  } finally {
    await browser.close();
    one.server.close();
    two.server.close();
    fs.rmSync(scratchFor(ex), { recursive: true, force: true });
    restore();
  }
});

test("in a browser with no Paperboat window: Save asks for the path typed (~ the home folder), and writes there", {
  skip,
  timeout: 120_000,
}, async () => {
  const { tmp, ws, restore } = places();
  const restoreHome = setEnv({ HOME: tmp }); // the server's home folder: ~ is the temporary folder
  figures(path.join(ws, ".julix"));
  const one = await started(ws, tmp);
  const browser = await launch();
  try {
    const p = await (await browser.newContext()).newPage();
    await p.goto(`http://127.0.0.1:${one.port}/`);
    await showFigure(p, 1);
    await p.getByRole("button", { name: "Save the figure… (SVG or PNG)" }).click();
    // the kit's TypedPath in save mode: the default beside the folder, with the home folder as ~
    const ask = p.getByRole("dialog", { name: "Save the figure" });
    const where = ask.getByRole("textbox", { name: "Where to save, a whole path" });
    assert.equal(await where.inputValue(), "~/work/plot-figure-1.svg");
    // not a whole path: said, nothing written
    await where.fill("typed.svg");
    await where.press("Enter");
    await ask.getByText("A whole path").waitFor();
    // ~ is the home folder
    await where.fill("~/work/typed.svg");
    await where.press("Enter");
    await p.getByText("Saved typed.svg").waitFor();
    assert.equal(fs.readFileSync(path.join(ws, "typed.svg"), "utf8"), SVG);
    assert.equal(fs.existsSync(path.join(ws, "typed.svg.svg")), false);
    // Cancel: nothing asked, nothing written
    await p.getByRole("button", { name: "Save the figure… (SVG or PNG)" }).click();
    await ask.getByRole("button", { name: "Cancel" }).click();
    await ask.waitFor({ state: "detached" });
    assert.deepEqual(
      fs.readdirSync(ws).filter((f) => f.endsWith(".svg")),
      ["typed.svg"],
    );
  } finally {
    await browser.close();
    one.server.close();
    restoreHome();
    restore();
  }
});
