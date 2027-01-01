// End to end in a browser: Workspace > Variables cards keep clear vertical separation with no overlapping borders or
// click targets in collapsed, expanded, and recorded-series states. Needs the built page (npm run build) and a Chrome or
// Chromium (CHROME); skipped without either.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { hearServer, serverSays } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

const gapBetween = (page: Page, first: string, second: string) =>
  page.evaluate(
    ([a, b]) => {
      const head = (name: string) =>
        [...document.querySelectorAll(".var-row-head")].find(
          (el) => el.querySelector(".var-row-name b")?.textContent === name,
        ) as HTMLElement | undefined;
      const h1 = head(a);
      const h2 = head(b);
      if (!h1 || !h2) throw new Error(`missing row heads for ${a} or ${b}`);
      const r1 = h1.closest(".var-row") as HTMLElement;
      const r2 = h2.closest(".var-row") as HTMLElement;
      const b1 = r1.getBoundingClientRect();
      const b2 = r2.getBoundingClientRect();
      const hb1 = h1.getBoundingClientRect();
      const hb2 = h2.getBoundingClientRect();
      const cx = b1.x + b1.width / 2;
      const owner = (y: number) =>
        document.elementFromPoint(cx, y)?.closest(".var-row")?.querySelector(".var-row-name b")?.textContent ?? null;
      const hitsInGap: (string | null)[] = [];
      for (let y = Math.ceil(b1.bottom); y < Math.floor(b2.top); y++) hitsInGap.push(owner(y));
      const open = document.querySelector(".var-row.open");
      return {
        rowGap: Number((b2.top - b1.bottom).toFixed(2)),
        headGap: Number((hb2.top - hb1.bottom).toFixed(2)),
        openShadow: open ? getComputedStyle(open).boxShadow : "none",
        hitsInGap,
        hitInsideFirst: owner(b1.bottom - 1),
        hitInsideSecond: owner(b2.top + 1),
        cx,
        r1Bottom: b1.bottom,
        r2Top: b2.top,
      };
    },
    [first, second] as const,
  );

const openNames = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".var-row.open .var-row-name b")].map((el) => el.textContent ?? ""),
  );

test("adjacent Variables cards keep a positive gap with no overlapping hit areas", {
  skip,
  timeout: 120_000,
}, async () => {
  const tmp = tempDir("julix-var-cards-");
  const ws = path.join(tmp, "ws");
  fs.mkdirSync(ws);
  fs.writeFileSync(path.join(ws, "a.jl"), "a = 3\n");
  const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
  try {
    const page = await app.page({ viewport: { width: 1280, height: 800 }, colorScheme: "dark" });
    await hearServer(page);
    await page.goto(app.url);
    await page.locator('.panel[aria-label="Workspace"]').waitFor();
    await serverSays(page, {
      type: "variables",
      variables: [
        { name: "a", type: "Int64", summary: "3" },
        { name: "b", type: "Matrix{Int64}", summary: "[1 2 3; 4 5 6; 7 8 9]", size: 9 },
        { name: "c", type: "String", summary: '"hi"' },
        {
          name: "out",
          type: "JulixBase.SystemRun",
          summary: "2 series",
          recorded: [
            { name: "x", size: [10], unit: "m", span: "0..1" },
            { name: "y", size: [10], unit: "s", span: "0..1" },
          ],
        },
      ],
    });
    await page.locator(".var-row").nth(4).waitFor();

    // Collapsed above collapsed
    const collapsed = await gapBetween(page, "a", "b");
    assert.ok(collapsed.rowGap >= 4, `collapsed row gap should be >= 4px, got ${collapsed.rowGap}`);
    assert.ok(collapsed.headGap >= 4, `collapsed head gap should be >= 4px, got ${collapsed.headGap}`);
    assert.ok(collapsed.hitsInGap.length >= 3, `expected testable gap pixels, got ${collapsed.hitsInGap.length}`);
    assert.ok(
      collapsed.hitsInGap.every((h) => h === null),
      `gap pixels must not hit either card: ${JSON.stringify(collapsed.hitsInGap)}`,
    );
    assert.equal(collapsed.hitInsideFirst, "a");
    assert.equal(collapsed.hitInsideSecond, "b");

    // Recorded series inside .var-recorded match the same gap
    const recorded = await gapBetween(page, "x", "y");
    assert.ok(recorded.rowGap >= 4, `recorded row gap should be >= 4px, got ${recorded.rowGap}`);
    assert.ok(recorded.headGap >= 4, `recorded head gap should be >= 4px, got ${recorded.headGap}`);
    assert.ok(
      recorded.hitsInGap.every((h) => h === null),
      `recorded gap pixels must not hit either card: ${JSON.stringify(recorded.hitsInGap)}`,
    );

    // Expanded a above collapsed b: inset border, clear gap, edge clicks hit the right card
    await page.locator(".var-row-head", { has: page.locator(".var-row-name b", { hasText: /^a$/ }) }).click();
    await page.locator(".var-row.open").waitFor();
    const expandedAbove = await gapBetween(page, "a", "b");
    assert.ok(expandedAbove.rowGap >= 4, `expanded-above row gap should be >= 4px, got ${expandedAbove.rowGap}`);
    assert.ok(
      expandedAbove.openShadow.includes("inset"),
      `open row shadow must be inset, got ${expandedAbove.openShadow}`,
    );
    assert.ok(
      expandedAbove.hitsInGap.every((h) => h === null),
      `expanded gap pixels must not hit either card: ${JSON.stringify(expandedAbove.hitsInGap)}`,
    );
    assert.equal(expandedAbove.hitInsideFirst, "a");
    assert.equal(expandedAbove.hitInsideSecond, "b");

    await page.mouse.click(expandedAbove.cx, (expandedAbove.r1Bottom + expandedAbove.r2Top) / 2);
    await page.waitForTimeout(100);
    assert.deepEqual(await openNames(page), ["a"], "clicking the gap must not switch to neighbor b");

    await page.mouse.click(expandedAbove.cx, expandedAbove.r1Bottom - 1);
    await page.waitForTimeout(100);
    assert.deepEqual(await openNames(page), ["a"], "clicking just inside a's bottom edge keeps a open");

    await page.mouse.click(expandedAbove.cx, expandedAbove.r2Top + 1);
    await page.waitForTimeout(100);
    assert.deepEqual(await openNames(page), ["b"], "clicking just inside b's top edge opens b");

    // Collapsed a above expanded b above collapsed c
    for (const [first, second] of [
      ["a", "b"],
      ["b", "c"],
    ] as const) {
      const gap = await gapBetween(page, first, second);
      assert.ok(gap.rowGap >= 4, `${first}->${second} row gap should be >= 4px, got ${gap.rowGap}`);
      assert.ok(
        gap.hitsInGap.every((h) => h === null),
        `${first}->${second} gap pixels must hit neither card`,
      );
      assert.equal(gap.hitInsideFirst, first);
      assert.equal(gap.hitInsideSecond, second);
    }
  } finally {
    await app.close();
  }
});
