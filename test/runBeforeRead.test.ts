// F5 while a script's text was still on its way ran the script shown before it, under the new one's name: nothing runs
// before the script is shown. Needs the built page and a Chrome, as keys.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { tempDir } from "./helpers.ts";

test("F5 before the script has come runs nothing; once it shows, it runs its own text", {
  skip,
  timeout: 60_000,
}, async () => {
  const tmp = tempDir("julix-early-run-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "d1.jl"), "a = 1\n");
  fs.writeFileSync(path.join(ws, "d2.jl"), "b = 2\n");
  const app = await startApp(ws, { tmp });
  try {
    const page = await app.page({ viewport: { width: 1400, height: 900 } });
    const row = (name: string) => page.getByRole("treeitem", { name: new RegExp(`^${name.replace(".", "\\.")}`) });
    const code = page.locator(".ed .cm-content");
    const runs: { path: string; code: string }[] = [];
    await page.route("**/api/run", (r) => {
      runs.push(JSON.parse(r.request().postData() ?? "{}"));
      return r.fulfill({ status: 503, contentType: "application/json", body: '{"error":"not in this test"}' });
    });
    let answer = () => {};
    const gate = new Promise<void>((go) => {
      answer = go;
    });
    let seen = () => {};
    const asked = new Promise<void>((yes) => {
      seen = yes;
    });
    await page.route(
      (u) => u.pathname === "/api/file" && u.searchParams.get("path") === "d2.jl",
      async (route) => {
        seen();
        await gate;
        await route.continue();
      },
    );
    await row("d1.jl").dblclick();
    await code.getByText("a = 1").waitFor();
    await row("d2.jl").dblclick();
    await asked;
    await page.keyboard.press("F5");
    await page.waitForTimeout(500); // a run asked for would be here by now
    assert.equal(runs.length, 0, "nothing runs");
    answer();
    await code.getByText("b = 2").waitFor();
    const ran = page.waitForResponse((r) => r.url().endsWith("/api/run")); // the stand-in has it by then
    await page.keyboard.press("F5");
    await ran;
    assert.deepEqual(
      runs.map((r) => [r.path, r.code]),
      [["d2.jl", "b = 2\n"]],
    );
  } finally {
    await app.close();
  }
});
