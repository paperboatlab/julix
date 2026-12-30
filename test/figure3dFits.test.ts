// A 3D figure in the Figure pane. A long one, in a pane higher than wide: once the pane has slid open the whole of its
// box stands in the frame, and again after Reset in a pane of another width. Its small cube names the axes as the figure
// has them. Needs the built page (npm run build) and a Chrome, as figurePane.test.ts; no Julia (the figure is
// JulixPlot's surface).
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

/** A page showing JulixPlot's surface in the Figure pane, its box `half` as wide as given. */
async function surface(half?: [number, number, number]) {
  const tmp = tempDir("julix-fig3d-");
  const ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\n");
  seedFigures(ws, "r1", 1);
  const figures = path.join(ws, ".julix/figures/r1");
  const figure = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures/scenes/surface.json"), "utf8"));
  if (half) figure.scene.layout.items[0].block.half = half;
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
    await page.locator(".fig-ax3-stage canvas").first().waitFor();
    return { app, page };
  } catch (e) {
    await app.close();
    throw e;
  }
}

test("a long 3D figure stands whole in the narrow pane", { skip, timeout: 120_000 }, async () => {
  const { app, page } = await surface([1, 0.2, 0.05]);
  try {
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

/** Where the highest pixel of each axis's colour stands under the view cube, from the cube's top. */
const highest = (page: Page) =>
  page.locator(".fig-ax3-stage").evaluate((stage) => {
    const c = stage.querySelector<HTMLCanvasElement>(".scene > canvas")!;
    const cube = stage.querySelector(".view-cube")!.getBoundingClientRect();
    const at = c.getBoundingClientRect();
    const k = c.width / at.width;
    const [w, h] = [Math.round(cube.width * k), Math.round(cube.height * k)];
    const g = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d")!;
    g.drawImage(c, (cube.left - at.left) * k, (cube.top - at.top) * k, w, h, 0, 0, w, h);
    const { data } = g.getImageData(0, 0, w, h);
    const top: { x?: number; y?: number; z?: number } = {};
    for (let y = h - 1; y >= 0; y--)
      for (let x = 0; x < w; x++) {
        const [r, gr, b, a] = data.subarray(4 * (y * w + x));
        const [most, least] = [Math.max(r!, gr!, b!), Math.min(r!, gr!, b!)];
        if (a! < 200 || most - least < 80) continue; // grey, or not drawn
        // red is x, green is y, blue is z (the kit's AXIS_COLORS)
        top[most === r ? "x" : most === gr ? "y" : "z"] = y;
      }
    return top;
  });

test("the small cube of a 3D figure names the axes as the figure has them", { skip, timeout: 120_000 }, async () => {
  const { app, page } = await surface();
  try {
    await page.waitForTimeout(900);
    await page.locator(".view-cube").hover(); // small and faint till the pointer is on it
    await page.waitForTimeout(600);
    const top = await highest(page);
    // z points up: its arrow and letter reach higher than y's, which lies flat
    assert.ok(top.x !== undefined && top.y !== undefined && top.z !== undefined, JSON.stringify(top));
    assert.ok(top.z + 8 < top.y && top.z < top.x, JSON.stringify(top));
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  } finally {
    await app.close();
  }
});

test("a narrow 3D figure's foot shows the angles whole", { skip, timeout: 120_000 }, async () => {
  const { app, page } = await surface();
  try {
    // as narrow as the foot gets with several axes side by side: no room for the angles beside the tools
    await page.locator(".fig-ax3-foot").evaluate((f: HTMLElement) => {
      f.style.width = "180px";
    });
    await page.locator(".view-cube").waitFor();
    const at = await page.locator(".fig-ax3-foot").evaluate((foot) => {
      const readout = foot.querySelector<HTMLElement>(".pb-plot2d-readout")!;
      const tools = foot.querySelector(".fig-ax3-tools")!.getBoundingClientRect();
      const angles = foot.querySelector(".fig-ax3-angles")!;
      const at = angles.getBoundingClientRect();
      // the readout is set to its end, so what doesn't fit is cut off at its start
      return {
        text: angles.textContent,
        cut: Math.round(readout.getBoundingClientRect().left - at.left),
        under: at.top >= tools.bottom,
      };
    });
    assert.ok(at.text, `the angles are written: ${JSON.stringify(at)}`);
    assert.ok(at.cut <= 0 && at.under, `whole, under the tools: ${JSON.stringify(at)}`);
    if (process.env.SHOT) await page.locator(".fig-ax3-foot").screenshot({ path: process.env.SHOT });
  } finally {
    await app.close();
  }
});
