// Preview tabs (the hub's "Preview tabs" note, paperboat-ui#209): a click in Files opens a script in one italic tab,
// the next click takes its place; a double click, typing, Enter on the shown preview or a run keeps it; a reload
// keeps the strip as it was. Needs the built page (npm run build) and a Chrome, as fileMenu.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { tempDir, quietCli } from "./helpers.ts";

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
  const tmp = tempDir("julix-preview-");
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  for (const n of ["a", "b", "c", "d"])
    fs.writeFileSync(path.join(ws, `${n}.jl`), `${n}_value = 1  # the script ${n}\n`);
  quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  try {
    const page = await app.page();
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
    await app.close();
  }
});
