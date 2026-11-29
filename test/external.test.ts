// End to end in a browser: a script Julix saved still shows what is written to it from outside (another editor's
// atomic save, a script writing in place, #53), and with unsaved changes the page asks before replacing them.
// Needs the built page (npm run build) and a Chrome or Chromium: set CHROME. Skipped without either.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { serve } from "../server/main.ts";

const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/lib64/chromium-browser/chromium-browser", "/usr/lib/chromium/chromium", "/usr/bin/chromium"].find((p) => p && fs.existsSync(p));
const built = fs.existsSync(new URL("../dist/index.html", import.meta.url));
const skip = process.platform !== "linux" ? "Linux only" : !built ? "no dist/ (npm run build)" : !chrome && "no Chrome (set CHROME)";

test("saved in Julix, then written from outside: the editor shows it; unsaved changes ask first (#53)", { skip, timeout: 120_000 }, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-ext-")));
  const ws = path.join(tmp, "ws"), a = path.join(ws, "a.jl");
  fs.mkdirSync(ws);
  fs.writeFileSync(a, "x = 1\n");
  const env = { PAPERBOAT_HOME: process.env.PAPERBOAT_HOME, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home"); process.env.XDG_CONFIG_HOME = path.join(tmp, "config");
  const { server, ready } = serve(ws, 0);
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    await ready;
    const page = await (await browser.newContext()).newPage();
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    await page.getByRole("treeitem", { name: /a\.jl/ }).or(page.getByText("a.jl", { exact: true })).first().click();
    const editor = page.locator(".cm-content");
    await editor.waitFor();
    const shows = (text: string) => waitFor(async () => (await editor.innerText()).trim() === text.trim());
    const disk = (text: string) => waitFor(async () => fs.readFileSync(a, "utf8") === text);

    // Julix saves (autosave: a temp file renamed over a.jl)
    await page.locator(".cm-line").first().click();
    await page.keyboard.press("End");
    await page.keyboard.type(" + 1");
    await disk("x = 1 + 1\n");

    // then from outside, again and again: in place (a script, echo >), and renamed over (another editor, git)
    for (let i = 0; i < 2; i++) {
      fs.writeFileSync(a, `y = ${i}\n`);
      await shows(`y = ${i}`);
      fs.writeFileSync(`${a}~`, `z = ${i}\n`); fs.renameSync(`${a}~`, a);
      await shows(`z = ${i}`);
    }

    // unsaved here and changed outside: asked, nothing written meanwhile; Load from disk takes theirs
    const dialog = page.getByRole("dialog", { name: /a\.jl changed on disk/ });
    await page.locator(".cm-line").first().click();
    await page.keyboard.press("End");
    await page.keyboard.type(" # mine");
    fs.writeFileSync(a, "theirs = 1\n");
    await dialog.waitFor();
    await new Promise((r) => setTimeout(r, 1200));   // past autosave's pause: it waits for the answer
    assert.equal(fs.readFileSync(a, "utf8"), "theirs = 1\n");
    await dialog.getByRole("button", { name: "Load from disk" }).click();
    await shows("theirs = 1");
    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(fs.readFileSync(a, "utf8"), "theirs = 1\n");

    // Keep mine: what is typed here is saved over theirs
    await page.locator(".cm-line").first().click();
    await page.keyboard.press("End");
    await page.keyboard.type(" # mine");
    fs.writeFileSync(a, "theirs = 2\n");
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Keep mine" }).click();
    await disk("theirs = 1 # mine\n");
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

async function waitFor(ok: () => boolean | Promise<boolean>, ms = 5000) {
  const end = Date.now() + ms;
  while (!(await ok())) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 50));
  }
}
