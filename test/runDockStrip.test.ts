// End to end in a browser: the run dock in the Console's strip. The editor has no Run key and the Console no top bar:
// its screen starts at the top of the panel, and in the strip at its foot REPL stands at the left, the dock in the middle and the expand
// key at the right, the same strip when the panel is collapsed (Ctrl J). The dock's Run key says "Run", its tooltip the
// script and the key, or why it is off; the kernel is a dot and one word, the rest in a tooltip that opens from the
// keyboard too, as REPL's run count does. Neither end of the strip meets the dock at 900, 960 and 1440 px, idle,
// running, paused in the debugger or failed. No Julia: the run route is answered here and the session and its runs are
// the news the server sends. Needs the built page (npm run build) and a Chrome or Chromium.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { hearServer, layoutStill, serverSays } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

const run = (state: string, ms?: number, more: object = {}) => ({
  id: "r1",
  kind: "file",
  source: "a.jl",
  line: 1,
  code: "x = 1",
  state,
  started: new Date(Date.now() - (ms ?? 0)).toISOString(),
  ms,
  outputs: [],
  runtime: { name: "julia", version: "1.11.9", backend: "julia" },
  ...more,
});
const failed = () =>
  run("failed", 1200, {
    outputs: [
      {
        type: "error",
        error: {
          type: "UndefVarError",
          message: "UndefVarError: `flow_rate_of_the_rig` not defined",
          traceback: "top-level scope at a.jl:2",
        },
      },
    ],
  });
const PAUSED = {
  run: "r1",
  source: "a.jl",
  reason: "breakpoint",
  line: 2,
  frames: [{ id: 1, name: "settle_the_pendulum", line: 2 }],
  locals: [],
};

async function folder() {
  const tmp = tempDir("julix-strip-");
  const ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\ny = 2\n");
  fs.writeFileSync(path.join(ws, "notes.md"), "# Notes\n");
  fs.writeFileSync(path.join(ws, "bad.jl"), Buffer.from([0xff, 0xfe, 0x00, 0x9f]));
  return { tmp, ws };
}

/** Julix on a fresh folder, a.jl open, the server's events heard; `sent`: the run requests the page made. */
async function julix(width: number, height = 900, widths?: number) {
  const { tmp, ws } = await folder();
  const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
  const page = await app.page({ viewport: { width, height }, go: false });
  await hearServer(page);
  if (widths)
    await page.addInitScript((w) => {
      localStorage.setItem("paperboat.width:julix.files", String(w));
      localStorage.setItem("paperboat.width:julix.workspace", String(w));
    }, widths);
  const sent: string[] = [];
  await page.route("**/api/run", (r) => {
    sent.push(r.request().postDataJSON().kind);
    return r.fulfill({ json: run("running") });
  });
  await page.goto(app.url);
  await page.getByRole("treeitem", { name: /a\.jl/ }).first().click();
  await page.locator(".cm-content").waitFor();
  await page.locator(".cons .notch-peek").waitFor();
  return { app, page, sent };
}

const dock = (page: Page) => page.locator(".cons .notch");
const kernel = (page: Page) => page.locator(".cons .rn-rt");
const runKey = (page: Page) => dock(page).locator(".notch-content .key").first();
const lines = async (page: Page) => (await kernel(page).getAttribute("data-tip"))!.split("\n");
const says = async (page: Page, event: unknown) => {
  await serverSays(page, event);
  await page.waitForTimeout(120);
};
async function openDock(page: Page) {
  if (!(await dock(page).getAttribute("data-open"))) await page.keyboard.press("Control+.");
  await page.locator(".cons .notch[data-open]").waitFor({ timeout: 3000 });
  await layoutStill(page, ".cons .notch-content");
}

test("no Run key in the editor; the dock says Run, its tooltip the script and F5 or why it is off", {
  skip,
  timeout: 120_000,
}, async () => {
  const { app, page, sent } = await julix(1440);
  try {
    assert.equal(await page.locator(".ed").getByRole("button", { name: /Run/ }).count(), 0, "no Run key in the editor");
    assert.equal(
      await page
        .locator(".win > .bar")
        .getByRole("button", { name: /^Run\b/ })
        .count(),
      0,
      "nor in the bar",
    );
    await openDock(page);
    assert.equal((await runKey(page).innerText()).trim(), "Run");
    assert.equal(await runKey(page).getAttribute("title"), "Run a.jl (F5)");
    assert.equal(await runKey(page).isEnabled(), true);
    const cell = dock(page).getByRole("button", { name: /Run cell/ });
    assert.match((await cell.getAttribute("title"))!, /Run the cell at the cursor \(.*Enter\)/);

    // a file that is no script in front: both run keys are off and say why; F5 sends nothing
    for (const [name, why] of [
      ["notes.md", "notes.md isn't a Julia script: open a .jl script to run it"],
      ["bad.jl", "bad.jl isn't UTF-8 text: it can't run"],
    ]) {
      await page.getByRole("treeitem", { name }).click();
      await page.locator(`.cons .notch-content .key[title="${why}"]`).first().waitFor();
      assert.equal(await runKey(page).isDisabled(), true, name);
      assert.equal(await cell.getAttribute("title"), why);
      await page.keyboard.press("F5");
    }
    await page.waitForTimeout(200);
    assert.deepEqual(sent, []);

    await page.getByRole("treeitem", { name: "a.jl" }).click();
    await page.locator(".ed .cm-content").waitFor(); // nothing runs before the script shows
    await page.keyboard.press("F5");
    await page.waitForTimeout(200);
    assert.deepEqual(sent, ["file"], "F5 still runs a script");
  } finally {
    await app.close();
  }
});

test("the kernel is a dot and one word; the version, the last run and the rest are in its tooltip", {
  skip,
  timeout: 120_000,
}, async () => {
  const { app, page } = await julix(1440);
  try {
    const word = async () => (await kernel(page).innerText()).trim();
    await openDock(page);
    assert.equal(await word(), "Stopped");
    assert.deepEqual(await lines(page), ["Julia", "Julia starts with the first run", "Manage runtimes…"]);

    await says(page, { type: "session", state: "starting", detail: "Precompiling JulixPlot" });
    assert.equal(await word(), "Starting");
    assert.deepEqual(await lines(page), ["Julia", "Precompiling JulixPlot", "Manage runtimes…"]);

    await says(page, { type: "session", state: "stopped", error: "no Julia runtime is installed" });
    assert.equal(await word(), "Stopped");
    assert.deepEqual(await lines(page), [
      "Julia",
      "Julia didn't start: no Julia runtime is installed",
      "Manage runtimes…",
    ]);

    await says(page, { type: "session", state: "running" });
    assert.equal(await word(), "Idle");

    await says(page, { type: "run", run: run("running", 1000) });
    await openDock(page);
    assert.equal(await word(), "Running");
    assert.deepEqual(await lines(page), ["julia 1.11.9", "Running a.jl", "Manage runtimes…"]);
    assert.doesNotMatch(await dock(page).locator(".notch-content").innerText(), /a\.jl|1\.11/);

    await says(page, { type: "run", run: run("done", 3800) });
    assert.equal(await word(), "Idle");
    assert.deepEqual(await lines(page), ["julia 1.11.9", "Last run 3.8 s", "Manage runtimes…"]);
    assert.doesNotMatch(await dock(page).locator(".notch-content").innerText(), /last run|3\.8|1\.11/i);
    assert.equal(await kernel(page).getAttribute("aria-label"), "Julia: Idle");
    assert.match((await kernel(page).getAttribute("aria-description"))!, /julia 1\.11\.9.*Last run 3\.8 s/);

    // a failed run keeps its error in the dock, a key to its line
    await says(page, { type: "run", run: failed() });
    assert.match(await dock(page).locator(".rn-err").innerText(), /^line 2: UndefVarError/);
    assert.deepEqual(await lines(page), ["julia 1.11.9", "Last run 1.2 s", "Manage runtimes…"]);
  } finally {
    await app.close();
  }
});

/** What has the focus: REPL, a part of the dock, or a key's name. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement as HTMLElement;
    if (a.matches(".cons-name")) return "REPL";
    if (a.matches(".cin input")) return "input";
    if (a.closest(".notch")) return a.matches(".rn-rt") ? "kernel" : "dock";
    return a.getAttribute("aria-label") ?? a.tagName;
  });
const tip = (page: Page) => page.evaluate(() => document.querySelector(".bar-tip")?.textContent ?? null);
/** Tab from REPL into the dock and Shift+Tab back: onto REPL by the keyboard. Tab opens the dock, which takes the focus
 * on into itself a frame later: a Shift+Tab before that is undone. */
async function tabOffAndBack(page: Page) {
  await page.locator(".cons .cons-name").focus();
  await page.keyboard.press("Tab");
  await page.locator(".cons .notch-content :focus").waitFor();
  await page.keyboard.press("Shift+Tab");
  await page.waitForTimeout(200);
}

test("Tab goes REPL, the dock, the expand key; their tooltips open from the keyboard", {
  skip,
  timeout: 120_000,
}, async () => {
  const { app, page } = await julix(1440);
  try {
    const name = page.locator(".cons .cons-name");
    assert.equal((await name.innerText()).trim(), "REPL");
    await says(page, { type: "run", run: run("done", 3800) });
    await says(page, { type: "session", state: "running" });
    await page.locator(".cm-content").click();
    // onto REPL with the keyboard: the dock's Ctrl . and Esc put the focus back where it was, so focus it, then Tab
    await tabOffAndBack(page);
    const seen: string[] = [await focused(page)];
    let kernelTip: string | null = null;
    for (let i = 0; i < 12 && seen.at(-1) !== "Hide REPL"; i++) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(200);
      const now = await focused(page);
      if (now === "kernel") kernelTip = await tip(page);
      if (seen.at(-1) !== now) seen.push(now);
    }
    assert.equal(seen[0], "REPL", JSON.stringify(seen));
    assert.equal(seen.at(-1), "Hide REPL", JSON.stringify(seen));
    assert.ok(
      seen.slice(1, -1).every((s) => s === "dock" || s === "kernel"),
      JSON.stringify(seen),
    );
    assert.equal(kernelTip, "julia 1.11.9\nLast run 3.8 s\nManage runtimes…");

    await tabOffAndBack(page);
    assert.equal(await tip(page), "1 run");
    await page.keyboard.press("Escape");
    assert.equal(await tip(page), null);

    // REPL, pressed, goes to the line to type in, showing the panel first
    await page.keyboard.press("Control+j");
    await page.locator(".cons.hidden").waitFor();
    await name.click();
    await page.locator(".cons:not(.hidden)").waitFor();
    await page.waitForFunction(() => document.activeElement?.matches(".cin input"));
  } finally {
    await app.close();
  }
});

type Box = { x: number; y: number; width: number; height: number };
const boxes = (page: Page) =>
  page.evaluate(() => {
    const at = (s: string) => {
      const r = document.querySelector(s)!.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    return {
      cons: at(".cons"),
      screen: at(".cons .cbody"),
      name: at(".cons .cons-name"),
      key: at(".cons .hide-key"),
      peek: at(".cons .notch-peek"),
      strip: at(".cons .pb-foot-strip"),
    };
  });

test("the screen starts at the top of the panel; collapsed (Ctrl J), the strip and the dock stay where they are", {
  skip,
  timeout: 120_000,
}, async () => {
  const { app, page } = await julix(1440);
  try {
    await layoutStill(page, ".cons .notch-peek");
    const open = await boxes(page);
    assert.equal(await page.locator(".cons .panel-head").count(), 0, "no top bar");
    assert.equal(open.screen.y - open.cons.y, 1, "the card's line, no margin and no head");
    assert.equal(open.strip.y, open.screen.y + open.screen.height, "the screen meets the strip");
    assert.equal(open.strip.y + open.strip.height, open.cons.y + open.cons.height, "the strip is the panel's foot");
    assert.ok(open.screen.height >= 191, `the screen: ${open.screen.height}`);

    await page.keyboard.press("Control+j");
    await page.locator(".cons.hidden").waitFor();
    await layoutStill(page, ".cons");
    const shut = await boxes(page);
    assert.equal(shut.cons.height, shut.strip.height);
    const same = (a: Box, b: Box, what: string) => assert.deepEqual(a, b, what);
    same(shut.strip, open.strip, "the strip");
    same(shut.name, open.name, "REPL");
    same(shut.key, open.key, "the expand key");
    same(shut.peek, open.peek, "the dock");
    assert.equal(await page.locator(".cons .hide-key").getAttribute("aria-label"), "Show REPL");

    await page.keyboard.press("Control+j");
    // the panel grows back over a few frames
    await page.waitForFunction(
      (h) => document.querySelector(".cons .cbody")!.getBoundingClientRect().height === h,
      open.screen.height,
    );
    same((await boxes(page)).screen, open.screen, "back as it was");
  } finally {
    await app.close();
  }
});

/** The dock as drawn (its outline) meets neither end of the strip, and each end's key is what a click there hits. */
async function clear(page: Page, why: string) {
  const bad = await page.evaluate(() => {
    const notch = document.querySelector(".cons .notch-fill")!.getBoundingClientRect();
    const out: string[] = [];
    if (notch.width < 20) out.push("no dock drawn");
    for (const s of [".cons .pb-foot-start", ".cons .pb-foot-end"]) {
      const r = document.querySelector(s)!.getBoundingClientRect();
      if (!(notch.right <= r.left || notch.left >= r.right || notch.bottom <= r.top || notch.top >= r.bottom))
        out.push(
          `${s}: ${Math.round(notch.left)}-${Math.round(notch.right)} over ${Math.round(r.left)}-${Math.round(r.right)}`,
        );
    }
    for (const s of [".cons .cons-name", ".cons .hide-key"]) {
      const k = document.querySelector(s)!,
        r = k.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!k.contains(hit)) out.push(`${s} covered by ${(hit?.closest("[class]") ?? hit)?.outerHTML.slice(0, 160)}`);
    }
    return out;
  });
  assert.deepEqual(bad, [], why);
}

// 900 and 960 px with both side panels open (at 900 they fit at their narrowest), and 1440
for (const [width, widths] of [
  [900, 200],
  [900, undefined],
  [960, undefined],
  [1440, undefined],
] as const)
  test(`REPL and the expand key never meet the dock, at ${width} px${widths ? " with both side panels open" : ""}`, {
    skip,
    timeout: 180_000,
  }, async () => {
    const { app, page } = await julix(width, 800, widths);
    try {
      if (widths || width >= 960)
        assert.equal(await page.locator(".panel.side.hidden:not(.figp)").count(), 0, "both side panels are open");
      const states: [string, unknown[]][] = [
        ["stopped", []],
        ["starting", [{ type: "session", state: "starting", detail: "Precompiling JulixPlot, this is done once" }]],
        [
          "idle",
          [
            { type: "session", state: "running" },
            { type: "run", run: run("done", 3800) },
          ],
        ],
        ["running", [{ type: "run", run: run("running", 83_000, { id: "r2" }) }]],
        ["failed", [{ type: "run", run: { ...failed(), id: "r2" } }]],
        [
          "paused",
          [
            { type: "run", run: run("running", 2000, { id: "r3", debug: true }) },
            { type: "debug", run: "r3", paused: { ...PAUSED, run: "r3" } },
          ],
        ],
      ];
      for (const [state, events] of states) {
        for (const e of events) await says(page, e);
        await openDock(page);
        await clear(page, `${state}, open`);
        await page.keyboard.press("Escape");
        await page.mouse.move(5, 5);
        await page.locator(".cons .notch:not([data-open])").waitFor({ timeout: 6000 });
        await layoutStill(page, ".cons .notch-fill");
        await clear(page, `${state}, at rest`);
      }
    } finally {
      await app.close();
    }
  });
