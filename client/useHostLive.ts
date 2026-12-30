// The host's script while `paperboat share` shares the open hub. A file has one live copy, at the share: the script
// shown joins it (server/hostShare.ts passes the requests on), the editor sends what is typed there and takes what the
// others type, and the share writes the file. When the share ends, or the script is left, the page saves it itself
// again. No word goes missing either way: what is typed by then goes into the next copy, and where both changed the
// same lines the page asks, as for any change on disk. A script whose file goes to the trash, or nowhere, is written by
// nobody: its text stays under a line with Restore, and goes into the file once that is read again (useDocument.ts).
import { ChangeSet, type EditorState, Transaction } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { FileTextSession, fileTextHistory, followView } from "@paperboatlab/collab/client";
import { merge3 } from "@paperboatlab/collab/merge";
import { mergeSpec } from "@paperboatlab/collab/merge/view";
import { fileText } from "@paperboatlab/collab/text";
import { peerLayer } from "@paperboatlab/ui/editor/peers";
import { mediaOf, tookFile } from "@paperboatlab/ui/files";
import { type RefObject, useCallback, useEffect, useReducer, useRef, useState } from "react";
import { api } from "./api.ts";
import { NOT_RESTORED, saveAnswered } from "./guest.tsx";
import { connect, type Via } from "./live.ts";
import { placeHeaders, placeQuery } from "./place.ts";
import { editorText } from "./scriptText.ts";
import { shareSlot, toShare } from "./shareSlot.ts";
import type { LiveFile, useDocument } from "./useDocument.ts";
import type { Doc } from "./useDraft.ts";

/** A file's text as an editor has it: its lines ending in "\n", without a byte order mark. */
const lines = (text: string) => editorText(text).replace(/\r\n?/g, "\n");
/** The lines of `text` as a file that holds `as` would have them: with its line endings and byte order mark. */
function asFile(text: string, as: string) {
  const file = fileText.read(as),
    { doc } = file.editor,
    changes = mergeSpec(file.editor, text, false)?.changes;
  return fileText.write(changes ? fileText.apply(file, ChangeSet.of(changes, doc.length), "local") : file);
}

/** The newest of `texts`, this window's and the newest first, that `has` holds, with whatever else came into it since
 *  `from`: `from` for none. */
const newest = (texts: string[], from: string, has: string) =>
  texts.find((t) => {
    const merged = merge3(from, t, has);
    return !merged.clashes && merged.text === has;
  }) ?? from;

/** The trash entry that took the file at `path` since `had`, when this window had it: an older one of that name is
 *  another file's. */
const trashEntry = (path: string, had: number) =>
  api.trashed().then(
    (t) => tookFile(t.list, path, had)?.id,
    () => undefined,
  );

/** A session that knows what the file holds: the share says when it has written. */
class HostSession extends FileTextSession {
  /** The text the file was last known to hold. */
  file?: string;
  protected set(meta: Parameters<FileTextSession["set"]>[0]) {
    super.set(meta);
    // not before the join: the two are alike then too, and the text is empty
    if (this.live.version >= 0 && this.live.written === this.live.version) this.file = this.prefix(0);
  }
  /** What the share may hold of this page's or have written last, the newest first: with each of the changes it hasn't
   *  confirmed, what it has confirmed (not written where the file went just then), then what it said it wrote. */
  sent() {
    const waiting = this.live.unconfirmed.length;
    return [
      ...Array.from({ length: waiting + 1 }, (_, i) => this.prefix(waiting - i)),
      ...(this.file === undefined ? [] : [this.file]),
    ].map(lines);
  }
}

const HOST: Via = {
  url: (route, query) => `/api/live/${route}?${new URLSearchParams(query)}${placeQuery()}`,
  headers: placeHeaders,
  // 404: the share has no live copy of this file (a package's, a hub within the hub, not text)
  open: (options) => new HostSession({ ...options, refusal: (a) => (a.status === 404 ? "off" : undefined) }),
};

/** Whether the share may have a live copy of `path`: it has none of another app's file, a hidden one or a picture. The
 *  rest it says when asked. */
const mayBeLive = (path: string) =>
  !path.startsWith("@") &&
  !path.split("/").some((part) => part.startsWith(".")) &&
  !/\.(md|psf|pst)$/i.test(path) &&
  mediaOf(path) !== "image";

/** The DOM's last typing told to the editor now. */
const flush = (view: EditorView) => (view as unknown as { observer: { forceFlush(): void } }).observer.forceFlush();

type Link = {
  path: string;
  share: number;
  /** When the window last knew the file was at `path`, by its own clock. */
  had: number;
  c?: ReturnType<typeof connect>;
  /** The editor that shows the share's copy. */
  view?: EditorView;
  unfollow?: () => void;
  /** The editor was handed to the share's copy. */
  ready: boolean;
  asking?: boolean;
  /** The saves that wait for that go on. */
  done: () => void;
  stop: (() => void)[];
};

/** Why a script's live copy is left: the share is over, another script shows, the share stopped hearing this page,
 *  it has no copy of this file, the file is in the trash or gone, or the two have to be asked about. */
type Why = "over" | "left" | "lost" | "refused" | "gone" | "ask";

export function useHostLive(o: {
  /** The script's copy at the share, for the document (useDocument.ts). */
  file: RefObject<LiveFile | null>;
  /** The share of the open hub (server/hostShare.ts): 0 for none. */
  share: number;
  /** A hub of the user's, open as this page's. */
  on: boolean;
  current: string | null;
  currentRef: RefObject<string | null>;
  docs: ReturnType<typeof useDocument>;
  draftRef: RefObject<string | null>;
  theirs: Doc | null;
  held: RefObject<Doc | null>;
  setTheirs: (d: Doc | null) => void;
  /** Somebody else renamed the shown script. */
  renamed: (from: string, to: string) => void;
}) {
  const latest = useRef(o);
  latest.current = o;
  const link = useRef<Link | null>(null),
    editor = useRef<EditorView | null>(null);
  const [view, setView] = useState<EditorView | null>(null);
  /** The script's editor, as it mounts and goes (Code.tsx). */
  const onEditor = useCallback((v: EditorView | null) => {
    editor.current = v;
    setView(v);
  }, []);
  const leaving = useRef(new Set<string>()),
    /** What the share may hold of a script it was left on, till the editor is on its copy again. */
    before = useRef(new Map<string, string[]>()),
    refused = useRef(""),
    /** A script whose file was in the trash or gone: asked for again once it is read again. */
    away = useRef("");
  /** Why Restore didn't. */
  const [failed, setFailed] = useState("");
  const [turn, again] = useReducer((n: number) => n + 1, 0);
  const [, redraw] = useReducer((n: number) => n + 1, 0);

  /** Where the page is, for the list of who is on the hub in any app. */
  function tell(l: Link, gone = false) {
    if (!l.c) return;
    const body = new URLSearchParams({ app: "julix", window: l.c.id, path: l.path });
    if (gone) body.set("leave", "1");
    void fetch("/api/live/workspace", { method: "POST", headers: placeHeaders(), body, keepalive: true }).catch(
      () => {},
    );
  }

  function fileOf(l: Link, busy?: Promise<void>): LiveFile {
    return {
      get path() {
        return l.path;
      },
      busy,
      text: () => (l.ready && !busy ? l.c?.session.text : undefined),
      pending() {
        const session = l.c?.session as HostSession | undefined;
        if (!l.ready || !session) return false;
        if (busy) return session.pending || session.text !== session.file;
        const { head } = session.status();
        return session.pending || head === "not saved" || head === "not sent";
      },
      async save() {
        const session = l.c?.session;
        if (!session) return false;
        const r = await saveAnswered(session);
        return !!r.movedOn || (r.saved && !session.pending);
      },
      moved(from, to) {
        if (l.path !== from && !l.path.startsWith(`${from}/`)) return;
        l.path = to + l.path.slice(from.length);
        l.had = Date.now();
        l.c?.follow(l.path);
      },
    };
  }

  /** The editor shows the share's copy from now on, sends it what is typed and takes what others type. */
  function follow(l: Link, v: EditorView) {
    const c = l.c as NonNullable<Link["c"]>,
      session = c.session;
    const away = [Transaction.remote.of(true), Transaction.addToHistory.of(false)];
    v.dispatch({
      changes: mergeSpec(v.state, session.state.editor.doc.toString(), false)?.changes,
      effects: shareSlot.reconfigure([
        toShare.of(true),
        peerLayer(session, c.socket, () => {}), // the others' carets, by name
        fileTextHistory(session),
      ]),
      annotations: away,
    });
    l.view = v;
    l.unfollow = followView(
      session,
      () => v,
      // the editor is out of step: it takes the whole copy
      () => {
        const whole = { from: 0, to: v.state.doc.length, insert: session.state.editor.doc };
        v.dispatch({ changes: whole, annotations: away, filter: false });
      },
    );
  }

  /** What is typed from now on is the page's own. */
  function unfollow(l: Link) {
    const v = l.view;
    if (!v) return;
    const shown = v.dom.isConnected;
    if (shown) flush(v);
    l.unfollow?.();
    l.view = undefined;
    if (shown) v.dispatch({ effects: shareSlot.reconfigure([]) });
  }

  /** Both changed the same lines before the editor was on the share's copy: asked, as for any change on disk. */
  function ask(l: Link) {
    if (l.asking) return;
    l.asking = true;
    api.file(l.path).then(
      (d) => {
        if (link.current !== l) return;
        end(l, "ask");
        if (latest.current.currentRef.current === d.path) latest.current.setTheirs(d);
      },
      () => end(l, "refused"),
    );
  }

  /** The join is answered: the editor goes over to the share's copy, with what it had typed. */
  function take(l: Link) {
    const v = editor.current,
      c = l.c,
      doc = latest.current.docs.docRef.current;
    if (link.current !== l || l.ready || !c || !v || doc?.path !== l.path || !c.session.status().joined) return;
    const session = c.session as HostSession;
    flush(v);
    if (session.status().head === "saved") session.file = session.text;
    const theirs = session.state.editor,
      held = theirs.doc.toString();
    // the copy may hold letters of this window's that the file never got: they aren't somebody else's
    const base = newest(before.current.get(l.path) ?? [], lines(doc.text), held);
    const merged = merge3(base, v.state.doc.toString(), held);
    if (merged.clashes) return ask(l);
    before.current.delete(l.path);
    const changes = mergeSpec(theirs as EditorState, merged.text, false)?.changes;
    if (changes) session.editBatch([ChangeSet.of(changes, theirs.doc.length)]);
    l.ready = true;
    follow(l, v);
    const adopt = () => latest.current.docs.adopt({ path: l.path, text: session.text, hash: "" });
    adopt();
    l.done();
    latest.current.file.current = fileOf(l);
    // drawn once typing pauses, as a draft is (the cells, the lines)
    let drawn: ReturnType<typeof setTimeout> | undefined;
    const unwatch = session.watch(() => {
      clearTimeout(drawn);
      drawn = setTimeout(adopt, 300);
    });
    tell(l);
    const beat = setInterval(() => tell(l), 5000);
    l.stop.push(() => {
      unwatch();
      clearTimeout(drawn);
      clearInterval(beat);
      tell(l, true);
    });
    redraw();
  }

  /** Something of the live copy changed: its status, its file. */
  function heard(l: Link) {
    const c = l.c;
    if (link.current !== l || !c) return;
    const s = c.session.status();
    if (s.off || s.gone) return end(l, "refused");
    if (c.trashed || c.lost) return end(l, "gone");
    if (!l.ready) {
      if (s.joined) queueMicrotask(() => take(l));
      return;
    }
    if (c.at !== l.path) {
      l.had = Date.now();
      const from = l.path,
        to = c.at;
      latest.current.docs.docStates.rename(from, to); // the editor stays, under the new name
      latest.current.docs.moved(from, to);
      latest.current.renamed(from, to);
    }
    redraw();
  }

  async function start(path: string, share: number) {
    let done = () => {};
    const busy = new Promise<void>((resolve) => {
      done = resolve;
    });
    const l: Link = { path, share, had: Date.now(), ready: false, done, stop: [] };
    link.current = l;
    latest.current.file.current = fileOf(l, busy);
    await latest.current.docs.idle(path); // its writes on their way are through: the share reads them
    if (link.current !== l) return;
    const c = connect(l.path, () => end(l, "lost"), undefined, HOST);
    l.c = c;
    l.stop.push(c.subscribe(() => heard(l)));
    const late = setTimeout(() => l.ready || end(l, "refused"), 15_000);
    l.stop.push(() => clearTimeout(late));
  }

  function end(l: Link, why: Why) {
    if (link.current !== l) return;
    link.current = null;
    for (const stop of l.stop.splice(0)) stop();
    const key = `${l.share}:${l.path}`;
    if (why === "refused" || why === "lost" || why === "gone") refused.current = key;
    if (why === "gone") away.current = key;
    if (why === "lost")
      setTimeout(() => {
        if (refused.current !== key) return;
        refused.current = "";
        again();
      }, 3000);
    const c = l.c,
      { file } = latest.current;
    if (!l.ready || !c) {
      file.current = null;
      l.done();
      c?.close();
      again();
      return;
    }
    const v = l.view;
    unfollow(l);
    leaving.current.add(l.path);
    let done = () => {};
    const busy = new Promise<void>((resolve) => {
      done = resolve;
    });
    const facade = fileOf(l, busy);
    file.current = facade;
    void back(l, c, why, v).finally(() => {
      if (file.current === facade) file.current = null;
      leaving.current.delete(l.path);
      done();
      c.close();
      again();
    });
  }

  /** The script is this page's to save again: what was typed and isn't in the file is its draft. */
  async function back(l: Link, c: NonNullable<Link["c"]>, why: Why, v: EditorView | undefined) {
    const session = c.session as HostSession;
    // left for another script: what waits goes to the share first, which writes it
    if (why === "left" && (await c.depart())) return;
    const read = await api.file(l.path).catch((e: { status?: number }) => e.status);
    const d = typeof read === "object" ? read : undefined;
    before.current.set(l.path, session.sent());
    // no file at this name any more: what the share said of it counts, and the trash is asked when it said nothing
    const missing = !d && (read === 404 || !!c.trashed || c.lost);
    const entry = missing && !c.lost ? (c.trashed ?? (await trashEntry(l.path, l.had))) : undefined;
    const o = latest.current,
      here = o.currentRef.current === l.path,
      shown = here ? editor.current : null;
    let mine = shown && shown === v ? shown.state.doc.toString() : lines(session.text);
    // shown again in another editor, and typed in since
    const typed = o.draftRef.current;
    if (here && shown !== v && typed !== null)
      mine = merge3(lines(o.docs.docRef.current?.text ?? ""), lines(typed), mine).text;
    if (d) return putBack(l, session, d, mine, shown);
    // it can't be read now (it is in the trash, or another folder is open): what it held is what was typed over
    const held = session.file ?? session.text,
      now = asFile(mine, held);
    // nothing of a missing file is written: it goes into the file once that is read again
    if (missing)
      o.docs.lose(l.path, {
        entry,
        back: (file, typed) => putBack(l, session, file, lines(typed), editor.current),
      });
    o.docs.wrote(l.path, held);
    o.docs.takeBack({ path: l.path, text: held, hash: "" }, now === held ? null : now);
  }

  /** The file holds `d`: what the page has, `mine`, goes into it, and is asked about where both changed the same lines. */
  function putBack(l: Link, session: HostSession, d: Doc, mine: string, shown: EditorView | null) {
    const o = latest.current,
      here = o.currentRef.current === l.path;
    const disk = lines(d.text),
      written = lines(session.file ?? d.text);
    const merged = merge3(newest(session.sent(), written, disk), mine, disk);
    if (merged.clashes) {
      // another script's asks when it shows: its file isn't what its draft was typed over
      o.docs.takeBack(here ? d : { path: l.path, text: written, hash: "" }, asFile(mine, d.text));
      if (here) o.setTheirs(d);
      return;
    }
    const spec = shown && mergeSpec(shown.state, merged.text, false);
    if (shown && spec) shown.dispatch(spec);
    o.docs.takeBack(d, merged.text === disk ? null : asFile(merged.text, d.text));
  }

  // another script, and one the share had no copy of is asked for again when it shows again
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the script shown changes
  useEffect(() => {
    refused.current = "";
    setFailed("");
  }, [o.current]);
  const doc = o.docs.doc;
  // restored, or made again: the page has read it
  useEffect(() => {
    if (!doc?.hash || !away.current) return;
    if (refused.current === away.current) {
      refused.current = "";
      again();
    }
    away.current = "";
  }, [doc?.hash]);
  const want =
    o.on &&
    o.share > 0 &&
    o.current !== null &&
    mayBeLive(o.current) &&
    // a file in the trash or gone has nothing to join
    !o.docs.astray(o.current) &&
    doc?.path === o.current &&
    !doc.left &&
    !doc.notText &&
    !o.theirs &&
    !o.held.current;
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list is read when it runs
  useEffect(() => {
    const l = link.current;
    if (l && (!o.on || l.share !== o.share)) end(l, "over");
    else if (l && l.path !== o.current) end(l, "left");
    if (!link.current && want && o.current !== null) {
      if (!leaving.current.has(o.current) && refused.current !== `${o.share}:${o.current}`)
        void start(o.current, o.share);
    }
  }, [o.on, o.share, o.current, want, turn]);
  // the editor came or went (another view of the window, a rename): it takes the copy the page is on
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list is read when it runs
  useEffect(() => {
    const l = link.current;
    if (!l?.c) return;
    if (l.view && l.view !== view) unfollow(l);
    if (!view) return;
    if (!l.ready) take(l);
    else if (l.view !== view) follow(l, view);
  }, [view, turn]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: listens once
  useEffect(() => {
    const gone = () => void (link.current?.ready && tell(link.current, true));
    window.addEventListener("pagehide", gone);
    return () => window.removeEventListener("pagehide", gone);
  }, []);

  const astray = o.current ? o.docs.astray(o.current) : undefined;
  const entry = astray?.entry;
  return {
    onEditor,
    /** The live copy the editor is on. */
    connection: link.current?.ready ? link.current.c : undefined,
    /** The shown script is in the trash or gone: what the line over it says instead of that, and what Restore does
     *  while the trash has it. */
    astray: astray && {
      why: failed,
      onRestore: entry
        ? () => {
            setFailed("");
            api.restore(entry).then(
              () => o.current && o.docs.reread(o.current),
              () => setFailed(NOT_RESTORED),
            );
          }
        : undefined,
    },
  };
}
