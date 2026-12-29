import fs from "node:fs";
import path from "node:path";
import type { Scope } from "@paperboatlab/collab/core";
import { LIMIT, liveFile } from "@paperboatlab/collab/file";
import { hubPath } from "@paperboatlab/collab/hub";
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

/** Which file is about to be put at `to`, asked while writeWhole has `text` written beside it (`<to>.<…>.tmp`): a
 *  rename into place or a trip to the trash leaves a file what it is. "" when that isn't seen. */
function beside(to: string, text: string) {
  const dir = path.dirname(to),
    own = `${path.basename(to)}.`;
  try {
    for (const name of fs.readdirSync(dir)) {
      if (!name.startsWith(own) || !name.endsWith(".tmp")) continue;
      const file = path.join(dir, name);
      if (fs.readFileSync(file, "utf8") === text) return nodeOf(file);
    }
  } catch {
    // never stops the save: the file is then known only as it is read back
  }
  return "";
}

/** The live copy of one file (liveFile in @paperboatlab/collab), and which file that is, so that it can be followed
 *  (openFiles.ts). */
export function liveDocument(
  folder: Folder,
  file: string,
  allowed: (s: Scope) => boolean,
  emit: Broadcast,
  /** Told which file the path holds, each time it is read. */
  saw?: (path: string, node: string) => void,
) {
  // where the file is now, and which file it is
  let at = file,
    node = "";
  function read() {
    const now = nodeOf(destination(folder, at));
    // the file that was read is the one at this path, which no link leads to
    const text = folder.read(at, (is) => {
      if (named(is) !== named(at)) throw new Error(`Invalid file: ${at}`);
    });
    node = now;
    saw?.(at, node);
    return text;
  }
  // Another program may rename or trash the file the moment it is in place, before it is read back: which file it is
  // is known from before that, or it couldn't be found where it went.
  function write(text: string, unchanged: () => void) {
    const to = destination(folder, at);
    let next = "";
    writeWhole(to, text, {
      within: folder.root,
      check() {
        unchanged();
        next = beside(to, text);
      },
    });
    node = next || node;
    saw?.(at, node);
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
    write,
    keep,
    allowed,
    emit,
  });
  return {
    ...live,
    /** The file was renamed or moved to `to`, or is back from the trash as that. */
    moved(to: string) {
      at = to;
      let abs: string | undefined;
      try {
        abs = folder.resolve(to);
        node = nodeOf(abs);
      } catch {
        // a link that leads out of the hub stands there now: the copy takes the name, and reading it says that it can't
      }
      live.moved(to, abs);
    },
    at: () => at,
    node: () => node,
  };
}
