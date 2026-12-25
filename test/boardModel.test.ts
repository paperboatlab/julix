// What Julix's Boards hold (client/board/model.ts): the figure a card shows and how a variable shows, the card a row or
// a figure dragged out of the Workspace panel makes (stage 6), a figure's plot cards and a pin's data (stage 7). Where the
// cards sit, their names on the Board and the file are the kit's, and tested there.
import assert from "node:assert/strict";
import { test } from "node:test";
import type * as Model from "../client/board/model.ts";
import type { BoardCard } from "../shared/boards.ts";
import type { Figure } from "../shared/types.ts";
import { bundled } from "./bundle.ts";

const { CARDS, cardName, figureOf, pinFits, pinGone, plotCards, plotOf, runTime, showOf, variablePin } =
  await bundled<typeof Model>("client/board/model.ts");
const { drag } = CARDS;

const v = (id: string, more: Partial<BoardCard> = {}): BoardCard => ({
  id,
  kind: "variable",
  name: id,
  size: "M",
  ...more,
});

test("a figure card follows its script's latest run; a variable shows by what it holds unless its file says", () => {
  const f = (run: string, n: number, source = "a.jl"): Figure => ({
    run,
    n,
    source,
    mime: "image/svg+xml",
    kind: "file",
    time: "",
  });
  const figures = [f("r3", 1, "b.jl"), f("r2", 1), f("r2", 2), f("r1", 1), f("r1", 2), f("r1", 3)]; // newest run first
  const card: BoardCard = { id: "c", kind: "figure", script: "a.jl", figure: 2, size: "M" };
  assert.deepEqual(figureOf(card, figures), { figure: f("r2", 2) });
  assert.match(
    (figureOf({ ...card, figure: 3 }, figures) as { why: string }).why,
    /latest run of a\.jl made no figure 3/,
  );
  assert.match((figureOf({ ...card, script: "c.jl" }, figures) as { why: string }).why, /No figures from c\.jl now/);
  assert.equal(showOf(v("x"), "scalar"), "number");
  // a vector or a matrix is its values, never a graph, even when its file says plot (a vector holds no times); only a
  // time series is a graph
  assert.equal(showOf(v("x"), "vector"), "table");
  assert.equal(showOf(v("x"), "matrix"), "table");
  assert.equal(showOf(v("x", { show: "plot" }), "vector"), "table");
  assert.equal(showOf(v("x", { show: "plot" }), "matrix"), "table");
  assert.equal(showOf(v("x"), "series"), "plot");
  assert.equal(showOf(v("x", { show: "table" }), "series"), "plot");
  assert.equal(showOf(v("x", { show: "number" }), "vector"), "number");
  assert.equal(showOf(v("x", { show: "number" }), "series"), "number");
  assert.equal(showOf(v("x"), undefined), "number");
  assert.equal(showOf(v("x", { show: "table" }), "vector"), "table");
});

test("what is dragged: its name, its card's size by what it is, and its card, live", () => {
  const variable = (name: string, type: string) => ({ kind: "variable" as const, name, type });
  const figure = { kind: "figure" as const, script: "a.jl", figure: 2, run: "r2" };
  assert.equal(drag.size(figure), "L");
  assert.equal(drag.size(variable("θ", "Vector{Float64}")), "M");
  assert.equal(drag.size(variable("r", "UnitRange{Int64}")), "M");
  assert.equal(drag.size(variable("A", "Matrix{Float64}")), "M");
  assert.equal(drag.size(variable("y", "JulixBase.Series{Float64}")), "M");
  assert.equal(drag.size(variable("c", "Float64")), "S");
  assert.equal(drag.size(variable("s", "String")), "S");
  assert.equal(drag.name(figure), "Figure 2");
  assert.equal(drag.name(variable("θ", "Float64")), "θ");
  assert.deepEqual(drag.card(variable("θ", "Vector{Float64}")), { kind: "variable", name: "θ" });
  assert.deepEqual(drag.card(figure), { kind: "figure", script: "a.jl", figure: 2 }, "it follows its script, no run");
});

test("what a drop would add again: the live card of that variable (a figure always makes a card of its own)", () => {
  const cards: BoardCard[] = [
    v("a", { name: "θ" }),
    v("b", { name: "c", pinned: "2026-12-14T09:00:00Z" }),
    { id: "f", kind: "figure", script: "a.jl", figure: 1, size: "L" },
    { id: "p", kind: "plot", script: "a.jl", figure: 2, plot: 1, size: "L" },
  ];
  const there = (d: Parameters<typeof drag.card>[0]) => cards.find((c) => drag.there?.(c, d))?.id;
  assert.equal(there({ kind: "variable", name: "θ", type: "Vector{Float64}" }), "a");
  assert.equal(there({ kind: "variable", name: "c", type: "Float64" }), undefined, "a pinned card keeps a run");
  // a figure is told by its run, not by its name: a drop is never refused for a card with the same name (julix#271)
  assert.equal(there({ kind: "figure", script: "a.jl", figure: 1, run: "r1" }), undefined);
  assert.equal(there({ kind: "figure", script: "a.jl", figure: 2, run: "r1" }), undefined);
  assert.equal(there({ kind: "figure", script: "b.jl", figure: 1, run: "r1" }), undefined);
});

test("a figure of the Console is told by its run: each run's Figure 1 keeps its own figure (julix#271)", () => {
  const fig = (run: string, source: string): Figure => ({
    run,
    n: 1,
    source,
    mime: "image/svg+xml",
    kind: "file",
    time: "",
  });
  const figures = [fig("r4", "console"), fig("r3", "console"), fig("r2", "a.jl")];
  const card = (script: string, run: string): BoardCard => ({
    id: "c1",
    size: "L",
    ...drag.card({ kind: "figure", script, figure: 1, run }),
  });
  const one = card("console", "r3");
  assert.equal(one.run, "r3");
  assert.deepEqual(figureOf(one, figures), { figure: figures[1] }, "not the newest Console run's Figure 1");
  const gone = figureOf({ ...one, run: "r0" }, figures) as { why: string };
  assert.match(gone.why, /Figure 1 of that run of the REPL is cleared/);
  // a script's figure follows its latest run
  assert.deepEqual(figureOf(card("a.jl", "r2"), figures), { figure: figures[2] });
  // a split keeps it
  assert.equal(plotCards(one, 2)[1].run, "r3");
});

test("a figure split: a card for each of its plots, of the same figure, each named and placed in it", () => {
  const plots = plotCards({ id: "f", kind: "figure", script: "a.jl", figure: 1, size: "L" }, 3);
  assert.deepEqual(plots[2], { kind: "plot", script: "a.jl", figure: 1, plot: 3 });
  assert.equal(plots.length, 3);
  const second: BoardCard = { id: "c1", size: "L", ...plots[1] };
  assert.equal(cardName(second), "Figure 1 · plot 2");
  assert.equal(plotOf(second, 3), "Figure 1 · 2 of 3");
  assert.equal(plotOf(second), "Figure 1 · 2");
});

test("a pin's data: a variable's kept as it is now, with its run; a copy fits the card it is for", () => {
  const theta = { name: "θ", type: "Vector{Float64}", summary: "3-element Vector{Float64}" };
  const pin = variablePin(theta, { kind: "vector", values: [1, 2, 3] }, "2026-12-14T14:02:11Z");
  assert.deepEqual(pin, {
    kind: "variable",
    name: "θ",
    type: "Vector{Float64}",
    summary: "3-element Vector{Float64}",
    values: { kind: "vector", values: [1, 2, 3] },
    time: "2026-12-14T14:02:11Z",
  });
  const card = v("θ", { pinned: pin.time });
  assert.equal(pinFits(card, pin), true);
  assert.equal(pinFits(v("θ"), pin), false, "a live card shows no copy");
  assert.equal(pinFits(card, null), false, "no copy on disk");
  const figPin = {
    kind: "figure" as const,
    run: "r1",
    n: 1,
    source: "a.jl",
    time: pin.time,
    mime: "image/svg+xml",
    picture: "",
  };
  assert.equal(pinFits(card, figPin), false, "a figure's copy isn't a variable's");
  assert.equal(
    pinFits({ id: "f", kind: "figure", script: "a.jl", figure: 1, size: "L", pinned: pin.time }, figPin),
    true,
  );
});

test("a pin that is gone says where the copy was kept: .julix in a folder, .paperboat/julix in a hub", () => {
  const card = v("θ", { pinned: "2026-12-14T14:02:11Z" });
  assert.match(pinGone(card, "compare"), /\(\.julix\/boards\/compare\/θ\.json\)/);
  assert.match(pinGone(card, "compare", false), /\(\.julix\/boards\/compare\/θ\.json\)/);
  assert.match(pinGone(card, "compare", true), /\(\.paperboat\/julix\/boards\/compare\/θ\.json\)/);
});

test("a run's time in a card's caption: the time today, the day before it otherwise", () => {
  const now = new Date(2026, 11, 14, 18, 0);
  assert.equal(runTime(new Date(2026, 11, 14, 14, 2).toISOString(), now), "14:02");
  assert.equal(runTime(new Date(2026, 11, 12, 9, 5).toISOString(), now), "12 Dec 09:05");
  assert.equal(runTime("", now), "");
});
