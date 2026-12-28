import fs from "node:fs";
import path from "node:path";
import type { Scope } from "@paperboatlab/collab/core";
import { LIMIT, liveFile } from "@paperboatlab/collab/file";
import { hubPath } from "@paperboatlab/collab/hub";
import type { Answer, LiveRoute } from "@paperboatlab/collab/session";
import { writeNew, writeWhole } from "@paperboatlab/ui/write-server";
import { type Folder, hashOf, nodeOf } from "./folder.ts";

type Fields = Record<string, unknown>;
export type Broadcast = (event: Fields, except?: string) => void;

/** Files whose live text is another app's in a hub (Malachite's notes, Simplicial's flowsheets): Julix keeps no live
 *  copy of one, so a file never has two. The share may name more (`Folder.leave`: `mo`, Articula's where it is shared). */
const OTHERS = ["md", "psf", "pst"];
/** Whether `file` is another app's in this hub. */
export const others = (folder: Folder, file: string) =>
  [...OTHERS, ...folder.leave].includes(path.extname(file).slice(1).toLowerCase());

/** A path as this system tells files apart: a Mac's and Windows's disks take `A` and `a` for one name. */
const named = (file: string) => {
  const name = file.normalize("NFC");
  return process.platform === "linux" ? name : name.toLowerCase();
};

/** Where a file of a shared hub that Julix may edit live is on disk; an Error that names the file when it may not: a
 *  file of the hub that is no link, not hidden, not another app's, in no hub of its own and none of the hub's packages.
 *  Whether it is text is seen when it is read. */
export function destination(folder: Folder, file: string, packages?: string[]) {
  if (others(folder, file)) throw new Error(`Invalid destination: ${file}`);
  hubPath(folder.root, file, packages);
  const abs = folder.writable(file);
  if (fs.realpathSync(abs) !== abs) throw new Error(`Invalid file: ${file}`);
  const stat = fs.statSync(abs);
  if (!stat.isFile() || stat.size > LIMIT) throw new Error(`Invalid file: ${file}`);
  return abs;
}

/** The live copy of one file (liveFile in @paperboatlab/collab), with what Julix adds: which file it is, so that it can
 *  be followed, and that it waits while the file is in the trash. */
export function liveDocument(
  folder: Folder,
  file: string,
  allowed: (s: Scope) => boolean,
  emit: Broadcast,
  /** What scopes name the document by: it stays when the file's name doesn't. */
  id = file,
) {
  // where the file is now, which file it is, and the trash entry that has it
  let at = file,
    node = "",
    trashed: string | undefined;
  // asks for what waits to be written, after a move
  const own: Scope = { workspace: folder.root, document: file, window: "julix", actor: "julix" };
  function read() {
    const now = nodeOf(destination(folder, at));
    // a new file at a trashed one's place is another document
    if (trashed && now !== node) throw new Error("Trashed");
    // the file that was read is the one at this path, which no link leads to
    const text = folder.read(at, (is) => {
      if (named(is) !== named(at)) throw new Error(`Invalid file: ${at}`);
    });
    node = now;
    return text;
  }
  // A recovery is a separate, content-addressed copy, never a successful save.
  function keep(text: string) {
    const copy = path.join(folder.data, "recovery", hashOf(at), hashOf(text) + (path.extname(at) || ".txt"));
    try {
      writeNew(copy, text, { within: folder.root });
    } catch {
      if (fs.realpathSync(copy) !== copy) throw new Error("Recovery unavailable");
    }
    return fs.readFileSync(copy, "utf8") === text;
  }
  const live = liveFile({
    workspace: folder.root,
    path: file,
    file: destination(folder, file), // the host's own window writes it too: neither takes back what the other wrote
    read,
    write: (text, unchanged) => writeWhole(destination(folder, at), text, { within: folder.root, check: unchanged }),
    keep,
    allowed: (s) => s === own || allowed({ ...s, document: id }),
    emit,
  });
  /** Where the file stands, as an event of Julix's own says it: without the live copy's count of its writes. */
  const standing = () => ({ ...live.head(), sequence: undefined });
  /** The file is at `to` now: renamed, moved, or back from the trash. What waited to be written is written. */
  function moved(to: string) {
    at = own.document = to;
    trashed = undefined;
    node = nodeOf(folder.resolve(to));
    live.moved(to, folder.resolve(to));
    const waited = !live.head().saved;
    live.handle(own, "save", live.head());
    // the pages that heard it was in the trash hear that it is saved
    if (!waited) emit({ type: "live-saved", ...standing() });
  }
  /** The file went to the trash, as `entry`: nothing is written until it is back. */
  function trash(entry: string) {
    trashed = entry;
    emit({ type: "live-held", ...standing(), why: "Moved to the trash" });
  }
  return {
    id,
    order: live.order,
    handle: (scope: Scope, route: LiveRoute, b: Record<string, unknown>): Answer =>
      live.handle({ ...scope, document: at }, route, b),
    refresh: live.refresh,
    head: live.head,
    moved,
    trash,
    at: () => at,
    node: () => node,
    trashed: () => trashed,
    size: live.size,
    content: live.content,
  };
}
