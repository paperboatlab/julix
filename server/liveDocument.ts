import fs from "node:fs";
import path from "node:path";
import { ChangeSet } from "@codemirror/state";
import { diff, matchesPosition, OrderedSession, type Scope, type Batch } from "@paperboatlab/collab/core";
import { type LiveRoute, type Answer, type Adapter, STEPS } from "@paperboatlab/collab/session";
import { writeNew, writeWhole } from "@paperboatlab/ui/write-server";
import { type Folder, hashOf, nodeOf } from "./folder.ts";
import { readBoard, isBoardFile } from "../shared/boards.ts";
import { fileText, type FileText } from "@paperboatlab/collab/text";
import { BOARDS, boardAdapter, boardText, isBoard, toBoard } from "../shared/live.ts";
import { parseToml, writeBoard } from "./boardToml.ts";

type Fields = Record<string, unknown>;
export type Broadcast = (event: Fields, except?: string) => void;
const reply = (status: number, body: Fields = {}): Answer => ({ status, body });

/** Files whose live text is another app's in a hub (Malachite's notes, Simplicial's flowsheets): Julix keeps no live
 *  copy of one, so a file never has two. */
export const OTHERS = /\.(md|psf|pst)$/i;
/** The largest file, in bytes: what every change is held to. */
export const LIMIT = 8 << 20;

/** What each hub's own file named the last time it could be read. */
const named = new Map<string, string[]>();

/** The folders of the hub's own packages, in lower case: the host's computer installs them, so nobody else writes in
 *  them (Malachite's rule). `packages/`, and every folder hub.toml names, as written and where a link leads. While the
 *  file can't be read (a synced folder, a permission; an empty one is a sync client's placeholder) the last list read
 *  stands; with none, this throws and nothing of the hub is edited. */
export function packageDirs(root: string): string[] {
  let toml = "";
  try {
    toml = fs.readFileSync(path.join(root, ".paperboat", "hub.toml"), "utf8");
  } catch {
    /* told below */
  }
  if (!toml.trim()) {
    const last = named.get(root);
    if (last) return last;
    throw new Error("The hub's packages can't be told while .paperboat/hub.toml can't be read");
  }
  const real = (abs: string) => {
    try {
      return fs.realpathSync(abs);
    } catch {
      return abs;
    }
  };
  const dirs = ["packages", ...[...toml.matchAll(/path["']?\s*=\s*(["'])(.*?)\1/g)].map((m) => m[2])]
    .map((p) => path.resolve(root, p))
    .flatMap((abs) => [abs, real(abs)])
    .map((abs) => path.relative(root, abs).split(path.sep).join("/").toLowerCase())
    .filter((p) => p && !p.startsWith(".."));
  named.set(root, dirs);
  return dirs;
}

export function inPackages(file: string, packages: string[]) {
  const low = file.toLowerCase();
  return packages.some((d) => low === d || low.startsWith(`${d}/`));
}

/** Where a file of a shared hub that Julix may edit live is on disk; an Error that names the file when it may not: a
 *  file of the hub that is no link, not hidden, not another app's, in no hub of its own and none of the hub's packages;
 *  or a Board in the hub's `.paperboat/julix/boards/`. Whether it is text is seen when it is read. */
export function destination(folder: Folder, file: string, packages?: string[]) {
  const parts = file.split("/");
  // a share is always a hub's: a Board named by the place a plain folder keeps it is told where it is now
  if (file.startsWith(".julix/boards/"))
    throw new Error(`Invalid destination: ${file} is the old place of a Board; a Board is at ${BOARDS}<name>.toml`);
  const board = file.startsWith(BOARDS) && parts.length === 4 && isBoardFile(parts[3].slice(0, -5));
  if (
    parts.some((p) => !p || p === ".." || p === "." || p.includes("\\")) ||
    (isBoard(file) ? !board || !file.endsWith(".toml") : OTHERS.test(file) || parts.some((p) => p.startsWith(".")))
  )
    throw new Error(`Invalid destination: ${file}`);
  if (!board) {
    for (let i = 1; i < parts.length; i++) {
      const dir = path.join(folder.root, ...parts.slice(0, i));
      if (fs.existsSync(path.join(dir, ".paperboat", "hub.toml"))) throw new Error(`Nested hub: ${file}`);
    }
    if (inPackages(file, packages ?? packageDirs(folder.root)))
      throw new Error(`A file of the hub's packages: ${file}`);
  }
  const abs = folder.writable(file);
  if (fs.realpathSync(abs) !== abs) throw new Error(`Invalid file: ${file}`);
  const stat = fs.statSync(abs);
  if (!stat.isFile() || stat.size > LIMIT) throw new Error(`Invalid file: ${file}`);
  return abs;
}

/** What turns the live text `from` into `to`, as a step the others can apply: whole lines that differ, each less what
 *  its two forms share at its ends, so a caret stays where it was. None when `to` keeps not one line of `from`: that
 *  is another text, so pages start again from it and keep what they had not sent. */
function between(from: FileText, to: FileText) {
  const said = (s: FileText) => s.editor.doc.toString().split("\n");
  const had = new Set(said(from).filter((line) => line.trim()));
  if (had.size && !said(to).some((line) => had.has(line))) return;
  const lines = ({ editor, endings, eol }: FileText) =>
    editor.doc
      .toString()
      .split("\n")
      .map((line, i, all) => (i < all.length - 1 ? line + (endings[i] ?? eol) : line));
  const old = from.editor.doc,
    at = (line: number) => (line < old.lines ? old.line(line + 1).from : old.length);
  const changes: { from: number; to: number; insert: string }[] = [],
    breaks: [number, string][] = [];
  let grown = 0;
  for (const hunk of diff(lines(from), lines(to))) {
    const a = at(hunk.from),
      b = at(hunk.to),
      was = old.sliceString(a, b),
      now = hunk.with.map((l) => l.replace(/\r\n?|\n$/, "\n")).join("");
    let head = 0,
      tail = 0;
    while (head < was.length && head < now.length && was[head] === now[head]) head++;
    while (tail < was.length - head && tail < now.length - head && was.at(-1 - tail) === now.at(-1 - tail)) tail++;
    if (head < was.length - tail || head < now.length - tail)
      changes.push({ from: a + head, to: b - tail, insert: now.slice(head, now.length - tail) });
    // the line breaks of what came, at their places in the new text
    let pos = a + grown;
    for (const line of hunk.with) {
      const eol = /(\r\n|\r|\n)$/.exec(line)?.[0];
      pos += line.length - (eol?.length ?? 0);
      if (eol) breaks.push([pos++, eol]);
    }
    grown += now.length - was.length;
  }
  return fileText.decode({ delta: ChangeSet.of(changes, old.length).toJSON(), breaks });
}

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
  // the window a change from outside comes by; a page's window is a UUID
  const DISK: Scope = { workspace: folder.root, document: id, window: "disk", actor: "disk" };
  const order = new OrderedSession<unknown>({
    workspace: folder.root,
    document: id,
    session: crypto.randomUUID(),
    allowed: (s) => s === DISK || allowed(s),
  });
  function open<S, O>(
    adapter: Adapter<S, O>,
    read: (disk: string) => S,
    serialize: (state: S) => string,
    size: (state: S) => number,
    verify?: (state: S, disk: S) => boolean,
    change?: (from: S, to: S) => O | undefined,
  ) {
    const disk = () => {
      const now = nodeOf(destination(folder, at));
      // a new file at a trashed one's place is another document
      if (trashed && now !== node) throw new Error("Trashed");
      const text = folder.read(at);
      node = now;
      return text;
    };
    let raw = disk(),
      state = read(raw),
      written = 0,
      sequence = 0;
    const head = () => ({
      path: at,
      session: order.id,
      epoch: order.epoch,
      version: order.version,
      sequence,
      saved: written === order.version,
      ...(written !== order.version && { why: "Write failed. Retry Save or download a copy." }),
    });
    const snapshot = () => ({ ...head(), text: adapter.write(state) });
    // A recovery is a separate, content-addressed copy, never a successful save.
    function keep(text: string) {
      const copy = path.join(folder.data, "recovery", hashOf(at), hashOf(text) + (path.extname(at) || ".txt"));
      const content = serialize(adapter.read(text));
      try {
        writeNew(copy, content, { within: folder.root });
      } catch {
        if (fs.realpathSync(copy) !== copy) throw new Error("Recovery unavailable");
      }
      return fs.readFileSync(copy, "utf8") === content;
    }
    // A change from outside (another app's save, a run, the host's editor) is a change like anybody's: it goes to
    // everyone as a step, and what they are typing stays.
    function fold(next: string) {
      const op = written === order.version ? change?.(state, read(next)) : undefined;
      if (op === undefined) return false;
      const steps = [adapter.encode(op)],
        applied = adapter.apply(state, op, "peer");
      if (serialize(applied) !== next) return false; // more than lines changed (a byte order mark)
      const result = order.submit(DISK, { ...order.position, steps }, () => {
        state = applied;
        return true;
      });
      if (result.kind !== "accepted") return false;
      emit({ type: "live-steps", ...head(), from: result.from, steps });
      raw = next;
      written = order.version;
      sequence++;
      emit({ type: "live-saved", ...head() });
      return true;
    }
    function refresh() {
      const next = disk();
      if (next === raw || fold(next)) return;
      if (written !== order.version && !keep(adapter.write(state))) throw new Error("Recovery unavailable");
      state = read(next);
      raw = next;
      order.reset();
      written = 0;
      emit({ type: "live-resync", ...snapshot() });
    }
    function persist() {
      if (written === order.version) return;
      try {
        const text = serialize(state),
          abs = destination(folder, at);
        writeWhole(abs, text, {
          within: folder.root,
          check: () => {
            if (disk() !== raw) throw new Error("Replaced");
          },
        });
        raw = text;
        const stored = disk();
        if (stored !== text || (verify && !verify(state, read(stored)))) throw new Error("Replaced during write");
        written = order.version;
      } catch {
        try {
          keep(adapter.write(state));
        } catch {
          /* Keep the draft in memory and leave Save available. */
        }
      }
      sequence++;
      emit({ type: written === order.version ? "live-saved" : "live-held", ...head() });
    }
    function handle(scope: Scope, route: LiveRoute, b: Fields): Answer {
      if (!order.permits(scope)) return reply(403);
      if (route === "leave" && !b.flush) return reply(200);
      try {
        if (route === "keep" && typeof b.text === "string") return reply(200, { kept: keep(b.text) });
        refresh();
      } catch {
        return reply(409, { busy: true });
      }
      if (route === "join") return reply(200, { ...snapshot(), receipt: order.receipt(scope) });
      if (b.session !== order.id) return reply(409);
      if (route === "save" || route === "leave") {
        if (!matchesPosition(order.position, b)) return reply(409);
        persist();
        return reply(200, head());
      }
      if (route !== "steps" || !Array.isArray(b.steps) || b.steps.length > STEPS) return reply(400);
      let result: ReturnType<typeof order.submit>;
      try {
        result = order.submit(scope, b as Batch<unknown>, (steps) => {
          const ops = steps.map((v) => adapter.decode(v));
          const next = adapter.applyBatch
            ? adapter.applyBatch(state, ops, "peer")
            : ops.reduce((s, o) => adapter.apply(s, o, "peer"), state);
          const text = serialize(next);
          if (text.includes("\0") || Buffer.byteLength(text) > 8 << 20 || Buffer.from(text).toString() !== text)
            throw new RangeError();
          state = next;
          return true;
        });
      } catch {
        return reply(422);
      }
      switch (result.kind) {
        case "accepted":
          emit({ type: "live-steps", ...head(), from: result.from, steps: b.steps }, scope.window);
          persist();
          return reply(200, { ...order.position, version: result.version });
        case "duplicate":
        case "current":
          return reply(200, { ...order.position, version: result.version });
        case "behind":
          return reply(409, result);
        case "resync":
          return reply(409, { resync: true, ...snapshot() });
        default:
          return reply(409);
      }
    }
    /** The file is at `to` now: renamed, moved, or back from the trash. What waited to be written is written. */
    function moved(to: string) {
      at = to;
      trashed = undefined;
      node = nodeOf(folder.resolve(to));
      refresh();
      if (written !== order.version) return persist();
      sequence++;
      emit({ type: "live-saved", ...head() });
    }
    /** The file went to the trash, as `entry`: nothing is written until it is back. */
    function trash(entry: string) {
      trashed = entry;
      sequence++;
      emit({ type: "live-held", ...head(), why: "Moved to the trash" });
    }
    return {
      id,
      order,
      handle,
      refresh,
      head,
      moved,
      trash,
      at: () => at,
      node: () => node,
      trashed: () => trashed,
      size: () => size(state),
      content: () => serialize(state),
    };
  }
  return isBoard(file)
    ? open(
        boardAdapter,
        (raw) => boardAdapter.read(boardText(readBoard(parseToml(raw)))),
        (s) => writeBoard(toBoard(s)),
        () => 0,
      )
    : open(
        fileText,
        fileText.read,
        fileText.write,
        (s) => s.editor.doc.length,
        (state, stored) =>
          state.bom === stored.bom &&
          state.editor.doc.eq(stored.editor.doc) &&
          fileText.write(stored) === fileText.write(state),
        between,
      );
}
