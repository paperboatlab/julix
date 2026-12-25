// A folder made a hub still has in `.julix/` what Julix kept there before, while a hub's Julix looks in `.paperboat/`.
// What a person would miss moves over: the Boards with their pinned copies, the kept runs' figures and the recovery
// copies into `.paperboat/julix/`, the trash into the hub's. Nothing is written over and nothing goes through a link;
// what meets something of its name, or can't be moved, stays whole where it is. It runs at every open: what has moved
// is in `.julix/` no more, so it happens once, also with two servers at once. What stays there is one session's
// (`figures-undo/`) or named by the folder's Manifest (the `JulixPlot.jl/` checkout).
import fs from "node:fs";
import path from "node:path";
import { moveChecked } from "@paperboatlab/ui/trash-server";
import { writeNew } from "@paperboatlab/ui/write-server";
import type { Folder } from "./folder.ts";

export function bringIntoHub({ root, hub, data }: Pick<Folder, "root" | "hub" | "data">) {
  if (!hub) return; // a plain folder's or an example's stays where it is
  try {
    for (const dir of [root, path.join(root, ".julix")]) fs.accessSync(dir, fs.constants.W_OK);
  } catch {
    return; // no `.julix/`, or a folder that is read only
  }
  const old = (...names: string[]) => path.join(".julix", ...names);
  const now = (...names: string[]) => path.join(path.relative(root, data), ...names);
  /** `move` for each name in `rel` of that kind: one that fails stays, and the rest still move. */
  const each = (rel: string, kind: "isFile" | "isDirectory", move: (name: string) => void) => {
    for (const d of entries(root, rel)) {
      if (!d[kind]()) continue;
      try {
        move(d.name);
      } catch (e) {
        const { code, reason, message } = e as NodeJS.ErrnoException & { reason?: string };
        // gone: the other server that opened the hub has moved it
        if (code !== "ENOENT" && reason !== "missing")
          console.error(`julix: ${path.join(rel, d.name)} stays: ${message}`);
      }
    }
  };
  /** Folders that move as a whole (a run's figures, a trashed file): the kit's move, never over what is there. */
  const whole = (from: string, to: string) =>
    each(from, "isDirectory", (name) => {
      if (plain(root, to)) moveChecked(root, path.join(from, name), path.join(to, name));
    });

  each(old("boards"), "isFile", (file) => {
    if (!file.endsWith(".toml") || file.startsWith(".")) return;
    const pins = file.slice(0, -".toml".length);
    const kept = entries(root, old("boards", pins));
    if (!kept.every((d) => d.isFile())) return; // something of another kind among them: the Board stays, whole
    // the Board's own file last: the Board is in the hub once that is, and by then all it keeps is
    const moved = together(root, old("boards"), now("boards"), [...kept.map((d) => path.join(pins, d.name)), file]);
    if (moved && kept.length) fs.rmdirSync(path.join(root, old("boards", pins)));
  });
  each(old("recovery"), "isDirectory", (of) =>
    each(old("recovery", of), "isFile", (copy) => together(root, old("recovery", of), now("recovery", of), [copy])),
  );
  whole(old("figures"), now("figures"));
  whole(old("trash"), path.join(".paperboat", "trash"));
}

/** Whether every name of `rel` that is there is a folder, and none a link. */
function plain(root: string, rel: string) {
  let at = root;
  for (const name of rel.split(path.sep)) {
    at = path.join(at, name);
    const stat = fs.lstatSync(at, { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) return false;
  }
  return true;
}

/** What the folder `rel` holds; nothing when it isn't there, or a link is on the way. */
function entries(root: string, rel: string): fs.Dirent[] {
  if (!plain(root, rel)) return [];
  try {
    return fs.readdirSync(path.join(root, rel), { withFileTypes: true });
  } catch {
    return [];
  }
}

/** Whether `b` is a file that holds what `a` does. */
function same(a: string, b: string) {
  try {
    return fs.lstatSync(b).isFile() && fs.readFileSync(a).equals(fs.readFileSync(b));
  } catch {
    return false;
  }
}

/** Moves `files` from the folder `from` to `to`, as one: every one is in `to` before the first leaves `from`. Where
 *  `to` has another file under one of the names, none moves. Whether they moved. */
function together(root: string, from: string, to: string, files: string[]) {
  const pairs = files.map((f) => [path.join(root, from, f), path.join(root, to, f)] as const);
  const met = ([a, b]: readonly [string, string]) =>
    !plain(root, path.relative(root, path.dirname(b))) || (fs.existsSync(b) && !same(a, b));
  if (pairs.some(met)) return false;
  for (const [a, b] of pairs) {
    fs.mkdirSync(path.dirname(b), { recursive: true });
    try {
      // a hard link never replaces, and is there whole or not at all (Paperboat's `rename_new` moves so too)
      fs.linkSync(a, b);
    } catch (e) {
      // a drive without hard links gets a copy, which never replaces either
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") writeNew(b, fs.readFileSync(a), { within: root });
    }
  }
  // still the same: a server that has the folder as a plain one may have written since
  if (!pairs.every(([a, b]) => same(a, b))) return false;
  for (const [a] of pairs) fs.rmSync(a, { force: true });
  return true;
}
