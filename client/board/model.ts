// What Julix's Boards hold, for the kit's folder Boards (@paperboatlab/ui/board, which has the places, the drag, the pins
// and the file): what a card is called, what is dragged out of the Workspace panel and the card it makes (`CARDS`), what
// a card shows, and what one pinned keeps. Pure: test/boardModel.test.ts runs it without a browser.
import { shortWhen } from "@paperboatlab/ui";
import type { BoardCards } from "@paperboatlab/ui/board";
import type { CardSize } from "@paperboatlab/ui/board/file";
import type { BoardCard, Pinned, PinnedVariable } from "../../shared/boards.ts";
import type { Figure, Run, Values, Variable } from "../../shared/types.ts";

/** What a card is called: a variable by its name, a figure as "Figure n", a plot as "Figure n · plot p". */
export function cardName(c: BoardCard): string {
  if (c.kind === "variable") return c.name ?? c.id;
  return c.kind === "plot" ? `Figure ${c.figure} · plot ${c.plot}` : `Figure ${c.figure}`;
}

/** What a figure or plot card shows: figure `figure` of its script's latest run that made figures (of its own run,
 *  for a card that keeps one: a REPL figure), or why there is none. `figures` is the server's list, the newest run
 *  first. */
export function figureOf(c: BoardCard, figures: readonly Figure[]): { figure: Figure } | { why: string } {
  if (c.run) {
    const figure = figures.find((f) => f.run === c.run && f.n === c.figure);
    const of = c.script === CONSOLE ? "the REPL" : c.script;
    return figure ? { figure } : { why: `Figure ${c.figure} of that run of ${of} is cleared` };
  }
  const mine = figures.filter((f) => f.source === c.script);
  if (!mine.length) return { why: `No figures from ${c.script} now: run it (F5), and the card fills again` };
  const run = mine[0].run;
  const figure = mine.find((f) => f.run === run && f.n === c.figure);
  return figure ? { figure } : { why: `The latest run of ${c.script} made no figure ${c.figure}` };
}

/** How a variable card shows its value: a number as a number, a vector or a matrix as a table of its values (never as
 *  a graph, whatever its file says: a vector holds no times), a time series as a graph. `show` in the file picks
 *  between those a value can take: a number or a table for a vector or a matrix, a number or a graph for a series. */
export function showOf(c: BoardCard, kind: Values["kind"] | undefined): "number" | "table" | "plot" {
  const fit = kind === "series" ? "plot" : kind === "vector" || kind === "matrix" ? "table" : "number";
  return c.show === "number" || c.show === fit ? c.show : fit;
}

/** A variable's type that holds an array of numbers (a vector, a range, a matrix), shown as its values. */
const ARRAY_TYPE =
  /^((Base|LinearAlgebra)\.)?(Vector|Matrix|Array|BitVector|BitMatrix|BitArray|Adjoint|Transpose|SubArray|OneTo|StepRange|UnitRange|LinRange|StepRangeLen|AbstractRange)\b/;
/** A variable's type that may be one of JulixBase's time series (the session says, by its module), shown as a graph. */
export const SERIES_TYPE = /^(JulixBase\.)?(Series|ResultSeries|SystemRun)\b/;

/** What is dragged out of the Workspace panel to a Board: a variable by its row, a whole figure by its card. */
export type Dragged =
  | { kind: "variable"; name: string; type: string }
  | { kind: "figure"; script: string; figure: number; run?: string };

/** The size a dropped card takes: a figure L; a vector, range, matrix or array M (a small table), a time series M (a
 *  small graph); else S. */
function dropSize(d: Dragged): CardSize {
  if (d.kind === "figure") return "L";
  return ARRAY_TYPE.test(d.type) || SERIES_TYPE.test(d.type) ? "M" : "S";
}

/** The source of a run made in the REPL (server/runRoutes.ts). */
export const CONSOLE = "console";

/** A run's source as a person reads it: its script's name, or REPL for a line typed there. */
export const sourceName = (source: string) => (source === CONSOLE ? "REPL" : source.slice(source.lastIndexOf("/") + 1));

/** What a card is, for the kit's Boards. A drop makes a live one: it follows each run. */
export const CARDS: BoardCards<BoardCard, Dragged> = {
  name: cardName,
  from: (c) => c.script,
  drag: {
    type: "application/x-julix-card",
    name: (d) => (d.kind === "variable" ? d.name : `Figure ${d.figure}`),
    size: dropSize,
    card: (d) =>
      d.kind === "variable"
        ? { kind: "variable", name: d.name }
        : {
            kind: "figure",
            script: d.script,
            figure: d.figure,
            // the Console's figures aren't a script's runs again: each keeps the run it was dropped from
            ...(d.script === CONSOLE && d.run ? { run: d.run } : {}),
          },
    // a live variable card of that name. A figure never has one: it is told by its run, not by its name, so two with
    // the name "Figure 1" (another script's, another run's, the same one dropped again) each make a card (julix#271)
    there: (c, d) => d.kind === "variable" && c.kind === "variable" && c.name === d.name && !c.pinned,
  },
};

/** The plot cards figure card `c` is split into: one for each of its `count` plots, of the same script, figure and run. */
export const plotCards = (c: BoardCard, count: number) =>
  Array.from({ length: count }, (_, i) => ({
    kind: "plot" as const,
    script: c.script,
    figure: c.figure,
    ...(c.run ? { run: c.run } : {}),
    plot: i + 1,
  }));

/** A plot card's place in its figure: "Figure 1 · 2 of 3". */
export const plotOf = (c: BoardCard, count?: number) => `Figure ${c.figure} · ${c.plot}${count ? ` of ${count}` : ""}`;

/** When the latest run started: the run a live variable shows. */
export const lastRunOf = (runs: readonly Run[]): string | undefined => runs.findLast((r) => r.started)?.started;

/** What a pinned variable card keeps: the variable as it is now and its numbers, from the run of `time`. */
export const variablePin = (v: Variable, values: Values | null, time: string): PinnedVariable => ({
  kind: "variable",
  name: v.name,
  type: v.type,
  summary: v.summary,
  values,
  time,
});

/** Whether pinned data is a copy this card can show: a variable's for a variable card, a figure's for the others. */
export const pinFits = (c: BoardCard, pin: Pinned | null | undefined): pin is Pinned =>
  !!pin && !!c.pinned && (pin.kind === "variable") === (c.kind === "variable");

/** A run's time as a card's caption shows it: "14:02" (today), else "12 Dec 14:02". */
export const runTime = (iso: string, now = new Date()): string => shortWhen(iso, { now, time: true });

/** What a pinned card says when its copy beside the Board is missing. */
export const pinGone = (c: BoardCard, file: string, hub = false) =>
  `Its pinned copy is gone (${hub ? ".paperboat/julix" : ".julix"}/boards/${file}/${c.id}.json): unpin it to follow the script again`;
