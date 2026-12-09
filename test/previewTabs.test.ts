// Preview tabs (the hub's "Preview tabs" note, paperboat-ui#209): a click in Files opens a script in one italic tab,
// the next click takes its place; a double click, typing, Enter on the shown preview or a run keeps it; a reload
// keeps the strip as it was. Needs the built page (npm run build) and a Chrome, as fileMenu.test.ts.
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

/** The strip as names, the preview marked with *: "main.jl *model.jl". */
const strip = (page: Page) =>
  page
    .locator('[role="tablist"][aria-label="Open scripts"] [role="tab"]')
    .evaluateAll((ts) =>
      ts
        .map((t) => `${t.classList.contains("preview") ? "*" : ""}${t.querySelector(".editor-tab-name")!.textContent}`)
        .join(" "),
    );

test("preview tabs: a click looks, the next look takes its place, a double click, typing or Enter keeps it", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "julix-preview-")));
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  for (const n of ["a", "b", "c", "d"])
    fs.writeFileSync(path.join(ws, `${n}.jl`), `${n}_value = 1  # the script ${n}\n`);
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
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    const row = (n: string) => page.getByRole("treeitem", { name: new RegExp(`^${n}\\.jl`) });
    const shows = (n: string) =>
      page
        .locator(".cm-content", { hasText: `the script ${n}` })
        .first()
        .waitFor({ timeout: 5000 });
    const until = async (want: string) => {
      for (let i = 0; i < 50 && (await strip(page)) !== want; i++) await page.waitForTimeout(100);
      assert.equal(await strip(page), want);
    };

    await row("a").click();
    await shows("a");
    await until("*a.jl");
    assert.equal(
      await page.getByRole("tab", { name: "a.jl, preview" }).count(),
      1,
      "a screen reader hears it is a preview",
    );
    await row("b").click();
    await shows("b");
    await until("*b.jl"); // the next look takes its place: one tab, not two

    await row("c").dblclick();
    await shows("c");
    await until("c.jl"); // a double click in Files keeps it
    await row("a").click();
    await shows("a");
    await until("c.jl *a.jl"); // a new preview opens right of the shown tab

    await page.locator(".cm-content").first().click();
    await page.keyboard.type("x");
    await until("c.jl a.jl"); // the first edit keeps it

    await row("b").click();
    await shows("b");
    await until("c.jl a.jl *b.jl");
    await page.getByRole("tab", { name: "b.jl, preview" }).dblclick();
    await until("c.jl a.jl b.jl"); // a double click on the tab keeps it

    await row("d").click();
    await shows("d");
    await until("c.jl a.jl b.jl *d.jl");
    await page.reload();
    await until("c.jl a.jl b.jl *d.jl"); // a reload keeps the preview a preview
    await page.getByRole("tab", { name: "d.jl, preview" }).focus();
    await page.keyboard.press("Enter");
    await until("c.jl a.jl b.jl d.jl"); // Enter on the shown preview keeps it
  } finally {
    await browser.close();
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
