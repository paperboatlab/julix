// End to end in a browser: one run dock, whichever view shows (julix#277, after julix#273). The Board's key (Alt B) swaps
// the script's view for the Board's, and each view drew a run dock of its own: after a switch the dock on show was a
// finished run's notch (a check mark and "0.1 s") that would not open, with no Run, Interrupt or Restart. Switching
// Board and editor several times, during a run and after one, leaves the full dock each time: it opens on hover, on
// Ctrl . and on a click of its key, with the keys the state has (Interrupt while a run goes, Run when it is over), and the
// run's time goes on counting in it. No Julia: the run routes are answered here and the runs are the news the server
// sends. Needs the built page (npm run build) and a Chrome or Chromium: set CHROME, or have one where Linux keeps it.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Locator, Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { boardKey, figure, GLIDE, onBoard, seedBoard } from "./boardPage.ts";
import { hearServer, seedFigures, serverSays } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

const run = (state: string, ms?: number) => ({
  id: "r9",
  kind: "file",
  source: "a.jl",
  line: 1,
  code: "x = 1",
  state,
  started: new Date(Date.now() - (ms ?? 0)).toISOString(),
  ms,
  outputs: [],
});

/** The one dock, in the view on show, with its key at the bay's bottom edge (not left where the cross-fade found the bay). */
async function theDock(page: Page): Promise<Locator> {
  const docks = page.locator(".notch");
  assert.equal(await docks.count(), 1, "one dock, not one in each view");
  const dock = docks.first();
  const where = await dock.evaluate((el) => {
    const bay = el.closest(".bay"),
      peek = el.querySelector(".notch-peek")!.getBoundingClientRect(),
      b = bay!.getBoundingClientRect();
    return {
      board: !!el.closest(".board-layer-board"),
      inert: !!el.closest("[inert]"),
      off: Math.abs(peek.bottom - b.bottom),
    };
  });
  assert.equal(where.inert, false, "the dock is not under the view that is inert");
  assert.equal(where.board, await onBoard(page), "the dock is in the view on show");
  assert.ok(where.off <= 2, `the dock sits on its bay's edge (${where.off} px off)`);
  return dock;
}

/** The dock on show, opened as a person would (the pointer over its key), then left. Its keys' names. */
async function keysOf(page: Page, how: "hover" | "key" | "ctrl"): Promise<string[]> {
  const dock = await theDock(page);
  const peek = dock.locator(".notch-peek");
  // closed first: the pointer off it and the idle timer out
  await page.mouse.move(5, 5);
  await dock.and(page.locator(":not([data-open])")).waitFor({ timeout: 4000 });
  if (how === "hover") await peek.hover();
  else if (how === "key") await peek.click();
  else await page.keyboard.press("Control+.");
  await dock.and(page.locator("[data-open]")).waitFor({ timeout: 2000 });
  await page.waitForTimeout(400); // the rise, then the widening
  const names = await dock
    .locator(".notch-content button:not(.notch-chip)")
    .evaluateAll((bs) =>
      bs.map((b) => (b.getAttribute("aria-label") ?? b.getAttribute("title") ?? b.textContent ?? "").trim()),
    );
  return names;
}

const has = (names: string[], re: RegExp, why: string) =>
  assert.ok(
    names.some((n) => re.test(n)),
    `${why}: ${JSON.stringify(names)}`,
  );

// with no Board kept (the Board's view is drawn only while it shows) and with one (both views stay drawn)
for (const kept of [false, true])
  test(`julix#277: one run dock, with its keys, however often the Board and the editor are switched (${kept ? "a Board kept" : "no Board kept"})`, {
    skip,
    timeout: 240_000,
  }, async () => {
    const tmp = tempDir("julix-dockswitch-");
    const ws = path.join(tmp, "ws");
    fs.mkdirSync(ws);
    fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\ny = 2\n");
    seedFigures(ws, "r1", 1, "a.jl");
    if (kept) seedBoard(ws, "b", { name: "B", columns: 6, cards: [figure("f1", "a.jl", 1, { size: "L" })] });
    const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
    try {
      const page = await app.page({ viewport: { width: 1400, height: 860 }, go: false });
      await hearServer(page);
      const sent: string[] = [];
      await page.route("**/api/run", (r) => {
        sent.push("run");
        return r.fulfill({ json: run("running") });
      });
      await page.route("**/api/interrupt", (r) => {
        sent.push("interrupt");
        return r.fulfill({ json: {} });
      });
      await page.goto(app.url);
      await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
      await page.locator(".cm-content").waitFor();
      await page.locator(".notch-peek").first().waitFor();

      const toBoard = async (on: boolean) => {
        await boardKey(page).click();
        await page.waitForTimeout(GLIDE);
        assert.equal(await onBoard(page), on);
      };

      // a run that finished: the full dock in both views, however often it is switched
      await serverSays(page, { type: "run", run: run("done", 100) });
      await page.waitForTimeout(100);
      for (let i = 0; i < 4; i++) {
        const how = (["hover", "key", "ctrl"] as const)[i % 3];
        const names = await keysOf(page, how);
        has(names, /^Run a\.jl/, `after a run, ${how}, view ${i}`);
        has(names, /Restart/, `after a run, ${how}, view ${i}`);
        assert.match(await (await theDock(page)).locator(".notch-peek").innerText(), /0\.1/);
        await toBoard(i % 2 === 0);
      }

      // a run that goes: the dock holds Interrupt in both views, and its clock goes on
      await serverSays(page, { type: "run", run: run("running", 2000) });
      for (let i = 0; i < 4; i++) {
        const names = await keysOf(page, (["ctrl", "hover", "key"] as const)[i % 3]);
        has(names, /^Interrupt/, `during a run, view ${i}`);
        has(names, /Restart/, `during a run, view ${i}`);
        assert.equal((await onBoard(page)) ? "board" : "work", i % 2 === 0 ? "work" : "board");
        await toBoard(i % 2 === 0);
      }
      // Interrupt works from the view on show
      await (await theDock(page)).locator(".notch-peek").hover();
      await (await theDock(page)).getByRole("button", { name: /^Interrupt/ }).click();
      assert.deepEqual(sent, ["interrupt"]);

      // and the run ends while the other view shows: the dock on show has the run's end, with Run again
      await serverSays(page, { type: "run", run: run("done", 3000) });
      await toBoard(!(await onBoard(page)));
      has(await keysOf(page, "hover"), /^Run a\.jl/, "the run ended in the other view");
      assert.match(await (await theDock(page)).locator(".notch-peek").innerText(), /3\.0/);
    } finally {
      await app.close();
    }
  });
