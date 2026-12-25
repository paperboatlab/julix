// The folder's Boards in Julix's window: the kit's (useFolderBoards) on Julix's server, with what a card pinned here
// keeps: a variable's numbers now, or the figure its server copies beside the Board.
import type { ToastNews } from "@paperboatlab/ui";
import { type BoardStore, type FolderBoardsOptions, useFolderBoards } from "@paperboatlab/ui/board";
import type { BoardCard, Pinned } from "../../shared/boards.ts";
import type { Figure, Variable } from "../../shared/types.ts";
import { api, listen } from "../api.ts";
import { isAway, isOtherPlace } from "../place.ts";
import { usePage } from "../state/page.tsx";
import { CARDS, type Dragged, figureOf, lastRunOf, variablePin } from "./model.ts";

export type Boards = ReturnType<typeof useBoards>;

const STORE: BoardStore<BoardCard, Pinned> = {
  list: api.boards,
  put: api.putBoard,
  rename: api.renameBoard,
  remove: api.removeBoard,
  pin: api.pin,
  keepPin: api.keepPin,
  forgetPin: api.forgetPin,
  listen: ({ changed, write }) =>
    listen((e) => {
      if (e.type === "boards") changed();
      if (e.type === "board-write") write(e.file, e.name, e.error);
    }),
  away: (refusal) => (refusal === undefined ? isAway() : isOtherPlace(refusal)),
};

export function useBoards({
  root,
  figures,
  variables,
  show,
  fail,
  refocus,
}: {
  /** The folder open; null: none. */
  root: string | null;
  figures: readonly Figure[];
  variables: readonly Variable[];
  show: (t: ToastNews & { id?: number }) => void;
} & Pick<FolderBoardsOptions<BoardCard, Dragged, Pinned>, "fail" | "refocus">) {
  const { runs } = usePage().state.session;
  return useFolderBoards<BoardCard, Dragged, Pinned>({
    app: "Julix",
    root,
    store: STORE,
    cards: CARDS,
    async keep(c, file) {
      if (c.kind === "variable") {
        const v = variables.find((v) => v.name === c.name);
        if (!v) return null;
        const values = await api.values(v.name, true).catch(() => null);
        if (v.series && values?.kind !== "series") throw new Error(`Could not read the samples of ${v.name}.`);
        const run = lastRunOf(runs) ?? new Date().toISOString();
        return { run, pin: variablePin(v, values, run) };
      }
      const of = figureOf(c, figures);
      if ("why" in of) return null;
      const pin = await api.pinFigure(file, c.id, of.figure.run, of.figure.n);
      return { run: pin.time, pin, made: true };
    },
    show,
    fail,
    refocus,
  });
}
