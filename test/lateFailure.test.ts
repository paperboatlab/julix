// A file that fails to come after another was asked for took the shown script with it: the script stays. Needs the
// built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { tempDir } from "./helpers.ts";

test("back on a script, then the file left before it fails to come (not text, or gone): the script stays", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("julix-late-fail-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "d1.jl"), "a = 1\n");
  fs.writeFileSync(path.join(ws, "d2.bin"), Buffer.from([0, 255, 254, 0, 1, 2]));
  fs.writeFileSync(path.join(ws, "d3.jl"), "c = 3\n");
  const app = await startApp(ws, { tmp });
  try {
    for (const [left, gone] of [
      ["d2.bin", false],
      ["d3.jl", true],
    ] as const) {
      const page = await app.page({ viewport: { width: 1400, height: 900 } });
      const row = (name: string) => page.getByRole("treeitem", { name: new RegExp(`^${name.replace(".", "\\.")}`) });
      const code = page.locator(".ed .cm-content");
      let answer = () => {};
      const gate = new Promise<void>((go) => {
        answer = go;
      });
      let seen = () => {};
      const asked = new Promise<void>((yes) => {
        seen = yes;
      });
      await page.route(
        (u) => u.pathname === "/api/file" && u.searchParams.get("path") === left,
        async (route) => {
          seen();
          await gate;
          await route.continue();
        },
      );
      await row("d1.jl").dblclick();
      await code.getByText("a = 1").waitFor();
      await row(left).dblclick();
      await asked;
      await row("d1.jl").dblclick();
      await code.getByText("a = 1").waitFor();
      if (gone) fs.rmSync(path.join(ws, left));
      const failed = page.waitForResponse((r) => r.url().includes(`path=${left}`));
      answer();
      assert.ok(!(await failed).ok(), `${left} fails to come`);
      await page.waitForTimeout(500); // what the failure did to the page is done by now
      assert.equal(await code.count(), 1, `${left}: the script still shows`);
      await page.context().close();
    }
  } finally {
    await app.close();
  }
});
