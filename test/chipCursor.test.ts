// The cursor at the end of a line that shows its value beside it (a chip at the editor's right edge) is drawn where the
// line's text ends, not in the chip. Needs the built page (npm run build) and a Chrome, as chipsAtScale.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { variablesSay } from "./boardPage.ts";
import { skip, startApp } from "./browser.ts";
import { hearServer, serverSays } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

const CODE = "t = 0:0.1:10\ny = exp.(-0.3 .* t) .* cos.(2 .* t)";

test("the cursor at the end of a line with a value beside it is drawn where the text ends", {
  skip,
  timeout: 90_000,
}, async () => {
  const tmp = tempDir("julix-chipcursor-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), `${CODE}\n`);
  const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
  try {
    const page = await app.page({ viewport: { width: 1280, height: 800 }, go: false });
    await hearServer(page);
    await page.goto(app.url);
    await page.getByRole("treeitem", { name: /^a\.jl/ }).click();
    await page.locator(".cm-content").waitFor();
    // where the line's text ends and where the cursor is drawn, in the page's pixels
    const where = () =>
      page.evaluate(() => {
        const line = [...document.querySelectorAll(".cm-line")][1];
        const text = document.createRange();
        text.selectNodeContents(line);
        text.setEndBefore(line.querySelector(".res") ?? line.lastChild!);
        const cursor = document.querySelector(".cm-cursor-primary, .cm-cursor")?.getBoundingClientRect();
        return {
          textEnd: Math.round(Math.max(...[...text.getClientRects()].map((r) => r.right))),
          cursor: cursor && Math.round(cursor.left),
        };
      });
    const line = page.locator(".cm-line").nth(1);
    await line.click({ position: { x: 20, y: 8 } });
    await page.keyboard.press("End");
    await variablesSay(page, [
      { name: "t", type: "StepRangeLen{Float64}", summary: "0.0:0.1:10.0", size: 101 },
      { name: "y", type: "Vector{Float64}", summary: "101-element Vector{Float64}", size: 101 },
    ]);
    await serverSays(page, {
      type: "run",
      run: { id: "r1", kind: "file", source: "a.jl", line: 1, code: CODE, state: "done", outputs: [] },
    });
    await page.locator(".cm-content .res").first().waitFor();
    await page.waitForTimeout(400);
    const at = async (how: string) => {
      await page.waitForTimeout(250); // the cursor is drawn a moment after the key
      const { textEnd, cursor } = await where();
      assert.ok(cursor !== undefined, `${how}: no cursor`);
      assert.ok(Math.abs(cursor - textEnd) <= 2, `${how}: cursor at ${cursor}, text ends at ${textEnd}`);
    };
    await at("the chip came while the cursor was at the end");
    await page.keyboard.press("Home");
    await page.keyboard.press("End");
    await at("End");
    const box = (await line.boundingBox())!;
    await page.mouse.click(box.x + box.width - 4, box.y + box.height / 2);
    await at("a click behind the chip");
  } finally {
    await app.close();
  }
});
