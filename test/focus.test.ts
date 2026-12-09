// End to end in a browser: focus mode (paperboat-ui#67). Ctrl Shift F in the script collapses Files, Figure, Console
// and Workspace (the rail and the bar stay), View › Focus mode is checked, and the key never reaches the script (no
// newline, no run: Julix's own Ctrl Enter and Shift Enter run code); the same key opens the panels again exactly as
// they were, every one at the same place and size. Needs the built page (npm run build) and a Chrome or Chromium: set
// CHROME, or have one where Linux keeps it. Skipped without either.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium, type Page } from "playwright-core";
import { Control } from "../server/control.ts";
import { serve } from "../server/main.ts";

const chrome = [
  process.env.CHROME,
  "/usr/bin/google-chrome",
  "/usr/lib64/chromium-browser/chromium-browser",
  "/usr/lib/chromium/chromium",
  "/usr/bin/chromium",
].find((p) => p && fs.existsSync(p));
const built = fs.existsSync(new URL("../dist/index.html", import.meta.url));
const skip =
  process.platform !== "linux"
    ? "Linux only"
    : !built
      ? "no dist/ (npm run build)"
      : !chrome && "no Chrome (set CHROME)";

type Box = { name: string; cls: string; x: number; y: number; w: number; h: number };
const boxes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".panel, .split-pane, .bay")].map((e) => {
      const r = e.getBoundingClientRect();
      return {
        name: e.getAttribute("aria-label") ?? e.className,
        cls: e.className,
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
      };
    }),
  ) as Promise<Box[]>;

test("Ctrl Shift F: Files, Figure, Console and Workspace collapse, and come back as they were", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-focus-")));
  const ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\ny = 2\n");
  const env = {
    PAPERBOAT_HOME: process.env.PAPERBOAT_HOME,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME,
    PAPERBOAT_BIN: process.env.PAPERBOAT_BIN,
  };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  process.env.XDG_CONFIG_HOME = path.join(tmp, "config");
  process.env.PAPERBOAT_BIN = settingsCli(tmp);
  const { server, ready } = serve(ws, 0, new Control(path.join(tmp, "control.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    await ready;
    const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
    const runs: string[] = [];
    await page.route("**/api/run", (r) => {
      runs.push(r.request().postData() ?? "");
      return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"not in this test"}' });
    });
    // every request that does something (any but a read), whatever command sent it
    const sent: string[] = [];
    page.on("request", (q) => {
      if (q.method() !== "GET") sent.push(`${q.method()} ${new URL(q.url()).pathname}`);
    });
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
    await page.locator(".cm-content").waitFor();
    // a layout of the user's own: the Workspace hidden (Ctrl Alt B), the Figure narrower than its default (its gutter's keys)
    await page.keyboard.press("Control+Alt+KeyB");
    await page.getByRole("separator", { name: "Figure width" }).focus();
    await page.keyboard.press("Shift+ArrowRight");
    await page.locator(".cm-line").last().click();
    await page.waitForTimeout(900); // the panels' slide
    const before = await boxes(page);
    const at = (bs: Box[], n: string) => bs.find((b) => b.name === n || b.name.startsWith(`${n} `))!;
    assert.ok(/\bhidden\b/.test(at(before, "Workspace").cls), "the Workspace hidden by hand");
    const text = await page.locator(".cm-content").innerText();
    sent.length = 0;

    await page.keyboard.press("Control+Shift+KeyF");
    await page.waitForTimeout(900);
    const on = await boxes(page);
    for (const n of ["Files", "Figure", "Workspace"])
      assert.ok(/\bhidden\b/.test(at(on, n).cls) && at(on, n).w <= 40, `${n} collapsed to its slim bar`);
    assert.ok(/\bhidden\b/.test(at(on, "Console").cls), "the Console collapsed to its head");
    assert.ok(at(on, "Script").w > at(before, "Script").w + 300, "the script takes the room");
    assert.equal(await page.locator(".cm-content").innerText(), text, "no newline in the script");
    assert.deepEqual(runs, [], "nothing ran");
    assert.deepEqual(sent, [], "no command sent anything (no run, no save)");
    assert.equal(
      await page.locator('[role="dialog"], [role="menu"], .cm-search').count(),
      0,
      "no dialog, menu or search panel",
    );
    assert.ok(
      await page
        .locator(".cm-content")
        .evaluate((e) => e === document.activeElement || e.contains(document.activeElement)),
      "the focus stays in the script",
    );
    if (process.env.PB_SHOTS) await page.screenshot({ path: path.join(process.env.PB_SHOTS, "julix-focus.png") });

    await page.getByRole("menubar").getByRole("menuitem", { name: "View", exact: true }).click();
    assert.equal(
      await page.getByRole("menuitemcheckbox", { name: /^Focus mode/ }).getAttribute("aria-checked"),
      "true",
    );
    await page.keyboard.press("Escape");
    await page.locator(".cm-line").last().click();
    await page.keyboard.press("Escape");
    assert.ok(/\bhidden\b/.test(at(await boxes(page), "Files").cls), "Esc doesn't leave");

    await page.keyboard.press("Control+Shift+KeyF");
    await page.waitForTimeout(900);
    const after = await boxes(page);
    assert.deepEqual(
      after.map((b) => [b.name, b.cls]),
      before.map((b) => [b.name, b.cls]),
      "the same panels open, the Workspace still hidden",
    );
    for (const [i, b] of before.entries())
      for (const k of ["x", "y", "w", "h"] as const)
        assert.ok(Math.abs(after[i][k] - b[k]) < 0.5, `${b.name} ${k}: ${b[k]} → ${after[i][k]}`);
    await page.getByRole("menubar").getByRole("menuitem", { name: "View", exact: true }).click();
    assert.equal(
      await page.getByRole("menuitemcheckbox", { name: /^Focus mode/ }).getAttribute("aria-checked"),
      "false",
    );
    await page.keyboard.press("Escape");

    // Ctrl Shift Enter is Run the script (every cell, as Malachite's Run all cells), not focus mode
    await page.locator(".cm-line").last().click();
    runs.length = 0;
    await page.keyboard.press("Control+Shift+Enter");
    await waitFor(() => runs.length === 1);
    assert.equal(JSON.parse(runs[0]).kind, "file");
    assert.equal(await page.locator(".cm-content").innerText(), text, "no newline in the script");
    await page.waitForTimeout(900);
    assert.deepEqual(
      (await boxes(page)).map((b) => [b.name, b.cls]),
      before.map((b) => [b.name, b.cls]),
      "the panels as they were",
    );

    // Settings › Shortcuts lists both
    await page.keyboard.press("Control+Comma");
    await page.getByRole("dialog").getByText("Shortcuts", { exact: true }).click();
    const keys = await page.getByRole("dialog").innerText();
    assert.match(keys, /Focus mode\s*Ctrl Shift F\b/);
    assert.match(keys, /Run a\.jl\s*F5, Ctrl Shift Enter\b/);
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

/** A stand-in for `paperboat settings set` (as keys.test.ts's): merges the patch into settings.json. */
function settingsCli(tmp: string) {
  const cli = path.join(tmp, "paperboat"),
    file = path.join(tmp, "home", "settings.json");
  fs.writeFileSync(
    cli,
    `#!/usr/bin/env node
const fs = require("node:fs"), f = ${JSON.stringify(file)};
if (process.argv[2] !== "settings") { console.log("[]"); process.exit(0); }
let s = {}; try { s = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
const p = JSON.parse(fs.readFileSync(0, "utf8") || "{}"), fill = p.$fill; delete p.$fill;
for (const [k, v] of Object.entries(p)) if (!fill || !(k in s)) s[k] = v;
s.rev = (s.rev || 0) + 1;
fs.mkdirSync(require("node:path").dirname(f), { recursive: true });
fs.writeFileSync(f + ".tmp", JSON.stringify(s)); fs.renameSync(f + ".tmp", f);
console.log(JSON.stringify(s));
`,
    { mode: 0o755 },
  );
  return cli;
}

async function waitFor(ok: () => boolean, ms = 5000) {
  for (const end = Date.now() + ms; !ok(); await new Promise((r) => setTimeout(r, 50)))
    if (Date.now() > end) throw new Error("timed out");
}
