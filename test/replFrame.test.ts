// The REPL at the window's foot (owner, 29 December 2026): open, its card is screen as a whole, REPL and the hide key on
// it, down to the bay's edge and to its own sides, with straight corners there; folded, the line keeps those corners.
// Only the frame has a curve at the bottom, one each side, as wide as its strip beside the card, the same open and folded.
// Light and dark. Needs the built page (npm run build) and a Chrome or Chromium.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page } from "playwright-core";
import { skip, startApp } from "./browser.ts";
import { layoutStill } from "./figurePage.ts";
import { tempDir } from "./helpers.ts";

/** WCAG's contrast of two `rgb()` colours. */
function contrast(a: string, b: string) {
  const lum = (c: string) => {
    const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
      const s = Number(v) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

const frame = (page: Page) =>
  page.evaluate(() => {
    const at = (s: string) => document.querySelector<HTMLElement>(s)!;
    const css = (e: Element) => getComputedStyle(e);
    const bay = at(".mid.bay"),
      card = at(".mid.bay > .cons");
    const b = bay.getBoundingClientRect(),
      c = card.getBoundingClientRect();
    const corners = (e: Element) => [css(e).borderBottomLeftRadius, css(e).borderBottomRightRadius];
    return {
      box: { x: c.x, y: c.y, width: c.width, height: c.height },
      card: corners(card),
      frame: corners(bay),
      strips: [c.left - b.left, b.right - c.right],
      /** From the card's foot to the bay's: the frame's own line. */
      under: b.bottom - c.bottom,
      back: css(card).backgroundColor,
      word: css(at(".cons .cons-name")).color,
      key: css(at(".cons .hide-key")).color,
    };
  });

/** The colours drawn at these points of the page. */
async function drawn(page: Page, points: [number, number][]) {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ([data, at]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const g = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      g.drawImage(image, 0, 0);
      return at.map(([x, y]) => `rgb(${[...g.getImageData(x, y, 1, 1).data].slice(0, 3).join(", ")})`);
    },
    [png, points] as const,
  );
}

for (const scheme of ["light", "dark"] as const)
  test(`the REPL goes straight down as screen, and only the frame curves beside it (${scheme})`, {
    skip,
    timeout: 120_000,
  }, async () => {
    const tmp = tempDir("julix-repl-frame-");
    const ws = path.join(tmp, "ws");
    fs.mkdirSync(ws);
    fs.writeFileSync(path.join(ws, "a.jl"), "x = 1\n");
    const app = await startApp(ws, { tmp, bin: path.join(tmp, "no-paperboat") });
    try {
      const page = await app.page({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, go: false });
      await page.goto(`${app.url}?open=a.jl`);
      await page.locator(".cm-content").waitFor();
      await layoutStill(page, ".mid.bay > .cons");
      await page.mouse.move(0, 0);
      const open = await frame(page);
      const screen = await page.evaluate(() => getComputedStyle(document.querySelector(".cbody")!).color);
      assert.deepEqual(open.card, ["0px", "0px"], "the card's corners are straight");
      assert.deepEqual(open.strips, [15, 15], "the frame's strip beside it");
      assert.deepEqual(open.frame, ["15px", "15px"], "one curve each side, ending where the card's side comes down");
      assert.equal(open.under, 1, "down to the frame's own line");
      const { x, y, width, height } = open.box;
      const inside: [number, number][] = [
        [x + 2, y + height - 1], // the two ends of its foot
        [x + width - 3, y + height - 1],
        [x + 2, y + height / 2], // its sides
        [x + width - 3, y + height / 2],
        [x + width / 2, y + 3], // its head
        [x + 100, y + height - 4], // between REPL and the dock
        [x + width - 100, y + height - 4], // between the dock and the hide key
      ];
      const seen = await drawn(page, inside);
      assert.deepEqual(
        seen,
        inside.map(() => open.back),
        `screen all over: ${seen.join("; ")}`,
      );
      assert.ok(contrast(open.back, screen) >= 4.5, `the screen is a screen: ${open.back} under ${screen}`);
      assert.ok(contrast(open.word, open.back) >= 4.5, `REPL: ${open.word} on ${open.back}`);
      assert.ok(contrast(open.key, open.back) >= 3, `the hide key: ${open.key} on ${open.back}`);

      await page.keyboard.press("Control+j");
      await page.locator(".cons.hidden").waitFor();
      await layoutStill(page, ".mid.bay > .cons");
      const shut = await frame(page);
      assert.notEqual(shut.back, open.back, "folded, the line is the frame's colour, as it was");
      assert.deepEqual(
        [shut.card, shut.frame, shut.strips, shut.under],
        [open.card, open.frame, open.strips, open.under],
      );
    } finally {
      await app.close();
    }
  });
