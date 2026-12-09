// The Files menu by the mouse: a right click on a script, then a press on Open opens it. The kit's tree closes its
// menu on any press in the page, which took the item away before its click (since paperboat-ui fb871a1; ui#138 fixed
// it). Needs the built page (npm run build) and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { tempDir, quietCli } from "./helpers.ts";

test("the Files menu: a mouse press on Open opens the script", { skip, timeout: 60_000 }, async () => {
  const tmp = tempDir("julix-filemenu-");
  const ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "pump.jl"), "pump_rate = 42  # the pump's own line\n");
  // a stand-in paperboat: no settings yet, nothing else
  quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  try {
    const page = await app.page();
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
    await app.close();
  }
});
