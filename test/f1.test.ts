// F1 in the page (paperboat-ui docs/export.md): with the focus in a panel or a dialog it opens that one's page in the
// docs (help/<id>.html, at "next" for a checkout); in the script's text it opens Help with Julia's docs, as before.
// A refusal's toast offers Learn more on its message's page. Needs the built page (npm run build) and a Chrome, as
// keys.test.ts.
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
const DOCS = "https://paperboatlab.org/docs/julix/next/help/";

test("F1: the docs' page of the focused panel or dialog; in the script's text, Help", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-f1-")));
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "pump.jl"), "pump_rate = 42\n");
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
    const page = await (await browser.newContext()).newPage();
    // what F1 opens: window.open's URL, kept instead of a new tab
    await page.addInitScript(() => {
      (window as any).opened = [];
      window.open = ((u: string) => {
        (window as any).opened.push(String(u));
        return null;
      }) as typeof window.open;
    });
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    const opened = async () => page.evaluate(() => (window as any).opened.splice(0) as string[]);

    // the Files panel
    await page.getByRole("treeitem", { name: /pump\.jl/ }).focus();
    await page.keyboard.press("F1");
    assert.deepEqual(await opened(), [`${DOCS}julix.panel.files.html`]);

    // a dialog: Settings (Ctrl ,), over the panel that had the focus
    await page.keyboard.press("Control+,");
    await page.getByRole("dialog", { name: "Settings" }).waitFor();
    await page.getByRole("dialog", { name: "Settings" }).locator("button").first().focus();
    await page.keyboard.press("F1");
    assert.deepEqual(await opened(), [`${DOCS}julix.dialog.settings.html`]);
    // Settings › Shortcuts says what F1 does, in both places
    await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Shortcuts" }).click();
    const f1Row = page.locator(".key-row", { has: page.locator("kbd", { hasText: /^F1$/ }) });
    assert.match(
      await f1Row.innerText(),
      /In the script or the console line: Julia's docs\.[\s\S]*On a panel or dialog: its page in the Interface reference/,
    );
    await page.keyboard.press("Escape");
    await page.getByRole("dialog", { name: "Settings" }).waitFor({ state: "detached" });

    // Ctrl K, whose box is no kit Dialog
    await page.keyboard.press("Control+k");
    await page.locator(".search-box input").waitFor();
    await page.keyboard.press("F1");
    assert.deepEqual(await opened(), [`${DOCS}julix.dialog.search.html`]);
    await page.keyboard.press("Escape");

    // the script's text keeps F1 for Julia's docs: Help, and no page opened
    await page.getByRole("treeitem", { name: /pump\.jl/ }).click();
    await page.locator(".cm-content", { hasText: "pump_rate" }).click();
    await page.keyboard.press("F1");
    await page.getByRole("dialog", { name: "Help" }).waitFor();
    assert.deepEqual(await opened(), []);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog", { name: "Help" }).waitFor({ state: "detached" });
    // so does the console line, as the script's text (the PM, julix#175): Help, not the Console's page
    await page.getByRole("textbox", { name: "Julia expression" }).focus();
    await page.keyboard.press("F1");
    await page.getByRole("dialog", { name: "Help" }).waitFor();
    assert.deepEqual(await opened(), []);
    // and in Help, F1 is Help's own page
    await page.getByRole("dialog", { name: "Help" }).locator("input").first().focus();
    await page.keyboard.press("F1");
    assert.deepEqual(await opened(), [`${DOCS}julix.dialog.help.html`]);
    await page.keyboard.press("Escape");

    // an AskDialog (Rename, F2 in Files), and a refusal from the server: its toast's Learn more is its message's page
    await page.getByRole("treeitem", { name: /pump\.jl/ }).focus();
    await page.keyboard.press("F2");
    const ask = page.getByRole("dialog", { name: "Rename" });
    await ask.waitFor();
    await ask.locator("input").focus();
    await page.keyboard.press("F1");
    assert.deepEqual(await opened(), [`${DOCS}julix.dialog.rename.html`]);
    await ask.locator("input").fill("../outside.jl");
    await page.keyboard.press("Enter");
    const more = page.locator(".toast", { hasText: "outside the folder" }).locator(".toast-more");
    await more.waitFor();
    assert.equal(await more.getAttribute("href"), `${DOCS}julix.msg.outside-folder.html`);
    assert.equal(await more.textContent(), "Learn more");

    // a kit toast (Files' undo history: the rename) links Learn more to its entry in Julix's docs (DocsScope)
    if (await ask.isVisible()) await page.keyboard.press("Escape");
    await page.getByRole("treeitem", { name: /pump\.jl/ }).focus();
    await page.keyboard.press("F2");
    await ask.waitFor();
    await ask.locator("input").fill("pumps.jl");
    await page.keyboard.press("Enter");
    const kitMore = page.locator(".toast", { hasText: "Renamed pump.jl to pumps.jl" }).locator(".toast-more");
    await kitMore.waitFor();
    assert.equal(await kitMore.getAttribute("href"), `${DOCS}kit.msg.renamed.html`);
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
