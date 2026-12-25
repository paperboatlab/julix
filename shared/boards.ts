// A Board's data as Julix has it, shared by the server (which keeps it in `.julix/boards/<file>.toml`, in a hub
// `.paperboat/julix/boards/`) and the page. What every app's Board is made of, its file and the check of it are the kit's
// (@paperboatlab/ui/board/file); a card of Julix's (`BOARDS`) and what a pinned one keeps (`readPinned`) are here.
import {
  boardFiles,
  BoardInvalid,
  fieldsOf,
  type BoardFile as KitBoardFile,
  type KeptBoard,
  type KeptCard,
} from "@paperboatlab/ui/board/file";
import { validMeta, seriesWidth } from "./series.ts";
import { isNum } from "./numbers.ts";
import type { Values } from "./types.ts";

const KINDS = ["figure", "plot", "variable"] as const;
const SHOWS = ["number", "table", "plot"] as const;

/** One card of a Board. A figure or plot card follows figure `figure` of `script`'s latest run (a plot card: its plot
 *  `plot`, after a split); a variable card follows the variable `name`. `pinned`: the run it keeps (absent: live).
 *  `run`: a figure of the Console, which no script runs again, keeps the run it was dropped from (its id: a run's
 *  figures are told by it, never by their name, which every run's first figure shares). */
export type BoardCard = KeptCard & {
  kind: (typeof KINDS)[number];
  script?: string;
  figure?: number;
  plot?: number;
  run?: string;
  name?: string;
  show?: (typeof SHOWS)[number];
};
export type Board = KeptBoard<BoardCard>;
/** A Board and the file it is kept in (the file's name, without `.toml`), with the server's revision of it. */
export type BoardFile = KitBoardFile<BoardCard>;

/** How a Board of Julix's is read and written, as its file and as the page sends it. */
export const BOARDS = boardFiles<BoardCard>({
  keys: ["kind", "script", "figure", "plot", "run", "name", "show"],
  read(f) {
    const kind = f.oneOf("kind", KINDS) ?? f.fail("kind is missing");
    const card: Omit<BoardCard, keyof KeptCard> = { kind };
    if (kind === "variable") card.name = f.text("name", true);
    else {
      card.script = f.text("script", true);
      card.figure = f.whole("figure", 1) ?? f.fail("figure is missing");
      const run = f.text("run");
      if (run !== undefined) card.run = /^[\w-]+$/.test(run) ? run : f.fail("run must be a run's id");
      if (kind === "plot") card.plot = f.whole("plot", 1) ?? f.fail("plot is missing");
    }
    const show = f.oneOf("show", SHOWS);
    if (show) card.show = show;
    return card;
  },
});

/** What a pinned figure or plot card keeps of its run, beside the Board (`boards/<file>/<card id>.json` of Julix's folder): the
 *  figure as the run left it, since the run's own figures may be cleared. A JulixPlot figure is its file's JSON
 *  (`scene`: `{scene, buffers}`); any other its picture (`picture`: the SVG's or PNG's bytes, base64). */
export type PinnedFigure = {
  kind: "figure";
  run: string;
  n: number;
  source: string;
  /** When the run started (ISO): the card's `pinned`. */
  time: string;
  mime: string;
  scene?: Record<string, unknown>;
  picture?: string;
};
/** What a pinned variable card keeps: the variable as it was, and its numbers (null: it held none). */
export type PinnedVariable = {
  kind: "variable";
  name: string;
  type: string;
  summary: string;
  values: Values | null;
  time: string;
};
export type Pinned = PinnedFigure | PinnedVariable;

const isNumber = isNum; // a number, or its text (NaN, Inf, -Inf, a big integer); null in a pin from 0.5.0, NaN or ±Inf
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** `values` with the nulls a pin from before NaN and ±Inf were text kept as NaN (all the file kept of them). */
function nullsAsNaN(values: Values): Values {
  const fix = (xs: unknown[]) => xs.map((x) => x ?? "NaN") as never;
  switch (values.kind) {
    case "scalar":
      return {
        kind: "scalar",
        value: values.value ?? "NaN",
        ...(values.text !== undefined ? { text: values.text } : {}),
      };
    case "vector":
      return { kind: "vector", values: fix(values.values) };
    case "matrix":
      return { kind: "matrix", rows: values.rows.map(fix) };
    case "series":
      return {
        ...values,
        t: fix(values.t),
        channels: values.channels.map((c) => ({ ...c, values: fix(c.values) })),
      };
  }
}
/** `v` as a pinned card's data, or a `BoardInvalid` saying why it is none. */
export function readPinned(v: unknown): Pinned {
  const where = "the pinned data";
  if (!isObject(v)) throw new BoardInvalid(`${where} must be a table`);
  const f = fieldsOf(v, where);
  const time = f.text("time", true);
  if (v.kind === "figure") {
    const p: PinnedFigure = {
      kind: "figure",
      run: f.text("run", true),
      n: f.whole("n", 1) ?? f.fail("n is missing"),
      source: f.text("source") ?? "",
      time,
      mime: f.text("mime", true),
    };
    if (isObject(v.scene)) p.scene = v.scene;
    else if (typeof v.picture === "string") p.picture = v.picture;
    else return f.fail("a figure keeps its scene or its picture");
    return p;
  }
  if (v.kind === "variable") {
    const values = v.values ?? null;
    if (values !== null) {
      const ok =
        isObject(values) &&
        ((values.kind === "scalar" &&
          isNumber(values.value) &&
          (values.text === undefined || typeof values.text === "string")) ||
          (values.kind === "vector" && Array.isArray(values.values) && values.values.every(isNumber)) ||
          (values.kind === "matrix" &&
            Array.isArray(values.rows) &&
            values.rows.every((r) => Array.isArray(r) && r.every(isNumber))) ||
          (values.kind === "series" &&
            Array.isArray(values.t) &&
            values.t.every(isNumber) &&
            Array.isArray(values.channels) &&
            (values.meta === undefined ||
              (validMeta(values.meta) && values.channels.length === seriesWidth(values.meta.shape))) &&
            values.channels.every(
              (ch) =>
                isObject(ch) &&
                typeof ch.label === "string" &&
                (ch.unit === undefined || typeof ch.unit === "string") &&
                Array.isArray(ch.values) &&
                ch.values.length === (values.t as unknown[]).length &&
                ch.values.every((x: unknown) => isNumber(x) || x === "missing" || x === "-0.0"),
            )));
      if (!ok) return f.fail("values must be a number, a vector, a matrix or a time series");
    }
    return {
      kind: "variable",
      name: f.text("name", true),
      type: f.text("type") ?? "",
      summary: f.text("summary") ?? "",
      values: values === null ? null : nullsAsNaN(values as Values),
      time,
    };
  }
  return f.fail("kind must be figure or variable");
}
