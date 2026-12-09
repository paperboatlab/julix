// The Files menu by the mouse: a right click on a script, then a press on Open opens it. The kit's tree closes its
// menu on any press in the page, which took the item away before its click (since paperboat-ui fb871a1; ui#138 fixed
// it). Needs the built page (npm run build) and a Chrome, as keys.test.ts.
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

test("the Files menu: a mouse press on Open opens the script", { skip, timeout: 60_000 }, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-filemenu-")));
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "pump.jl"), "pump_rate = 42  # the pump's own line\n");
  // a stand-in paperboat: no settings yet, nothing else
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
  // no Julia here: a Control on a socket nothing listens on, never started
  const { server, ready } = serve(ws, 0, new Control(path.join(tmp, "control.sock"), false));
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    await ready;
    const page = await (await browser.newContext()).newPage();
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    await page.getByRole("treeitem", { name: /pump\.jl/ }).click({ button: "right" });
    assert.equal(await page.locator(".cm-content", { hasText: "own line" }).count(), 0, "not open before the press");
    await page
      .locator(".file-menu")
      .getByRole("menuitem", { name: /^Open\b/ })
      .first()
      .click(); // the mouse: pointerdown, then click
    await page.locator(".cm-content", { hasText: "the pump's own line" }).first().waitFor({ timeout: 5000 });
    assert.equal(await page.locator(".file-menu").count(), 0, "the menu closed after its item ran");
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
