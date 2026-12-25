import fs from "node:fs";
import path from "node:path";
import { ChangeSet } from "@codemirror/state";
import { common, diff, matchesPosition, OrderedSession, type Scope, type Batch } from "@paperboatlab/collab/core";
import { unfit } from "@paperboatlab/collab/file";
import { type Hold, held } from "@paperboatlab/collab/hold";
import { inPackages, packageDirs } from "@paperboatlab/collab/hub";
import { type LiveRoute, type Answer, type Adapter, STEPS } from "@paperboatlab/collab/session";
import { writeNew, writeWhole } from "@paperboatlab/ui/write-server";
import { type Folder, hashOf, nodeOf } from "./folder.ts";
import { fileText, type FileText } from "@paperboatlab/collab/text";

type Fields = Record<string, unknown>;
export type Broadcast = (event: Fields, except?: string) => void;
const reply = (status: number, body: Fields = {}): Answer => ({ status, body });

/** Files whose live text is another app's in a hub (Malachite's notes, Simplicial's flowsheets): Julix keeps no live
 *  copy of one, so a file never has two. The share may name more (`Folder.leave`: `mo`, Articula's where it is shared). */
const OTHERS = ["md", "psf", "pst"];
/** Whether `file` is another app's in this hub. */
export const others = (folder: Folder, file: string) =>
  [...OTHERS, ...folder.leave].includes(path.extname(file).slice(1).toLowerCase());
/** The largest file, in bytes: what every change is held to. */
export const LIMIT = 8 << 20;

/** A path as this system tells files apart: a Mac's and Windows's disks take `A` and `a` for one name. */
const named = (file: string) => {
  const name = file.normalize("NFC");
  return process.platform === "linux" ? name : name.toLowerCase();
};

/** Where a file of a shared hub that Julix may edit live is on disk; an Error that names the file when it may not: a
 *  file of the hub that is no link, not hidden, not another app's, in no hub of its own and none of the hub's packages.
 *  Whether it is text is seen when it is read. */
export function destination(folder: Folder, file: string, packages?: string[]) {
  const parts = file.split("/");
  if (parts.some((p) => !p || p.startsWith(".") || p.includes("\\")) || others(folder, file))
    throw new Error(`Invalid destination: ${file}`);
  for (let i = 1; i < parts.length; i++) {
    const dir = path.join(folder.root, ...parts.slice(0, i));
    if (fs.existsSync(path.join(dir, ".paperboat", "hub.toml"))) throw new Error(`Nested hub: ${file}`);
  }
  if (inPackages(file, packages ?? packageDirs(folder.root))) throw new Error(`A file of the hub's packages: ${file}`);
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
    const { head, tail } = common(was, now);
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

/** A byte order mark has no meaning inside a file. When it comes first, it would be read as the file's own: it goes. */
function tidy({ bom, editor: { doc } }: FileText) {
  const marks = bom ? 0 : (/^\uFEFF*/.exec(doc.line(1).text)?.[0].length ?? 0);
  return marks ? ChangeSet.of({ from: 0, to: marks }, doc.length) : undefined;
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
    tidy?: (state: S) => O | undefined,
  ) {
    const disk = () => {
      const now = nodeOf(destination(folder, at));
      // a new file at a trashed one's place is another document
      if (trashed && now !== node) throw new Error("Trashed");
      // the file that was read is the one at this path, which no link leads to
      const text = folder.read(at, (is) => {
        if (named(is) !== named(at)) throw new Error(`Invalid file: ${at}`);
      });
      node = now;
      return text;
    };
    let raw = disk(),
      state = read(raw),
      written = 0,
      sequence = 0,
      holding: Hold | undefined, // while `whileHeld` runs what may write
      // the file as it last came from outside, and the lines of the live text that weren't in it: those typed here
      outside = raw;
    const typed = new Set<string>();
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
    /** Runs `work` with the file held, from reading it to writing it: the host's own window writes it too, and neither
     *  takes back what the other wrote. */
    function whileHeld<T>(work: () => T): T {
      let abs: string;
      try {
        abs = destination(folder, at);
      } catch {
        return work(); // gone, or not one to edit: `work` says so
      }
      return held(abs, (hold) => {
        holding = hold;
        try {
          return work();
        } finally {
          holding = undefined;
        }
      });
    }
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
    /** A change by none of the windows goes to everyone as a step. */
    function step(op: O, applied = adapter.apply(state, op, "peer")) {
      const steps = [adapter.encode(op)];
      const result = order.submit(DISK, { ...order.position, steps }, () => {
        state = applied;
        return true;
      });
      if (result.kind !== "accepted") return false;
      emit({ type: "live-steps", ...head(), from: result.from, steps });
      return true;
    }
    // A change from outside (another app's save, a run, the host's editor) is a change like anybody's: what people are
    // typing stays.
    function fold(next: string) {
      const op = written === order.version ? change?.(state, read(next)) : undefined;
      if (op === undefined) return false;
      const applied = adapter.apply(state, op, "peer");
      if (serialize(applied) !== next) return false; // more than lines changed (a byte order mark)
      if (!step(op, applied)) return false;
      raw = next;
      written = order.version;
      sequence++;
      emit({ type: "live-saved", ...head() });
      return true;
    }
    /** Whether `next` is without a line that was typed here: a program saving what it had read before it was. The rule
     *  of liveFile in @paperboatlab/collab/file, until Julix uses that itself (paperboat-collab#43). */
    function drops(next: string) {
      const had = new Set(outside.split("\n")),
        will = new Set(next.split("\n")),
        now = serialize(state).split("\n");
      for (const line of now) if (!had.has(line)) typed.add(line);
      return now.some((line) => typed.has(line) && !will.has(line));
    }
    function refresh() {
      const next = disk();
      if (next === raw) return;
      // nothing typed leaves without a copy: neither a draft the file doesn't have, nor a line this change drops
      const dropped = drops(next);
      if ((written !== order.version || dropped) && !keep(adapter.write(state)))
        throw new Error("Recovery unavailable");
      outside = next;
      if (fold(next)) return;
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
            holding?.keep();
            if (disk() !== raw) throw new Error("Replaced");
            if (holding?.stands() === false) throw new Error("Held by another program");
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
      const writes = route === "steps" || route === "save" || route === "leave";
      return writes ? whileHeld(() => answer(scope, route, b)) : answer(scope, route, b);
    }
    function answer(scope: Scope, route: LiveRoute, b: Fields): Answer {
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
      let result: ReturnType<typeof order.submit>, why: string | undefined;
      try {
        result = order.submit(scope, b as Batch<unknown>, (steps) => {
          const ops = steps.map((v) => adapter.decode(v));
          const next = adapter.applyBatch
            ? adapter.applyBatch(state, ops, "peer")
            : ops.reduce((s, o) => adapter.apply(s, o, "peer"), state);
          const text = serialize(next);
          why = unfit(text);
          if (why) throw new RangeError(why);
          state = next;
          return true;
        });
      } catch {
        return reply(422, { why });
      }
      switch (result.kind) {
        case "accepted": {
          emit({ type: "live-steps", ...head(), from: result.from, steps: b.steps }, scope.window);
          const extra = tidy?.(state);
          if (extra !== undefined) step(extra);
          persist();
          return reply(200, { ...order.position, version: result.version });
        }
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
      whileHeld(() => {
        refresh();
        if (written !== order.version) return persist();
        sequence++;
        emit({ type: "live-saved", ...head() });
      });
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
  return open(
    fileText,
    fileText.read,
    fileText.write,
    (s) => s.editor.doc.length,
    (state, stored) =>
      state.bom === stored.bom &&
      state.editor.doc.eq(stored.editor.doc) &&
      fileText.write(stored) === fileText.write(state),
    between,
    tidy,
  );
}
