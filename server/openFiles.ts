// The live documents of a shared hub, each kept on its file: whoever renames, moves or trashes the file (another app,
// a run, the host's editor), the document goes with it, and so do the windows on it.
import { type Folder, nodeOf } from "./folder.ts";
import { destination, type liveDocument } from "./liveDocument.ts";

export type Live = ReturnType<typeof liveDocument>;
/** What a window was last on, kept while it is away. `path`: what it calls its document; `at`: where the file was. */
type Was = { session: string; path: string; id: string; at: string; node: string; trash?: string };
/** How many windows are remembered. */
const WINDOWS = 2000;
/** How long to wait before the hub is searched again for a file that wasn't found. */
const AGAIN = 5000;

export function openFiles(
  folder: Folder,
  create: (at: string) => Live,
  /** The document's file is elsewhere than at `from` now, in the trash, nowhere (`lost`), or found again. */
  moved: (doc: Live, from: string) => void,
  unavailable: (doc: Live) => void,
  /** Which file each path of the hub has had, for a path a page still names after its file went. */
  seen: { saw(path: string, node: string): void; nodeAt(path: string): string | undefined },
) {
  // by where their files are; a trashed one by a key no path can be, so a new file of its name is another document
  const documents = new Map<string, Live>();
  const key = (doc: Live) => (doc.trashed() ? `\0${doc.id}` : doc.at());
  const live = (id: string) => [...documents.values()].find((d) => d.id === id);
  const windows = new Map<string, Was>();
  const missed = new WeakMap<Live, number>(),
    sought = new WeakMap<Live, number>(),
    seeking = new WeakSet<Live>(),
    gone = new WeakSet<Live>();
  /** Its file is neither in the hub nor in the trash: nothing of it is written, and its windows are told once. */
  function lose(doc: Live) {
    sought.set(doc, Date.now());
    if (!gone.has(doc)) {
      gone.add(doc);
      moved(doc, doc.at());
    }
    unavailable(doc);
  }
  const node = (rel: string) => {
    try {
      return nodeOf(folder.resolve(rel));
    } catch {
      return "";
    }
  };
  /** The trash entry that has the file `file` names, which was at `at`. */
  const inTrash = (at: string, file: string) =>
    folder
      .trashed()
      .find((e) => (at === e.path || at.startsWith(`${e.path}/`)) && nodeOf(folder.inTrash(e.id, at)) === file)?.id;
  function remember(doc: Live) {
    for (const was of windows.values()) if (was.id === doc.id) Object.assign(was, { at: doc.at(), node: doc.node() });
  }
  function move(doc: Live, to: string) {
    const from = doc.at();
    destination(folder, to);
    documents.delete(key(doc));
    documents.set(to, doc);
    try {
      doc.moved(to);
    } finally {
      // the windows are told even when the file can't be read at its new place
      gone.delete(doc);
      remember(doc);
      moved(doc, from);
    }
  }
  async function follow(doc: Live) {
    if (seeking.has(doc) || Date.now() - (sought.get(doc) ?? 0) < AGAIN) return;
    seeking.add(doc);
    try {
      const from = doc.at(),
        file = doc.node();
      const to = await folder.find(file);
      // settled meanwhile
      if (documents.get(key(doc)) !== doc || node(from) === file) return;
      if (to && !documents.has(to)) return move(doc, to);
      const entry = inTrash(from, file);
      if (!entry) return lose(doc);
      if (doc.trashed() === entry) return;
      documents.delete(key(doc));
      doc.trash(entry);
      documents.set(key(doc), doc);
      gone.delete(doc);
      moved(doc, from);
    } catch {
      lose(doc);
    } finally {
      seeking.delete(doc);
    }
  }
  function check(doc: Live) {
    const at = doc.at(),
      entry = doc.trashed();
    if (entry) {
      if (node(at) === doc.node())
        move(doc, at); // back where it was
      else if (nodeOf(folder.inTrash(entry, at)) !== doc.node()) void follow(doc);
      return;
    }
    if (node(at)) {
      missed.delete(doc);
      doc.refresh();
      // a file at its place again
      if (gone.delete(doc)) moved(doc, at);
      return;
    }
    // gone at two looks: an editor that saves by renaming leaves the place empty for a moment
    const looks = (missed.get(doc) ?? 0) + 1;
    missed.set(doc, looks);
    if (looks > 1) void follow(doc);
  }
  return {
    /** Whether the document's file is nowhere to be found. */
    lost: (doc: Live) => gone.has(doc),
    /** Where a window's file went while nothing of it was open here; asked before it joins again. */
    async locate(window: string, session: string, path: unknown) {
      let was = windows.get(window);
      if (was?.session !== session || was.path !== path) {
        // a window new to a path with no file: a tab behind the one shown, chosen after its file went
        const file = typeof path === "string" && !node(path) && seen.nodeAt(path);
        if (!file) return;
        was = { session, path, id: "", at: path, node: file };
        windows.set(window, was);
      }
      if (live(was.id)) return;
      was.trash = undefined;
      if (node(was.at) === was.node) return;
      const to = await folder.find(was.node);
      if (to) was.at = to;
      else if (!node(was.at)) was.trash = inTrash(was.at, was.node);
    },
    /** The document a window means by `path`: the one it has (`current`) or had, wherever its file is now. The trash
     *  entry instead when nothing of a trashed file is open; undefined when there is nothing to open. */
    join(window: string, session: string, path: string, current?: Live): { doc: Live } | { trash: string } | undefined {
      const was = windows.get(window),
        mine = was?.session === session && was.path === path ? was : undefined;
      let doc = current ?? (mine && live(mine.id));
      if (!doc) {
        if (mine?.trash) return { trash: mine.trash };
        const at = mine?.at ?? path,
          file = node(at);
        doc = documents.get(at);
        // a file renamed a moment ago, opened by its new name, or back from the trash a moment ago: the document it
        // has, not a second one
        if (!doc && file) {
          const moved = [...documents.values()].find(
            (d) => d.node() === file && (d.trashed() ? d.at() === at : !node(d.at())),
          );
          if (moved)
            try {
              move(moved, at);
              doc = moved;
            } catch {
              return; // nothing Julix edits there
            }
        }
        if (!doc) {
          try {
            doc = create(at);
          } catch {
            return;
          }
          documents.set(at, doc);
        }
      }
      windows.delete(window);
      windows.set(window, { session, path, id: doc.id, at: doc.at(), node: doc.node() });
      for (const oldest of windows.keys()) {
        if (windows.size <= WINDOWS) break;
        windows.delete(oldest);
      }
      return { doc };
    },
    /** Each second: the documents somebody is on are read again or followed, the others let go once written. */
    sweep(active: ReadonlySet<Live>) {
      for (const [at, doc] of [...documents]) {
        if (active.has(doc)) {
          try {
            check(doc);
          } catch {
            unavailable(doc);
          }
        } else if (doc.head().saved || doc.trashed()) {
          remember(doc);
          // as it was last written: a save gives a file another identity than the one last listed
          if (!doc.trashed()) seen.saw(doc.at(), doc.node());
          documents.delete(at);
        }
      }
    },
  };
}
