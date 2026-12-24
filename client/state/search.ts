// Ctrl K's items: the workspace's files, the session's variables and figures, and the commands (the examples to
// install among them, under their own group). Pure, so test/searchItems.test.ts runs it without a browser.
import { type Command, commandItems, type Picked, type SearchItem, clockTime } from "@paperboatlab/ui";
import { extOf } from "@paperboatlab/ui/files";
import { folderOf } from "@paperboatlab/ui/hub";
import { baseName } from "@paperboatlab/ui/workspace";
import type { Figure, Variable } from "../../shared/types.ts";
import type { FigureRef } from "./figures.ts";
import { sourceName } from "../board/model.ts";
import { MENUS } from "../commands.ts";

/** What Ctrl K shows before anything is typed (the kit's firstSteps): the ways to begin, in this order. */
export const FIRST = ["kernel.run", "file.new", "view.board", "file.openFolder", "help.docs"];

/** The files chosen in Files, as Ctrl K's first heading names them ("For fit.jl", "For 3 files"). */
export const pickedFiles = (paths: string[]): Picked | undefined =>
  paths.length ? { kind: "file", name: paths.length > 1 ? `${paths.length} files` : baseName(paths[0]) } : undefined;

// "Dark" and "REPL" say little on their own, away from their menu's heading
const inWords = (c: Partial<Command>) =>
  c.menu === "view" && c.group === "theme"
    ? `Theme: ${c.label}`
    : c.menu === "view" && c.group === "panels"
      ? `${c.checked ? "Hide" : "Show"} ${c.label}`
      : undefined;

export function searchItems(o: {
  /** The workspace's files, by path. */
  files: string[];
  variables: Variable[];
  figures: Figure[];
  commands: Command[];
  /** A file chosen: it opens as a look. */
  open: (path: string) => void;
  /** A variable chosen: the Workspace panel's Variables. */
  showVariables: () => void;
  /** A figure chosen: the figure panel shows it. */
  showFigure: (f: FigureRef) => void;
}): SearchItem[] {
  return [
    ...o.files.map(
      (p): SearchItem => ({
        id: `f:${p}`,
        label: baseName(p),
        detail: folderOf(p),
        group: "Files",
        icon: extOf(p) === "jl" ? "file-code" : "file",
        run: () => o.open(p),
      }),
    ),
    ...o.variables.map(
      (v): SearchItem => ({
        id: `v:${v.name}`,
        label: v.name,
        detail: `${v.type} · ${v.summary.slice(0, 40)}`,
        group: "Variables",
        icon: "a-variables",
        run: o.showVariables,
      }),
    ),
    ...o.figures.map(
      (f): SearchItem => ({
        id: `g:${f.run}:${f.n}`,
        label: `Figure ${f.n}`,
        detail: `${sourceName(f.source)} · ${clockTime(f.time)}`,
        group: "Figures",
        icon: "file-media",
        run: () => o.showFigure({ run: f.run, n: f.n }),
      }),
    ),
    ...commandItems(o.commands, MENUS, { label: inWords }),
  ];
}
