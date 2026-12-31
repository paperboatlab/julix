// Which file each live copy of a shared hub is on. The copies and the windows on them are serveLive's
// (@paperboatlab/collab/serve), which knows a file by its path. Whoever renames, moves, trashes or deletes the file
// (another app, a run, the host's editor) is found out here, and the copy goes with it.
import type { Scope } from "@paperboatlab/collab/core";
import type { serveLive } from "@paperboatlab/collab/serve";
import { type Folder, nodeOf } from "./folder.ts";
import { type Broadcast, destination, liveDocument } from "./liveDocument.ts";

/** A live copy. `id` tells it apart from a later one of the same file. */
export type Live = ReturnType<typeof liveDocument> & { id: symbol };
type Copies = Pick<ReturnType<typeof serveLive>, "moved" | "trashed" | "restored" | "deleted" | "window">;
type Say = (event: object) => void;
/** What a window was last on, for when it comes back after being away: `path` is the name it joined by, `at` where the
 *  file was. */
type Was = { session: string; path: string; at: string; node: string; copy: symbol };
/** How many windows are remembered. */
const WINDOWS = 2000;
/** How long to wait before the hub is searched again for a file that wasn't found. */
const AGAIN = 5000;
const within = (at: string, of: string) => at === of || at.startsWith(`${of}/`);

export function openFiles(
  folder: Folder,
  live: Copies,
  /** Which file each path of the hub has had, for a path a page still names after its file went. */
  seen: {
    saw(path: string, node: string): void;
    nodeAt(path: string): string | undefined;
    renamed(from: string, to: string): void;
  },
) {
  // the copies by where their files are, and those set aside while in the trash, by entry: `from` is what went
  const copies = new Map<string, Live>();
  const trash = new Map<string, { from: string; docs: Live[] }>();
  const windows = new Map<string, Was>();
  const streams = new Map<string, { session: string; say: Say }>();
  const missed = new WeakMap<Live, number>(),
    sought = new WeakMap<Live, number>(),
    seeking = new WeakSet<Live>(),
    lost = new WeakSet<Live>();
  const node = (rel: string) => {
    try {
      return nodeOf(folder.resolve(rel));
    } catch {
      return "";
    }
  };
  /** The trash entry that has the file `is`, which was at `at`. */
  const inTrash = (at: string, is: string) =>
    folder.trashed().find((e) => within(at, e.path) && nodeOf(folder.inTrash(e.id, at)) === is);
  /** The windows that are on a copy, each with the name it calls its file. */
  function pages() {
    return [...streams].flatMap(([id, { session, say }]) => {
      const now = live.window(id, () => ({ session, name: "", color: 0 }));
      if ("refused" in now || !now.path || !now.document) return [];
      return [{ id, say, path: now.path, doc: now.document as Live }];
    });
  }
  const pagesOn = (doc: Live) => pages().filter((w) => w.doc === doc);
  /** These windows hear where their file is, each under the name it had when they were asked for. */
  function tell(windows: ReturnType<typeof pages>, at: string | undefined, more?: object) {
    // `lost` is said either way
    for (const { say, path } of windows) say({ type: "file", path, at: at ?? path, lost: false, ...more });
  }
  function move(from: string, to: string) {
    destination(folder, to);
    const doc = copies.get(from);
    const there = doc ? pagesOn(doc) : [];
    live.moved(from, to); // the copy's own `moved` is called
    tell(there, to);
  }
  function lose(doc: Live) {
    sought.set(doc, Date.now());
    if (lost.has(doc)) return;
    lost.add(doc);
    tell(pagesOn(doc), undefined, { lost: true });
  }
  function setAside(entry: string, from: string) {
    const gone = [...copies].filter(([at]) => within(at, from));
    const there = gone.flatMap(([, doc]) => pagesOn(doc));
    for (const [at] of gone) copies.delete(at);
    trash.set(entry, { from, docs: gone.map(([, doc]) => doc) });
    live.trashed(from, entry);
    for (const { say, path } of there) say({ type: "live-held", path, why: "Moved to the trash" });
    tell(there, undefined, { trash: entry });
  }
  /** What went to the trash as `entry` is at `to` now. */
  function restore(entry: string, to: string) {
    const held = trash.get(entry);
    if (!held) return;
    trash.delete(entry);
    const there = held.docs.map((doc) => ({ doc, windows: pagesOn(doc) }));
    live.restored(entry, to);
    for (const { doc, windows } of there) tell(windows, doc.at());
  }
  async function follow(doc: Live) {
    if (seeking.has(doc) || Date.now() - (sought.get(doc) ?? 0) < AGAIN) return;
    seeking.add(doc);
    const from = doc.at(),
      is = doc.node();
    try {
      const to = await folder.find(is);
      // settled meanwhile
      if (copies.get(from) !== doc || node(from) === is) return;
      if (to && !copies.has(to)) return move(from, to);
      const entry = inTrash(from, is);
      if (entry) setAside(entry.id, entry.path);
      else lose(doc);
    } catch {
      lose(doc);
    } finally {
      seeking.delete(doc);
    }
  }
  return {
    /** The live copy of `path`, as serveLive opens it: it looks where its file is each time it is read again. */
    open(path: string, allowed: (s: Scope) => boolean, emit: Broadcast): Live {
      const doc = liveDocument(folder, path, allowed, emit, seen.saw);
      const opened: Live = {
        ...doc,
        id: Symbol(),
        handle: (scope, route, body) =>
          route === "join" && lost.has(opened)
            ? { status: 409, body: { busy: true, lost: true } }
            : doc.handle(scope, route, body),
        refresh() {
          const at = doc.at();
          if (node(at)) {
            missed.delete(opened);
            doc.refresh();
            // a file at its place again
            if (lost.delete(opened)) tell(pagesOn(opened), undefined);
            return;
          }
          // gone at two looks: an editor that saves by renaming leaves the place empty for a moment
          const looks = (missed.get(opened) ?? 0) + 1;
          missed.set(opened, looks);
          if (looks > 1) void follow(opened);
          if (lost.has(opened)) throw new Error("File unavailable");
        },
        moved(to) {
          const from = doc.at();
          if (copies.get(from) === opened) copies.delete(from);
          copies.set(to, opened);
          missed.delete(opened);
          lost.delete(opened);
          if (from !== to) seen.renamed(from, to);
          doc.moved(to);
        },
      };
      copies.set(path, opened);
      return opened;
    },
    /** A window's event stream is open; what it returns is called once it closes. */
    listening(window: string, session: string, say: Say) {
      const stream = { session, say };
      streams.set(window, stream);
      return () => void (streams.get(window) === stream && streams.delete(window));
    },
    /** Before a window joins `path`: a copy that belongs there by its file is brought there first. Where the window's
     *  file is, when it is not at that name any more: `at`, or the trash entry that has it. */
    async locate(
      window: string,
      session: string,
      path: unknown,
    ): Promise<{ at: string } | { trash: string } | undefined> {
      if (typeof path !== "string") return;
      const is = node(path);
      const was = windows.get(window);
      const mine = was?.session === session && (was.path === path || was.at === path) ? was : undefined;
      if (mine) {
        // the copy it was on, while that is open: wherever it is now
        for (const [at, doc] of copies) if (doc.id === mine.copy) return at === path ? undefined : { at };
        for (const [entry, { docs }] of trash) {
          const held = docs.find((doc) => doc.id === mine.copy);
          // at its own name with no new file there, serveLive holds the window with the copy
          if (held) return is || held.at() !== path ? { trash: entry } : undefined;
        }
      }
      // else the file it was on; one new to a path with no file (a tab behind the one shown) by what was last there
      const known = mine?.node ?? (is ? undefined : seen.nodeAt(path));
      if (known && is !== known) {
        const to = await folder.find(known);
        if (to && to !== path) {
          if (copies.get(path)?.node() === known && !copies.has(to)) move(path, to);
          return { at: to };
        }
        const entry = inTrash(path, known);
        if (entry) return { trash: entry.id };
      }
      // renamed a moment ago and opened by its new name, or back from the trash: the copy it has, not a second one
      if (!is || copies.has(path)) return;
      const moved = [...copies].find(([at, doc]) => doc.node() === is && !node(at));
      if (moved)
        try {
          return void move(moved[0], path);
        } catch {
          return; // nothing Julix edits there: serveLive finds no file to open
        }
      const back = [...trash].find(([, held]) => held.docs.some((doc) => doc.at() === path && doc.node() === is));
      if (back) restore(back[0], back[1].from);
    },
    /** A window is on `doc`, having joined `path`. */
    joined(window: string, session: string, path: string, doc: Live) {
      windows.delete(window);
      windows.set(window, { session, path, at: doc.at(), node: doc.node(), copy: doc.id });
      for (const oldest of windows.keys()) {
        if (windows.size <= WINDOWS) break;
        windows.delete(oldest);
      }
    },
    /** Each second: the copies serveLive has let go are forgotten, and what is in the trash is looked at, whether it has
     *  come back or is gone for good. */
    async sweep() {
      const held = new Set<Live>();
      for (const { id, doc } of pages()) {
        held.add(doc);
        const was = windows.get(id);
        if (was?.copy === doc.id) Object.assign(was, { at: doc.at(), node: doc.node() });
      }
      // serveLive keeps a copy while a window is on it or something of it is not written
      for (const [at, doc] of copies) {
        if (held.has(doc) || !doc.head().saved) continue;
        // as it was last written: a save gives a file another identity than the one last listed
        seen.saw(at, doc.node());
        copies.delete(at);
      }
      for (const [entry, { from, docs }] of trash) {
        // one that fails leaves the others to be looked at, and the sharing goes on
        try {
          const [doc] = docs;
          if (!doc) {
            trash.delete(entry);
            continue;
          }
          const at = doc.at(),
            is = doc.node();
          const still = () => {
            try {
              return nodeOf(folder.inTrash(entry, at)) === is;
            } catch {
              return false;
            }
          };
          if (node(at) === is)
            restore(entry, from); // back where it was
          else if (!still() && !seeking.has(doc)) {
            seeking.add(doc);
            const to = await folder.find(is).catch(() => undefined);
            seeking.delete(doc);
            if (!trash.has(entry) || still()) continue;
            const below = at.slice(from.length);
            if (to?.endsWith(below)) restore(entry, to.slice(0, to.length - below.length));
            else if (to)
              restore(entry, from); // moved out of what came back: followed from there
            else {
              trash.delete(entry);
              live.deleted(entry);
            }
          }
        } catch (e) {
          console.error(`julix: trash: ${(e as Error).message}`);
        }
      }
    },
  };
}
