// End to end in a browser: a script Julix saved still shows what is written to it from outside (another editor's
// atomic save, a script writing in place, #53), and with unsaved changes the page asks before replacing them: no
// save or run goes over the change meanwhile, Esc saves neither text, and a stray Enter or Space loses nothing.
// Needs the built page (npm run build) and a Chrome or Chromium: set CHROME. Skipped without either.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";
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

test("saved in Julix, then written from outside: the editor shows it; unsaved changes ask first (#53)", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-ext-")));
  const ws = path.join(tmp, "ws"),
    a = path.join(ws, "a.jl");
  fs.mkdirSync(ws);
  fs.writeFileSync(a, "x = 1\n");
  const env = { PAPERBOAT_HOME: process.env.PAPERBOAT_HOME, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME };
  process.env.PAPERBOAT_HOME = path.join(tmp, "home");
  process.env.XDG_CONFIG_HOME = path.join(tmp, "config");
  const { server, ready } = serve(ws, 0);
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    await ready;
    const page = await (await browser.newContext()).newPage();
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    await page
      .getByRole("treeitem", { name: /a\.jl/ })
      .or(page.getByText("a.jl", { exact: true }))
      .first()
      .click();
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
      fs.writeFileSync(`${a}~`, `z = ${i}\n`);
      fs.renameSync(`${a}~`, a);
      await shows(`z = ${i}`);
    }

    // unsaved here and changed outside: asked; nothing is written or run meanwhile, not by autosave, F5, Ctrl F5 or Ctrl Enter
    const dialog = page.getByRole("dialog", { name: /a\.jl changed on disk/ });
    const runs: string[] = [];
    await page.route("**/api/run", (r) => {
      runs.push(r.request().postData() ?? "");
      return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"not in this test"}' });
    });
    const typeAtEnd = async (t: string) => {
      await page.locator(".cm-line").first().click();
      await page.keyboard.press("End");
      await page.keyboard.type(t);
    };
    await typeAtEnd(" # mine");
    fs.writeFileSync(a, "theirs = 1\n");
    await dialog.waitFor();
    for (const key of ["F5", "Control+F5", "Control+Enter"]) await page.keyboard.press(key);
    await new Promise((r) => setTimeout(r, 1200)); // past autosave's pause
    assert.equal(fs.readFileSync(a, "utf8"), "theirs = 1\n");
    assert.deepEqual(runs, []);
    assert.ok(await dialog.isVisible());

    // Esc saves neither: the typing stays here, unsaved, and the next run or save asks again
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(fs.readFileSync(a, "utf8"), "theirs = 1\n");
    await shows("z = 1 # mine");
    await page.keyboard.press("F5"); // a run asks again, and doesn't run
    await dialog.waitFor();
    assert.deepEqual(runs, []);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await typeAtEnd("!");
    await dialog.waitFor();
    assert.equal(fs.readFileSync(a, "utf8"), "theirs = 1\n");

    // Load from disk takes theirs, and saves nothing after
    await dialog.getByRole("button", { name: "Load from disk" }).click();
    await shows("theirs = 1");
    await new Promise((r) => setTimeout(r, 1200));
    assert.equal(fs.readFileSync(a, "utf8"), "theirs = 1\n");

    // Keep mine: what is typed here is saved over theirs
    await typeAtEnd(" # mine");
    fs.writeFileSync(a, "theirs = 2\n");
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Keep mine" }).click();
    await disk("theirs = 1 # mine\n");

    // the server's own check: a save made over text the file no longer holds is refused
    const put = (base: string) =>
      page.evaluate(
        async (b) =>
          (
            await fetch("/api/file?path=a.jl", {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ text: "late\n", base: b }),
            })
          ).status,
        base,
      );
    assert.equal(await put("0".repeat(64)), 409);
    assert.equal(fs.readFileSync(a, "utf8"), "theirs = 1 # mine\n");

    // the dialog opens as someone types: their next Enter, Space or Shift Enter (run line) loses nothing
    for (const [i, key] of ["Enter", "Space", "Shift+Enter"].entries()) {
      if (await dialog.isVisible()) {
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "detached" });
      }
      await typeAtEnd(` #k${i}`);
      const typed = await editor.innerText();
      fs.writeFileSync(a, `outside ${i}\n`);
      await dialog.waitFor();
      await page.keyboard.press(key);
      await new Promise((r) => setTimeout(r, 1200));
      assert.equal(fs.readFileSync(a, "utf8"), `outside ${i}\n`, key);
      assert.equal((await editor.innerText()).replace(/\n+$/, ""), typed.replace(/\n+$/, ""), key); // the typing stays, unsaved
    }
    assert.deepEqual(runs, []);
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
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
