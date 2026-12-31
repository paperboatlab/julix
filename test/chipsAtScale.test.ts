// The result at the end of a line takes the room its line leaves, at 75 and 125 % in a browser tab too
// (paperboat-ui#1033): it was cut too early at 75 %, and lay over the code at 125 %. Needs the built page
// (npm run build) and a Chrome or Chromium.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { variablesSay } from "./boardPage.ts";
import { skip, startApp } from "./browser.ts";
import { hearServer, serverSays } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

// lines of every length, so that some leave the chip less room than its words take, whatever the fonts
const NAMES = Array.from({ length: 24 }, (_, i) => `k${i}`);
const CODE = NAMES.map((n, i) => `${n} = 1 # ${"x".repeat(30 + i * 4)}`).join("\n");
const GAP = 12; // the chip's gap to its line's code, in the page's pixels

test("a line's result takes the room its line leaves, at every scale", { skip, timeout: 90_000 }, async () => {
  const tmp = tempDir("julix-chips-"),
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
    await variablesSay(
      page,
      NAMES.map((name) => ({ name, type: "String", summary: "words that take some room" })),
    );
    await serverSays(page, {
      type: "run",
      run: { id: "r1", kind: "file", source: "a.jl", line: 1, code: CODE, state: "done", outputs: [] },
    });
    await page.locator(".cm-content .res").first().waitFor();
    for (const [n, scale] of [0.75, 1.25, 1].entries()) {
      await page.evaluate((z) => {
        // as the kit's applyScale does in a browser tab
        document.documentElement.style.zoom = z === 1 ? "" : String(z);
        document.documentElement.style.setProperty("--page-zoom", String(z));
      }, scale);
      await page.setViewportSize({ width: 1280 - n, height: 800 }); // the editor measures again
      await page.waitForTimeout(500);
      const chips = await page.locator(".cm-content .res").evaluateAll((els) =>
        els
          .filter((e) => getComputedStyle(e).visibility !== "hidden")
          .map((e) => {
            const line = document.createRange(),
              label = e.firstElementChild as HTMLElement;
            line.setStartBefore(e.closest(".cm-line")!.firstChild!);
            line.setEndBefore(e);
            const right = Math.max(...[...line.getClientRects()].map((r) => r.right));
            return { gap: e.getBoundingClientRect().left - right, cut: label.scrollWidth > label.clientWidth };
          }),
      );
      const at = `at ${scale * 100} %: `;
      assert.ok(
        chips.some((c) => c.cut),
        `${at}some chip is cut`,
      );
      for (const c of chips) {
        assert.ok(c.gap >= (GAP - 2) * scale, `${at}a chip lies over its line (${c.gap} px)`);
        if (c.cut) assert.ok(c.gap <= (GAP + 4) * scale, `${at}a chip is cut with room to spare (${c.gap} px)`);
      }
    }
  } finally {
    await app.close();
  }
});
