// A folder's Boards on disk, kept by the kit (@paperboatlab/ui/boards-server): each Board in `boards/<file>.toml` of
// Julix's folder (`.julix/`; a hub's is `.paperboat/julix/`; an example's is a scratch folder, like its figures), and a
// pinned card's data beside it in `boards/<file>/<card id>.json`. Nothing here is touched by clearing figures or the
// trash (they work in `figures/` and `trash/` of that folder, or the hub's trash).
import fs from "node:fs";
import path from "node:path";
import { Boards as KitBoards, type BoardReason } from "@paperboatlab/ui/boards-server";
import { BOARDS, type BoardCard, type Pinned, type PinnedFigure, readPinned } from "../shared/boards.ts";
import { type MessageId, say } from "../shared/messages.ts";
import type { Figures } from "./figures.ts";
import { type Folder, FolderError } from "./folder.ts";
import { unplaced } from "./paths.ts";

export type Boards = KitBoards<BoardCard, Pinned>;

/** The catalogue's message of each of the kit's refusals: the words are the kit's. */
export const BOARD_IDS: Record<BoardReason, MessageId> = {
  name: "julix.msg.board-file",
  invalid: "julix.msg.board-invalid",
  unknown: "julix.msg.board-unknown",
  file: "julix.msg.board-file-bad",
  changed: "julix.msg.board-changed",
  "pin-unknown": "julix.msg.board-pin-unknown",
  "pin-invalid": "julix.msg.board-pin-invalid",
};

/** A folder's Boards: in `boards` of its Julix folder (`Folder.data`), which is a scratch folder when it is an
 *  example's. `shared`: a shared hub's, so nothing outside it is read and nothing is said of where it is. */
export const boardsOf = (folder: Folder, shared = false): Boards => {
  const dir = path.join(folder.data, "boards");
  return new KitBoards(dir, {
    files: BOARDS,
    readPin: readPinned,
    app: "Julix",
    scratch: path.relative(folder.root, folder.data).startsWith(".."),
    within: folder.dataRoot,
    ...(shared
      ? {
          closed: path.relative(folder.root, dir).replaceAll("\\", "/"),
          tells: (why: string) => unplaced(folder.dataRoot, why),
        }
      : {}),
  });
};

/** Pins a figure or plot card: figure `n` of run `run` copied beside the Board (its scene, or its picture), so the card
 *  keeps it when the run's figures are cleared. */
export function pinFigure(
  boards: Boards,
  file: string,
  id: string,
  figures: Pick<Figures, "list" | "file">,
  run: string,
  n: number,
): PinnedFigure {
  const f = figures.list().find((x) => x.run === run && x.n === n);
  if (!f) throw new FolderError(say("julix.msg.figure-unknown"), 404);
  const at = figures.file(run, n);
  const time = f.time || new Date().toISOString();
  const pin: PinnedFigure = { kind: "figure", run, n, source: f.source, time, mime: f.mime };
  if (at.endsWith(".json")) pin.scene = JSON.parse(fs.readFileSync(at, "utf8"));
  else pin.picture = fs.readFileSync(at).toString("base64");
  boards.keepPinned(file, id, pin);
  return pin;
}
