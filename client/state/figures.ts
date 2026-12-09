// The figures the session made, and the one the figure pane shows. Pure: the page's reducer (client/state/page.tsx)
// applies it, and test/figuresState.test.ts runs it without a browser.
import type { Figure, Run, ServerEvent } from "../../shared/types.ts";

/** A figure by its run and its number in that run. */
export type FigureRef = { run: string; n: number };

export type FiguresView = {
  /** The session's figures, as the server lists them. */
  list: Figure[];
  /** The one the figure pane shows. */
  shown: FigureRef | null;
};

export const FIGURES: FiguresView = { list: [], shown: null };

export type FiguresAction =
  /** The list read again: the first one shows when none did. */
  | { type: "figures/list"; list: Figure[] }
  /** One chosen (the Figures tab, a result's thumbnail, the command search). */
  | { type: "figures/show"; shown: FigureRef }
  /** A run's news: when it ended with figures, its last one shows. */
  | Extract<ServerEvent, { type: "run" }>;

/** The last figure a run made, once it has ended; null while it runs, or when it made none. */
export function lastFigure(r: Run): FigureRef | null {
  if (r.state !== "done" && r.state !== "failed") return null;
  const last = r.outputs.findLast((o) => o.type === "figure");
  return last ? { run: r.id, n: last.n } : null;
}

export function figuresReducer(s: FiguresView, a: FiguresAction): FiguresView {
  switch (a.type) {
    case "figures/list": {
      const first = a.list[0];
      return { list: a.list, shown: s.shown ?? (first ? { run: first.run, n: first.n } : null) };
    }
    case "figures/show":
      return { ...s, shown: a.shown };
    case "run": {
      const shown = lastFigure(a.run);
      return shown ? { ...s, shown } : s;
    }
  }
}
