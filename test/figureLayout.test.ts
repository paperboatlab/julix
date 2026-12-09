// client/figure/layout.ts without a browser: where a figure's blocks go, on a real figure (test/fixtures/scenes/) and on
// grids made for the cases it has none of (a twin y axis, a colour bar asked for on the left, blocks laid over each other).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { colorbarCellStyle, cssTracks, gridCells } from "../client/figure/layout.ts";
import { type SceneGridBlock, unpackScene } from "../client/figure/scene.ts";

const fields = () => {
  const json = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures/scenes/fields.json"), "utf8"));
  return unpackScene(json.scene).layout;
};

/** A grid of `items`, each `[row, col, block]` in one cell; one fr row and column per cell. */
function grid(items: [number, number, Record<string, unknown>][]): SceneGridBlock {
  const rows = Math.max(...items.map((i) => i[0])),
    cols = Math.max(...items.map((i) => i[1]));
  return unpackScene({
    width: 400,
    height: 300,
    layout: {
      kind: "grid",
      nrows: rows,
      ncols: cols,
      rows: Array.from({ length: rows }, () => ({ kind: "fr", value: 1 })),
      cols: Array.from({ length: cols }, () => ({ kind: "fr", value: 1 })),
      rowgap: 18,
      colgap: 18,
      items: items.map(([row, col, block]) => ({ row, rowEnd: row + 1, col, colEnd: col + 1, block })),
    },
  }).layout;
}
const axis = (more: Record<string, unknown> = {}) => ({ kind: "axis", plots: [], ...more });
const colorbar = (more: Record<string, unknown> = {}) => ({
  kind: "colorbar",
  vertical: true,
  limits: [0, 1],
  colormap: "viridis",
  ...more,
});

test("a heatmap's colour bar sits beside its axis, pulled into the gap toward it", () => {
  const cells = gridCells(fields());
  assert.deepEqual(
    cells.map((c) => [c.key, c.kind === "one" ? c.block.kind : c.kind]),
    [
      ["1:2:1:2", "axis"],
      ["1:2:2:3", "colorbar"],
      ["2:3:1:2", "axis"],
    ],
  );
  const cb = cells[1];
  assert.ok(cb.kind === "one" && cb.block.kind === "colorbar");
  assert.equal(cb.colorbar?.side, "left", "its axis is to its left");
  assert.equal(cb.colorbar?.axis?.title, "fields");
  assert.deepEqual(colorbarCellStyle(cb.block, cb.colorbar), {
    justifyContent: "flex-start",
    paddingTop: "28px",
    paddingBottom: "48px",
    marginLeft: "-7px",
  });
});

test("a colour bar prefers its axis on the right, unless flipaxis asks for the left", () => {
  const between = (cb: Record<string, unknown>) =>
    gridCells(
      grid([
        [1, 1, axis({ title: "L" })],
        [1, 2, colorbar(cb)],
        [1, 3, axis({ title: "R" })],
      ]),
    )[1];
  const right = between({}),
    left = between({ flipaxis: true });
  assert.ok(right.kind === "one" && left.kind === "one");
  assert.deepEqual([right.colorbar?.side, right.colorbar?.axis?.title], ["right", "R"]);
  assert.deepEqual([left.colorbar?.side, left.colorbar?.axis?.title], ["left", "L"]);
});

test("a colour bar with no axis beside it, or a horizontal one, is laid out on its own", () => {
  const alone = gridCells(grid([[1, 1, colorbar()]]))[0];
  assert.ok(alone.kind === "one" && alone.block.kind === "colorbar");
  assert.equal(alone.colorbar, undefined);
  assert.equal(colorbarCellStyle(alone.block, alone.colorbar)?.paddingTop, "20px");
  const flat = gridCells(
    grid([
      [1, 1, axis()],
      [2, 1, colorbar({ vertical: false })],
    ]),
  )[1];
  assert.ok(flat.kind === "one" && flat.block.kind === "colorbar");
  assert.equal(colorbarCellStyle(flat.block, flat.colorbar), undefined);
});

test("two axes in one slot: a twin y axis on the right is drawn with the other, either way round", () => {
  for (const order of [
    [axis({ title: "a" }), axis({ title: "b", yaxisposition: "right" })],
    [axis({ title: "b", yaxisposition: "right" }), axis({ title: "a" })],
  ]) {
    const [cell] = gridCells(
      grid([
        [1, 1, order[0]],
        [1, 1, order[1]],
      ]),
    );
    assert.ok(cell.kind === "twin");
    assert.deepEqual([cell.axis.title, cell.twin.title], ["a", "b"]);
  }
});

test("other blocks that share a slot are laid over each other", () => {
  const [cell] = gridCells(
    grid([
      [1, 1, axis()],
      [1, 1, { kind: "label", text: "x", fontsize: 12, rotation: 0 }],
    ]),
  );
  assert.ok(cell.kind === "stacked");
  assert.deepEqual(
    cell.blocks.map((b) => b.kind),
    ["axis", "label"],
  );
});

test("the grid's tracks as CSS", () => {
  assert.equal(
    cssTracks([
      { kind: "fixed", value: 40 },
      { kind: "relative", value: 0.25 },
      { kind: "auto", value: 0 },
      { kind: "fr", value: 2 },
      { kind: "fr", value: 0 },
    ]),
    "40px 25.00% auto minmax(0, 2fr) minmax(0, 0.05fr)",
  );
});
