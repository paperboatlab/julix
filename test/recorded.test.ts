// A flow run's recorded series in the Workspace panel: listed under the run as the session names them (MATLAB's
// out.name), opened to their graph and samples, and only read. The Julia that lists them runs in series.test.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { SeriesValues, Variable } from "../shared/types.ts";
import { skip, startApp } from "./browser.ts";
import { row, variablesSay, workspace } from "./boardPage.ts";
import { hearServer } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

test("a run's recorded series are listed under it and open read only", { skip, timeout: 90000 }, async () => {
  const tmp = tempDir("recorded-"),
    ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\n");
  const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
  try {
    const page = await app.page({ viewport: { width: 1400, height: 860 }, go: false });
    await hearServer(page);
    const t = Array.from({ length: 101 }, (_, i) => i / 20);
    const speed: SeriesValues = {
      kind: "series",
      t,
      channels: [{ label: "w_meas", unit: "rad/s", values: t.map((x) => 150 * (1 - Math.exp(-x))) }],
      meta: {
        name: "w_meas",
        unit: "rad/s",
        labels: null,
        shape: [],
        description: null,
        start: null,
        dt: null,
        dtype: "f64",
        interpolation: "linear",
        events: [],
      },
    };
    const asked: string[] = [];
    await page.route("**/api/values?*", (r) => {
      asked.push(new URL(r.request().url()).search);
      return r.fulfill({ json: speed });
    });
    await page.goto(app.url);
    await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
    await page.locator(".cm-content").waitFor();
    await variablesSay(page, [
      {
        name: "out",
        type: "JulixBase.FlowRun",
        summary: "FlowRun(flows/step.psf: 202 samples in 2 series)",
        recorded: [
          { name: "u_cmd", size: [101], unit: "V", span: "0.0–5.0 s" },
          { name: "w_meas", size: [101], unit: "rad/s", span: "0.0–5.0 s" },
        ],
      } as Variable,
    ]);
    const panel = workspace(page);
    assert.match(await row(page, "out").innerText(), /(^|\n)FlowRun · 2 series/);
    assert.match(await row(page, "u_cmd").innerText(), /Series · 101 · V\s+0\.0–5\.0 s/);
    await row(page, "w_meas").click();
    await panel.locator(".series-graph canvas").first().waitFor();
    assert.deepEqual(asked, ["?name=out&recorded=w_meas"]);
    assert.equal(await panel.getByLabel("Name", { exact: true }).count(), 0, "a recorded series is not renamed");
    await panel.getByText("rad/s · Linear", { exact: true }).waitFor();
    const shot = async (name: string) => {
      for (const theme of ["light", "dark"]) {
        await page.evaluate((next) => {
          document.documentElement.dataset.theme = next;
        }, theme);
        await page.waitForTimeout(300);
        if (process.env.JULIX_SHOTS)
          await page.screenshot({ path: path.join(process.env.JULIX_SHOTS, `${name}-${theme}.png`) });
      }
    };
    await shot("julix-recorded-graph");
    await panel.getByRole("tab", { name: "Samples" }).click();
    await panel.locator(".values-table tbody tr").first().waitFor();
    assert.equal(await panel.locator(".values-table input").count(), 0, "its samples are not edited");
    assert.equal(await panel.getByRole("button", { name: "Open…" }).count(), 0);
    await shot("julix-recorded-samples");
  } finally {
    await app.close();
  }
});
