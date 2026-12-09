// julix#135: typing in a script, then another script shown before autosave's pause (700 ms) ran out, kept the typing
// nowhere: the script left was never saved. Now it is saved as the other one shows. Needs the built page and a Chrome,
// as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { tempDir } from "./helpers.ts";

test("typing, then another script within 200 ms: the typing is saved, and shows when the script comes back", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("julix-quick-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "d1.jl"), "a = 1\n");
  fs.writeFileSync(path.join(ws, "d2.jl"), "b = 2\n");
  const app = await startApp(ws, { tmp });
  try {
    const page = await app.page({ viewport: { width: 1400, height: 900 } });
    const row = (name: string) => page.getByRole("treeitem", { name: new RegExp(`^${name.replace(".", "\\.")}`) });
    const code = page.locator(".ed .cm-content");
    const text = () => code.innerText().then((t) => t.replace(/​/g, "").trim());
    const until = async (f: () => boolean | Promise<boolean>, ms = 8000) => {
      const end = Date.now() + ms;
      while (!(await f())) {
        if (Date.now() > end) throw new Error("timed out");
        await new Promise((r) => setTimeout(r, 50));
      }
    };
    await row("d1.jl").dblclick();
    await until(async () => (await text()) === "a = 1");
    await code.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type("X1 = 11");
    await page.waitForTimeout(150);
    await row("d2.jl").dblclick();
    await until(async () => (await text()) === "b = 2");
    await until(() => fs.readFileSync(path.join(ws, "d1.jl"), "utf8").includes("X1 = 11"), 3000);
    await row("d1.jl").click();
    await until(async () => (await text()).includes("X1 = 11"));
    assert.equal(fs.readFileSync(path.join(ws, "d2.jl"), "utf8"), "b = 2\n", "the other script untouched");
  } finally {
    await app.close();
  }
});
