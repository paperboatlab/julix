// A series with a value that is not there (NaN): its line has a gap there, in the Workspace panel and on a Board's card.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { SeriesValues, Variable } from "../shared/types.ts";
import { skip, startApp } from "./browser.ts";
import { boardKey, cardOn, row, seedBoard, variable, variablesSay, workspace } from "./boardPage.ts";
import { hearServer } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

test("a NaN in a series is a gap on its Board card and in the Workspace panel", {
  skip,
  timeout: 90000,
}, async () => {
  const tmp = tempDir("series-gaps-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\n");
  seedBoard(ws, "test", { name: "Test", columns: 6, cards: [variable("v1", "s")] });
  const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
  try {
    const page = await app.page({ viewport: { width: 1400, height: 860 }, go: false });
    await hearServer(page);
    // two lines and a value alone between two gaps
    const series: SeriesValues = {
      kind: "series",
      t: [0, 1, 2, 3, 4, 5, 6],
      channels: [{ label: "position", unit: "m", values: [1, 2, "NaN", 4, "NaN", 6, 7] }],
    };
    await page.route("**/api/values?*", (r) => r.fulfill({ json: series }));
    await page.goto(app.url);
    await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
    await page.locator(".cm-content").waitFor();
    await variablesSay(page, [
      {
        name: "s",
        type: "ResultSeries",
        summary: "ResultSeries",
        series: { size: [7, 1], unit: "m", span: "0–6 s" },
      } as Variable,
    ]);
    await row(page, "s").click();
    const canvas = workspace(page).locator(".iplot canvas");
    await canvas.waitFor();
    // the columns of the plot's frame, by their place along x (0 to 6), that hold the curve's colour
    const inked = (at: number[]) =>
      canvas.evaluate((element, places) => {
        const c = element as HTMLCanvasElement;
        const over = c.parentElement!.querySelector(".u-over")!.getBoundingClientRect();
        const box = c.getBoundingClientRect();
        return places.map((place) => {
          const x = Math.round((over.x - box.x + (over.width * place) / 6) * devicePixelRatio);
          const y = Math.round((over.y - box.y) * devicePixelRatio);
          const { data } = c.getContext("2d")!.getImageData(x, y, 1, Math.floor(over.height * devicePixelRatio));
          for (let i = 0; i < data.length; i += 4)
            if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > 60)
              return true;
          return false;
        });
      }, at);
    await page.waitForTimeout(300);
    assert.deepEqual(await inked([0.5, 1.5, 2.5, 3, 3.5, 4.5, 5.5]), [true, false, false, true, false, false, true]);

    await boardKey(page).click();
    const card = cardOn(page, "s");
    await card.locator(".instrument.graph polyline").first().waitFor();
    const lines = await card
      .locator(".instrument.graph polyline")
      .evaluateAll((all) => all.map((p) => p.getAttribute("points")!.trim().split(" ")));
    assert.deepEqual(
      lines.map((l) => l.length),
      [2, 2, 2],
    );
    assert.ok(!lines.flat().some((point) => point.includes("NaN")));
    assert.equal(lines[1][0], lines[1][1], "the value alone is a dot");
  } finally {
    await app.close();
  }
});
