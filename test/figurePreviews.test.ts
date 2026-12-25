// Every JulixPlot figure in the Figures tab has its preview, one the Figure pane never showed too (a run's earlier
// figures: the pane shows its last). Needs the built page (npm run build) and a Chrome, as figurePane.test.ts; no Julia.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { FIGURE } from "../shared/types.ts";
import { skip, startApp } from "./browser.ts";
import { figuresTab, hearServer, seedFigures, serverSays } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

const scene = (name: string) => fs.readFileSync(path.join(import.meta.dirname, "fixtures/scenes", `${name}.json`));

test("a run's figures all get a preview, not only the one the pane shows", { skip, timeout: 120_000 }, async () => {
  const tmp = tempDir("julix-figpreviews-");
  const ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\n");
  seedFigures(ws, "r1", 3);
  const figures = path.join(ws, ".julix/figures/r1");
  for (const [n, name] of ["lines", "bars", "lines"].entries()) {
    fs.rmSync(path.join(figures, `${n + 1}.svg`));
    fs.writeFileSync(path.join(figures, `${n + 1}.json`), scene(name));
  }
  const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
  try {
    const page = await app.page({ viewport: { width: 1440, height: 860 }, go: false });
    await hearServer(page);
    await page.goto(app.url);
    await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
    await page.locator(".cm-content").waitFor();
    // the run ends: the pane shows its last figure, and only that one
    const outputs = [1, 2, 3].map((n) => ({ type: "figure", n, mime: FIGURE }));
    await serverSays(page, {
      type: "run",
      run: { id: "r1", kind: "file", source: "a.jl", line: 1, code: "plot()", state: "done", outputs },
    });
    await figuresTab(page).click();
    const previews = page.locator(".pb-picture-card-face img");
    await assert.doesNotReject(previews.nth(2).waitFor({ timeout: 45_000 }), "three cards, three previews");
    assert.equal(await previews.count(), 3);
    for (const n of [1, 2, 3]) assert.ok(fs.statSync(path.join(figures, `${n}.thumb.png`)).size > 1000, `figure ${n}`);
    // nothing is left drawing out of sight
    await page.locator(".figoffscreen").waitFor({ state: "detached", timeout: 10_000 });
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  } finally {
    await app.close();
  }
});
