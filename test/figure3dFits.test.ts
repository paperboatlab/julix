// A long 3D figure in the Figure pane, which is higher than wide: once the pane has slid open the whole of its box
// stands in the frame, and again after Reset in a pane of another width. Needs the built page (npm run build) and a
// Chrome, as figurePane.test.ts; no Julia (the figure is JulixPlot's surface, made long).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { FIGURE } from "../shared/types.ts";
import { skip, startApp } from "./browser.ts";
import { hearServer, seedFigures, serverSays } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

/** Of the 3D view's picture: how many pixels are drawn at all, and how many of them on its left and right edge. */
const drawn = (page: Page) =>
  page.locator(".fig-ax3-stage .scene > canvas").evaluate((c: HTMLCanvasElement) => {
    const { width, height } = c;
    const g = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d")!;
    g.drawImage(c, 0, 0);
    const { data } = g.getImageData(0, 0, width, height);
    const is = (x: number, y: number) => {
      const [r, gr, b, a] = data.subarray(4 * (y * width + x));
      return a! > 0 && Math.min(r!, gr!, b!) < 250;
    };
    let [all, edge] = [0, 0];
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (is(x, y)) {
          all++;
          if (x < 2 || x > width - 3) edge++;
        }
    return { all, edge, aspect: width / height };
  });

test("a long 3D figure stands whole in the narrow pane", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("julix-fig3d-");
  const ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\n");
  seedFigures(ws, "r1", 1);
  const figures = path.join(ws, ".julix/figures/r1");
  const figure = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures/scenes/surface.json"), "utf8"));
  figure.scene.layout.items[0].block.half = [1, 0.2, 0.05];
  fs.rmSync(path.join(figures, "1.svg"));
  fs.writeFileSync(path.join(figures, "1.json"), JSON.stringify(figure));
  const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
  try {
    const page = await app.page({ viewport: { width: 1200, height: 860 }, go: false });
    await hearServer(page);
    await page.goto(app.url);
    await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
    await page.locator(".cm-content").waitFor();
    const outputs = [{ type: "figure", n: 1, mime: FIGURE }];
    await serverSays(page, {
      type: "run",
      run: { id: "r1", kind: "file", source: "a.jl", line: 1, code: "surface()", state: "done", outputs },
    });
    const whole = async (when: string) => {
      await page.locator(".fig-ax3-stage canvas").first().waitFor();
      await page.waitForTimeout(900);
      const { all, edge, aspect } = await drawn(page);
      assert.ok(aspect < 1, `${when}: higher than wide (${aspect})`);
      assert.ok(all > 1000, `${when}: drawn (${all} pixels)`);
      assert.equal(edge, 0, `${when}: nothing is cut off at the sides`);
    };
    await whole("opened");
    await page.setViewportSize({ width: 1000, height: 860 });
    await page.waitForTimeout(700);
    await page.getByRole("button", { name: "Reset 3D camera" }).or(page.getByTitle("Reset 3D camera")).first().click();
    await whole("reset");
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  } finally {
    await app.close();
  }
});
