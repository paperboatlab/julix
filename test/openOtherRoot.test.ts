// Morph QA N1: a morph into Julix on another folder than it last ran on (every first morph into an example) dropped the
// file it was asked to open: `/?open=knobs.jl` opened it, then the workspace's load found another root than the one the
// tabs were kept for and emptied the strip, the asked-for tab with it. The kept tabs go; the asked-for one stays.
// Needs the built page (npm run build) and a Chrome, as previewTabs.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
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

test("?open= opens its file when Julix last ran on another folder (Morph QA N1)", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-open-root-")));
  const ws = path.join(tmp, "example"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(path.join(ws, "pedal"), { recursive: true });
  fs.writeFileSync(path.join(ws, "pedal", "knobs.jl"), "knobs = 1  # the knobs\n");
  fs.writeFileSync(path.join(ws, "other.jl"), "other = 1\n");
  fs.writeFileSync(cli, `#!/usr/bin/env node\nconsole.log(process.argv[2] === "settings" ? "{}" : "[]");\n`, {
    mode: 0o755,
  });
  const env = {
    PAPERBOAT_HOME: process.env.PAPERBOAT_HOME,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME,
    PAPERBOAT_BIN: process.env.PAPERBOAT_BIN,
  };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  process.env.XDG_CONFIG_HOME = path.join(tmp, "config");
  process.env.PAPERBOAT_BIN = cli;
  const { server, ready } = serve(ws, 0, new Control(path.join(tmp, "control.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    await ready;
    const context = await browser.newContext();
    // Julix last ran on the user's own hub, with a tab of its own there
    await context.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("julix.root", JSON.stringify("/home/someone/Documents/paperboat/my-hub"));
      localStorage.setItem("julix.tabs", JSON.stringify(["mine.jl"]));
      localStorage.setItem("julix.current", JSON.stringify("mine.jl"));
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/?open=pedal%2Fknobs.jl`);
    const strip = () =>
      page.locator('[role="tablist"][aria-label="Open scripts"] [role="tab"] .editor-tab-name').allTextContents();
    await page.getByRole("treeitem").first().waitFor({ timeout: 10_000 }); // the workspace has loaded
    await page.waitForTimeout(1500); // and anything after it
    const tabs = await strip();
    assert.deepEqual(tabs, ["knobs.jl"], "the asked-for file, and none of the other folder's tabs");
  } finally {
    await browser.close();
    server.close();
    for (const [k, v] of Object.entries(env)) v === undefined ? delete process.env[k] : (process.env[k] = v);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
