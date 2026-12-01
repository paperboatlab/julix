// Morph mode (paperboat-ui#116) end to end in a browser: a .md clicked in Julix's tree (Malachite opens it, by
// apps.toml `opens`) turns the page into Malachite's at that file, once what is typed is saved. A save that fails
// keeps the page here, the typing in the editor, and says why. A stand-in CLI and a stand-in Malachite page.
// Needs the built page (npm run build) and a Chrome or Chromium: set CHROME. Skipped without either.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { serve } from "../server/main.ts";

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/lib64/chromium-browser/chromium-browser", "/usr/lib/chromium/chromium", "/usr/bin/chromium"].find((p) => p && fs.existsSync(p));
const built = fs.existsSync(new URL("../dist/index.html", import.meta.url));
const skip = process.platform !== "linux" ? "Linux only" : !built ? "no dist/ (npm run build)" : !chrome && "no Chrome (set CHROME)";

test("a .md clicked in Julix morphs the page into Malachite at it, after a save; a failed save stays", { skip, timeout: 120_000 }, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-morph-")));
  const ws = path.join(tmp, "ws"), a = path.join(ws, "a.jl"), cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  fs.writeFileSync(a, "x = 1\n");
  fs.writeFileSync(path.join(ws, "note.md"), "# Note\n");
  const malachite = http.createServer((_q, r) => r.end("<!doctype html><title>lab · Malachite</title><p>Malachite</p>")).listen(0, "127.0.0.1");
  await new Promise((r) => malachite.once("listening", r));
  const there = `http://127.0.0.1:${(malachite.address() as { port: number }).port}`;
  fs.writeFileSync(cli, `#!/bin/sh
case "$1 $2" in
  "app list") echo '[{"name":"malachite","label":"Malachite","installed":{},"opens":["md"]},{"name":"julix","label":"Julix","installed":{},"opens":["jl"]}]' ;;
  "app open") echo '{"url":"${there}"}' ;;
  *) echo '{}' ;;
esac
`, { mode: 0o755 });
  const env = { PAPERBOAT_HOME: process.env.PAPERBOAT_HOME, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, PAPERBOAT_BIN: process.env.PAPERBOAT_BIN };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home"); process.env.XDG_CONFIG_HOME = path.join(tmp, "config"); process.env.PAPERBOAT_BIN = cli;
  const { server, ready } = serve(ws, 0);
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    await ready;
    const page = await (await browser.newContext()).newPage();
    const here = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
    await page.goto(here);
    await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
    await page.locator(".cm-content").waitFor();

    // typed, and the save fails: the click on note.md stays here, the typing kept, the failure said
    let asked = 0;
    page.on("request", (q) => { if (q.url().endsWith("/api/apps/open")) asked++; });
    await page.route("**/api/file?path=a.jl", (r) => (r.request().method() === "PUT" ? r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"disk full"}' }) : r.continue()));
    page.on("dialog", (d) => void d.accept());   // the unsaved page's leave prompt, were it asked
    await page.locator(".cm-line").first().click();
    await page.keyboard.press("End");
    await page.keyboard.type(" + 1");
    await page.getByRole("treeitem", { name: /note\.md/ }).first().click();
    await page.getByText("Couldn't save a.jl").first().waitFor();
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(page.url(), here);
    assert.equal(asked, 0, "no other app asked for");
    assert.match(await page.locator(".cm-content").innerText(), /x = 1 \+ 1/);

    // the save goes through: the page is Malachite's, at the file, by a morph
    await page.unroute("**/api/file?path=a.jl");
    await page.getByRole("treeitem", { name: /note\.md/ }).first().click();
    await page.waitForURL((u) => u.href.startsWith(`${there}/?open=note.md&morph=`), { timeout: 15_000 });
    assert.equal(fs.readFileSync(a, "utf8"), "x = 1 + 1\n");
  } finally {
    await browser.close();
    server.close(); malachite.close();
    for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
