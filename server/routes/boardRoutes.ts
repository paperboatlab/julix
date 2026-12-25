// The folder's Boards (server/boards.ts): the list, one Board kept (gathered, written a moment later), renamed (its file
// too) and removed. The Board's file is named in the path (`:file`, without `.toml`). A pinned card's data beside it
// (`:id`, the card's id): read, kept as the page sends it, copied from a run's figure, forgotten. Save board as…: the
// results file the page describes (client/board/boardResults.ts), written by Paperboat's service (server/boardFile.ts).
import fs from "node:fs";
import path from "node:path";
import type { BoardList } from "@paperboatlab/ui/board/file";
import { BoardChanged } from "@paperboatlab/ui/boards-server";
import type { BoardCard, BoardFile, Pinned } from "../../shared/boards.ts";
import { say } from "../../shared/messages.ts";
import { exampleLocked, FolderError } from "../folder.ts";
import { boardResultsOf, writeBoardAt, writeBoardIn } from "../boardFile.ts";
import { absolute } from "../paths.ts";
import { BOARD_IDS, pinFigure } from "../boards.ts";
import { type BoardCtx, type FolderCtx, Reply, type Routes } from "./context.ts";

export const boardRoutes: Routes<BoardCtx> = {
  // { boards: [{ file, board }], bad: [{ file, error }] }: a file that isn't a Board is listed in `bad`, and left as it is
  "GET /api/boards": async ({ boards }): Promise<BoardList<BoardCard>> => boards.list(),
  // { board }: the Board kept in this file; a new file when there is none
  // { board, rev }: rev is the revision the change was made on (null: a new Board); a 409 with { conflict, board, rev }
  // when the Board is at another one now, or was removed (rev null too, unless `fresh`: the page makes a new Board).
  // Without rev the Board is taken as it is sent.
  "PUT /api/boards/:file": async ({ boards, params, body }): Promise<BoardFile | Reply> => {
    const rev = body.rev === null || typeof body.rev === "string" ? body.rev : undefined;
    try {
      return boards.put(params.file, body.board, rev, body.fresh === true);
    } catch (e) {
      if (!(e instanceof BoardChanged)) throw e;
      return new Reply(e.status, {
        error: e.message,
        id: BOARD_IDS[e.reason],
        conflict: true,
        board: e.board,
        rev: e.rev,
      });
    }
  },
  // { name }: the Board's new name, and its file's with it; answers the file it is in now
  "POST /api/boards/:file/rename": async ({ boards, params, str }): Promise<BoardFile> =>
    boards.rename(params.file, str("name")),
  "DELETE /api/boards/:file": async ({ boards, params }) => {
    boards.remove(params.file);
    return {};
  },
  "GET /api/boards/:file/pins/:id": async ({ boards, params }): Promise<Pinned> => boards.pinOf(params.file, params.id),
  // { pin }: the card's pinned data, kept as it is sent (a variable's, or what a card had before an Undo)
  "PUT /api/boards/:file/pins/:id": async ({ boards, params, body }): Promise<Pinned> =>
    boards.putPin(params.file, params.id, body.pin),
  // { run, n }: figure n of that run copied beside the Board as the card's pinned data
  "POST /api/boards/:file/pins/:id/figure": async ({ boards, params, body, str, session }): Promise<Pinned> =>
    pinFigure(boards, params.file, params.id, session.figures, str("run"), Number(body.n)),
  "DELETE /api/boards/:file/pins/:id": async ({ boards, params }) => {
    boards.keepPinned(params.file, params.id, undefined);
    return {};
  },
};

const ENDS = /\.pbr$/i;
/** Refuses the name of a results file that doesn't end .pbr, and, unless it is to be replaced, one that is there. */
function free(name: string, at: string, replace: unknown) {
  if (!ENDS.test(name)) throw new FolderError(say("julix.msg.board-pbr-ending"));
  if (replace !== true && fs.lstatSync(at, { throwIfNoEntry: false }))
    throw new FolderError(say("julix.msg.board-pbr-exists", { name: path.basename(at) }), 409);
}

/** Save board as… writes to a whole path of the computer: the desktop's. */
export const boardSaveRoutes: Routes<FolderCtx> = {
  // { path, results, replace }: a Board (shared/boardFile.ts) saved as a results file; a 409 when a file is there and
  // `replace` isn't true
  "POST /api/boards/save": async ({ body, str, known, folder }) => {
    const abs = absolute(str("path"));
    await known.ready;
    if (known.locked(abs)) throw exampleLocked(str("path"));
    free(abs, abs, body.replace);
    await writeBoardAt(folder.root, abs, boardResultsOf(body.results));
    return { path: abs };
  },
};

/** And in a shared hub to a path in the hub. */
export const hubSaveRoutes: Routes<BoardCtx> = {
  "POST /api/boards/save": async ({ body, str, folder }) => {
    const file = str("path");
    free(file, folder.resolve(file), body.replace);
    await writeBoardIn(folder, file, boardResultsOf(body.results));
    return { path: file };
  },
};
