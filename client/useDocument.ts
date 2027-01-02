// The script shown, as a document: read from disk (and again as it changes there), saved over the text it was read
// with (a change from elsewhere asks first: useDraft.ts's useTheirs), saved after a pause in typing and before another
// script shows; closing it with unsaved typing asks first, as leaving the page does. What a save didn't write is kept
// for its script till one does, whatever shows meanwhile (julix#320). The saves of one file go one after the other
// (julix#324), and one made before a question about the file doesn't answer it or ask it again (julix#339). One with
// no answer for a while is said as one that failed, and nothing waits on it any longer (julix#528). While
// `paperboat share` shares the hub, the script shown is written by the share instead (useHostLive.ts).
import { dialogOpen, holdKeys, type useToasts } from "@paperboatlab/ui";
import { DocStates } from "@paperboatlab/ui/editor";
import { goneTitle } from "@paperboatlab/ui/files";
import { baseName, under } from "@paperboatlab/ui/workspace";
import { EditorView } from "@codemirror/view";
import { type RefObject, useCallback, useEffect, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { api, type Workspace } from "./api.ts";
import { toast } from "./help.ts";
import { isAway, isOtherPlace } from "./place.ts";
import { reloadScript } from "./scriptText.ts";
import { usePage } from "./state/page.tsx";
import { moveIn } from "./state/tabs.ts";
import type { Doc, useDraft, useTheirs } from "./useDraft.ts";

type Toasts = ReturnType<typeof useToasts>;
type Draft = ReturnType<typeof useDraft>;
type Theirs = ReturnType<typeof useTheirs>;

/** The shown script's copy at a share (useHostLive.ts): it is written there, not by this page. */
export type LiveFile = {
  path: string;
  /** While the page goes over to that copy or back: a save waits for it. */
  busy?: Promise<void>;
  /** Its text; undefined while the page's own still counts. */
  text(): string | undefined;
  /** Typed here and not in the file yet. */
  pending(): boolean;
  save(): Promise<boolean>;
  moved(from: string, to: string): void;
};

/** A script whose file is in the trash (`entry`) or nowhere: nothing writes it. `back` is given the file once it is read
 *  again, and what was typed meanwhile. */
export type Astray = { entry?: string; back(d: Doc, typed: string): void };

/** A save with no answer for this long is said as a failed one is: its script is not known to be written. */
const UNANSWERED = 10_000;

/** What closes and what then, asked first about `path`'s unsaved typing. */
export type Closing = { path: string; what?: string; run: () => void };

/** The folder or hub is left while a run goes, which ends with it (julix#586): one question for the run and, with
 *  `files`, for what is unsaved. */
export type Leaving = { stops: true; files: boolean; run: () => void };

/** A file the server won't read as text (415): the document that stands for it. */
const notText = (path: string, e: unknown): Doc | null =>
  (e as { status?: number }).status === 415 ? { path, text: "", hash: "", notText: true } : null;

/** The editor on the page (CodeMirror's view), for the Edit menu. */
export const editorView = () => {
  const el = document.querySelector<HTMLElement>(".ed .cm-editor");
  return el ? EditorView.findFromDOM(el) : null;
};

/** How long what is typed after New script's Enter is held at most, and how long a script that is made may take to
 *  show before it is let go: as Malachite's New file. */
const HOLD_MS = 90_000,
  SHOW_MS = 20_000;

/** What is typed from New script's name on is held till the new script shows (the kit's holdKeys): till then the page
 *  has the script before it, which would take it (paperboat-ui#1031). With Vim's or Helix's keys (not `plain`) the words
 *  would be commands, and are dropped. */
export function holdTyping(plain: boolean) {
  const release = holdKeys({ ms: HOLD_MS });
  return {
    /** No script is coming: dropped. */
    drop: () => release(false),
    /** It is on the page: its editor takes the focus and the words, unless a dialog is open or had them meanwhile. */
    take() {
      const v = editorView();
      // a script just made: its cursor goes on the first empty line under the comment, so what is typed next doesn't
      // land in front of it
      if (v && v.state.doc.lines > 1) {
        const d = v.state.doc;
        let n = 2;
        while (n < d.lines && d.line(n).text !== "") n++;
        v.dispatch({ selection: { anchor: d.line(n).from } });
      }
      if (release.taken || dialogOpen()) return release(false);
      v?.focus();
      release(plain);
    },
  };
}
export type Typing = ReturnType<typeof holdTyping>;

/** `focusWhenShown(path, typing)`: the script just made takes the focus, and what was typed, once it is the one
 *  `shown`. Another script asked for first: it isn't waited for any more. */
export function useFocusWhenShown(current: string | null, shown: string | undefined) {
  const next = useRef<{ path: string; typing: Typing; late: ReturnType<typeof setTimeout> } | null>(null);
  const over = useCallback(() => {
    const was = next.current;
    next.current = null;
    clearTimeout(was?.late);
    return was?.typing;
  }, []);
  useEffect(() => {
    if (shown !== undefined && next.current?.path === shown) over()?.take();
  }, [shown, over]);
  useEffect(() => {
    if (current !== null && next.current && next.current.path !== current) over()?.drop();
  }, [current, over]);
  return useCallback(
    (path: string, typing: Typing) => {
      over()?.drop();
      next.current = { path, typing, late: setTimeout(typing.drop, SHOW_MS) };
    },
    [over],
  );
}

/** What the document needs of the window: the script's typing (useDraft), a change on disk waiting (useTheirs),
 *  the Unsaved question, the toasts. */
export type DocumentOf = Pick<Draft, "draft" | "draftRef" | "putDraft" | "typedAt" | "draftOf"> &
  Pick<Theirs, "theirs" | "setTheirs" | "asking" | "askedAt" | "asked"> & {
    ws: Workspace | null;
    readOnly: boolean;
    live: RefObject<LiveFile | null>;
    currentRef: RefObject<string | null>;
    closing: Closing | Leaving | null;
    setClosing: (c: Closing | null) => void;
    show: Toasts["show"];
    fail: Toasts["fail"];
  };

export function useDocument(o: DocumentOf) {
  const {
    ws,
    readOnly,
    live,
    currentRef,
    draft,
    draftRef,
    putDraft,
    typedAt,
    draftOf,
    theirs,
    setTheirs,
    asking,
    askedAt,
    asked,
    closing,
    setClosing,
    show,
    fail,
  } = o;
  const { state: page, dispatch } = usePage();
  const { current } = page.tabs;
  const [doc, setDoc] = useState<Doc | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  // the editor on the shown script: a new one for another script, the same one while the share renames it (moved)
  const editor = useRef({ path: "", key: 0 });
  if (doc && doc.path !== editor.current.path) editor.current = { path: doc.path, key: editor.current.key + 1 };
  // our own text on disk, not a change from elsewhere: a save's still on its way (its change may come back, or two
  // saves cross, autosave and :w), or the last one through (an outside write of that text loses nothing of theirs).
  // Each file's own: what was saved into one says nothing about another (julix#340)
  const sending = useRef<{ p: string; text: string }[]>([]),
    saved = useRef(new Map<string, string>());
  const ours = (p: string, t: string) =>
    t === saved.current.get(p) || sending.current.some((s) => s.p === p && s.text === t);
  // Reads of a script's file, numbered as they are asked. An answer is used only if the page has had nothing newer of the
  // script since: a later read's answer, a save it sent, the share's copy. An older text put over one of those loses words
  const reads = useRef(0),
    freshFrom = useRef(new Map<string, number>()); // a script: the first of its reads whose answer may still be used
  const newer = (p: string, from = reads.current + 1) => void freshFrom.current.set(p, from);
  /** A read of `p` is asked now: what says, when it is answered, whether the answer may be used. */
  const reading = (p: string) => {
    const n = ++reads.current;
    return () => {
      if (currentRef.current !== p || n < (freshFrom.current.get(p) ?? 0)) return false;
      newer(p, n);
      return true;
    };
  };
  /** How many times `p` has been asked about: a save made before a later question is out of date. */
  const questions = (p: string) => asked.current.get(p)?.times ?? 0;
  const unsaved = useRef(new Map<string, number>()); // a file that failed to save: its toast, till a save goes through
  // why the last save of a file didn't write it, for whoever asked to save all before closing the window
  const whys = useRef(new Map<string, string>());
  const notSaved = (p: string, error: string) => {
    whys.current.set(p, error);
    const words = toast("julix.msg.save-failed", { name: baseName(p), error });
    unsaved.current.set(p, show({ id: unsaved.current.get(p), ...words }));
  };
  /** `p` is written: what was said of a save that didn't is taken back. */
  const isSaved = (p: string) => {
    const id = unsaved.current.get(p);
    if (id === undefined) return;
    unsaved.current.delete(p);
    show({ id, ...toast("julix.msg.saved", { name: baseName(p) }) });
  };
  /** Says so when `turn`, a save of `p`, has had no answer for a while, and calls `late`. The request is not given up:
   *  its answer decides when it comes. */
  const awaited = (p: string, turn: Promise<unknown>, late?: () => void) => {
    const timer = setTimeout(() => {
      notSaved(p, "no answer from Julix yet");
      late?.();
    }, UNANSWERED);
    const answered = () => clearTimeout(timer);
    turn.then(answered, answered);
  };
  // the window's kept editor states (paperboat-ui#205): a script's undo, cursor and scroll while another shows
  const [docStates] = useState(() => new DocStates());
  // a file's writes on their way: the next one waits for them, so a request held back can't land over newer text
  const writes = useRef(new Map<string, Promise<unknown>>());
  const inTurn = useCallback(<T>(p: string, write: (waited: boolean) => Promise<T>) => {
    const before = writes.current.get(p);
    const turn = before
      ? before.then(
          () => write(true),
          () => write(true),
        )
      : write(false);
    writes.current.set(p, turn);
    const done = () => void (writes.current.get(p) === turn && writes.current.delete(p));
    turn.then(done, done);
    return turn;
  }, []);
  // typing of the scripts not shown that isn't on disk, with the text it was typed over: a save on its way, or failed
  const left = useRef(new Map<string, { text: string; base: Doc }>());
  const [leftNow, redraw] = useReducer((n: number) => n + 1, 0);
  const keepLeft = useCallback((p: string, k: { text: string; base: Doc } | null) => {
    if (k) left.current.set(p, k);
    else if (!left.current.delete(p)) return;
    redraw();
  }, []);
  // their tabs never go to make room for another
  // biome-ignore lint/correctness/useExhaustiveDependencies: leftNow says `left` changed
  useEffect(() => dispatch({ type: "tabs/held", paths: [...left.current.keys()] }), [leftNow, dispatch]);
  // scripts whose file went to the trash, or nowhere, while the hub was shared (useHostLive.ts): nothing of them is
  // written till the file is read again, and `back` puts what was typed meanwhile into it
  const astray = useRef(new Map<string, Astray>());
  const lose = (p: string, a: Astray) => {
    astray.current.set(p, a);
    redraw();
  };
  const found = useCallback((p: string) => {
    const a = astray.current.get(p);
    if (a && astray.current.delete(p)) redraw();
    return a;
  }, []);
  /** The script the draft is of: for a moment after another shows, not the shown one. */
  const drafted = () => (draftRef.current === null ? null : draftOf.current);
  const liveAt = (p: string) => (live.current?.path === p ? live.current : undefined);
  /** Whether the script has typing that isn't on disk, shown or not: its tab's dot. */
  const unsavedAt = (p: string) => left.current.has(p) || drafted() === p || !!liveAt(p)?.pending();
  const unsavedPaths = () => {
    const d = drafted(),
      at = live.current?.pending() ? live.current.path : null;
    return [...new Set([d, at, ...left.current.keys()].filter((p): p is string => p !== null))];
  };
  /** What is typed in `p`, else its text as read; "" for a script that is neither typed in nor shown. */
  const textOf = (p: string) =>
    (drafted() === p ? draftRef.current : null) ??
    liveAt(p)?.text() ??
    left.current.get(p)?.text ??
    (docRef.current?.path === p ? docRef.current.text : "");
  /** The text on disk shown: a new file mounts with it; the one that shows takes it in place
   *  as one step Ctrl Z takes back, and it isn't unsaved typing. */
  const fromDisk = useCallback(
    (d: Doc) => {
      const v = editorView(),
        same = docRef.current?.path === d.path;
      setDoc(d);
      if (same && v) reloadScript(v, d.text);
      putDraft(null);
    },
    [putDraft],
  );
  /** The open script changed on disk: read again, and drawn again only when it differs from what the editor shows
   *  (our own save comes back as a change: the editor stays as it is, its undo and cursor too). With unsaved changes
   *  here, a change from elsewhere (another editor, git, a script) asks first: autosave would write over it. */
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list (setters, dispatch, refs) is stable or read when it runs; the list is what rebuilds it
  const reread = useCallback(
    (p: string) => {
      if (liveAt(p)) return; // the share has the change, or is asked for what it is
      const used = reading(p);
      api.file(p).then(
        (d) => {
          if (!used()) return;
          const away = found(p);
          if (away && draftRef.current !== null) return away.back(d, draftRef.current);
          if (draftRef.current === null) {
            // answered before the script's first read: it is shown from this one, and that one's answer isn't used
            const doc = docRef.current;
            if (doc?.path !== p || doc.left || doc.notText || doc.text !== d.text) fromDisk(d);
            // the same text in a file that was away meanwhile (trashed, then restored): known again
            else if (!doc.hash) {
              docRef.current = d;
              setDoc(d);
            }
            return;
          }
          if (d.text === draftRef.current) {
            putDraft(null);
            setDoc((o) => (o && o.path === p ? { ...o, text: d.text, hash: d.hash } : o));
          } else if (d.text !== docRef.current?.text && !ours(p, d.text)) setTheirs(d); // not our own save coming back
        },
        // it isn't text any more: its tab says so. Unsaved typing stays; a save of it is refused and says why
        (e) => {
          const d = notText(p, e);
          if (d && used() && draftRef.current === null) setDoc(d);
        },
      );
    },
    [putDraft, setTheirs, fromDisk, found],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list (setters, dispatch, refs) is stable or read when it runs; the list is what rebuilds it
  const load = useCallback(
    (p: string | null) => {
      setTheirs(null);
      if (!p) {
        setDoc(null);
        return;
      }
      if (!p.startsWith("@")) api.opened(p).catch(() => {}); // first in recent.json
      const at = liveAt(p);
      if (at && !at.busy) return; // renamed while it is shown: the editor is on the share's copy
      const k = left.current.get(p);
      if (k) {
        keepLeft(p, null);
        setDoc(k.base);
        draftOf.current = p;
        putDraft(k.text);
      }
      // unsaved typing stays; the disk is only compared with it (a change from elsewhere asks)
      if (draftRef.current !== null && draftOf.current === p) return reread(p);
      const used = reading(p);
      api.file(p).then(
        (d) => {
          if (!used()) return;
          found(p);
          fromDisk(d);
        },
        (e) => {
          const d = notText(p, e);
          if (used()) setDoc(d); // asked for and left since: what shows is another script's text, and it stays
          if (!d && !astray.current.has(p)) fail(e); // the line over a trashed script says it
        },
      );
    },
    [fail, fromDisk, reread, keepLeft, putDraft, found],
  );
  /** Writes `text` over the text it was typed over (the server checks). `since`: `questions(p)` when it was made. */
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list (setters, dispatch, refs) is stable or read when it runs; the list is what rebuilds it
  const write = useCallback(
    async (p: string, text: string, since: number) => {
      whys.current.delete(p);
      if (readOnly) {
        show(toast("julix.msg.example-no-save", { name: baseName(p) }));
        return false;
      }
      const changed = () => whys.current.set(p, toast("julix.msg.changed-on-disk", { path: baseName(p) }).title);
      if (p === currentRef.current && asking()) {
        changed();
        return false; // the page asks which stays first
      }
      if (isAway() || gone.current) return false; // kept here till this window's folder or hub is open again, or let go
      const away = astray.current.get(p);
      if (away) {
        whys.current.set(p, goneTitle(!!away.entry));
        return false; // kept here till the file is back
      }
      // asked since this save was made: the same text on disk is not asked about again, whatever the answer was
      const ask = (d: Doc) => {
        changed();
        const again = questions(p) !== since && asked.current.get(p)?.hash === d.hash;
        if (currentRef.current === p && !again) setTheirs(d);
      };
      const sent = { p, text };
      try {
        sending.current.push(sent);
        const d0 = docRef.current,
          put = (base?: string) => {
            newer(p);
            return api.save(p, text, base);
          };
        const { hash } =
          (await put(d0?.path === p ? d0.hash : left.current.get(p)?.base.hash)
            .catch(async (e) => {
              if ((e as { status?: number }).status !== 409 || isOtherPlace(e)) throw e;
              // the file holds something else than it was read with: one of our own saves got there first, or a change from elsewhere
              const d = await api.file(p);
              if (!ours(p, d.text)) {
                // nothing to ask when the editor already shows that text (a reload that got there first)
                const shown = draftRef.current === null && docRef.current?.text === d.text;
                if (!shown) ask(d);
                return null;
              }
              return put(d.hash);
            })
            .finally(() => sending.current.splice(sending.current.indexOf(sent), 1))) ?? {};
        if (hash === undefined) return false;
        saved.current.set(p, text);
        // asked about since: something else came over this text on disk, so it isn't saved, and the answer decides
        if (questions(p) !== since) return false;
        const k = left.current.get(p);
        if (k) keepLeft(p, k.text === text ? null : { text: k.text, base: { path: p, text, hash } });
        if (p === currentRef.current && draftRef.current === text) putDraft(null);
        // at once, not only when drawn: a save that waited for this one starts before that, typed over this text
        if (docRef.current?.path === p) docRef.current = { ...docRef.current, text, hash };
        setDoc((d) => (d && d.path === p ? { ...d, text, hash } : d));
        isSaved(p);
        return true;
      } catch (e) {
        if (isOtherPlace(e)) return false; // as above: the window says so, and saves once its own is open
        // changed again, from elsewhere, while it retried: ask which stays
        if ((e as { status?: number }).status === 409) {
          api.file(p).then(ask, () => {});
          return false;
        }
        // autosave retries on the next pause; one toast per file, not one per try
        notSaved(p, String((e as Error).message ?? e));
        return false;
      }
    },
    [show, readOnly, putDraft, setTheirs, asking, keepLeft],
  );
  /** Saves `text`, after the saves of this file already on their way. One that had to wait writes what is unsaved
   *  when its turn comes, and nothing when none is (written by then, let go, or replaced by the disk's text), nor when
   *  the file has been asked about since: the answer saves or doesn't. False too when no answer comes. */
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list (refs) is read when it runs
  const save = useCallback(
    (p: string, text: string): Promise<boolean> => {
      const at = liveAt(p);
      // as this save's turn comes: the share writes it, or it is this page's again
      if (at) return at.busy ? at.busy.then(() => (unsavedAt(p) ? save(p, textOf(p)) : true)) : at.save();
      const since = questions(p);
      const turn = inTurn(p, (waited) => {
        if (!waited) return write(p, text, since);
        const now = (draftOf.current === p ? draftRef.current : null) ?? left.current.get(p)?.text;
        if (now === undefined) return Promise.resolve(true);
        return questions(p) === since ? write(p, now, since) : Promise.resolve(false);
      });
      return new Promise((done, failed) => {
        awaited(p, turn, () => done(false));
        turn.then(done, failed);
      });
    },
    [inTurn, write],
  );
  /** The script's writes on their way, done. */
  const idle = (p: string) =>
    Promise.resolve(writes.current.get(p)).then(
      () => {},
      () => {},
    );
  /** `d` is the shown script as the share's copy has it: nothing of it is this page's to save. */
  const adopt = (d: Doc) => {
    newer(d.path);
    if (currentRef.current !== d.path) return;
    keepLeft(d.path, null);
    docRef.current = d;
    setDoc(d);
    putDraft(null);
  };
  /** A script is this page's to save again: its file holds `d`, and `typed` is what isn't in it. */
  const takeBack = (d: Doc, typed: string | null) => {
    if (currentRef.current === d.path) {
      docRef.current = d;
      setDoc(d);
      draftOf.current = typed === null ? null : d.path;
      typedAt.current = Date.now();
      putDraft(typed);
      return;
    }
    keepLeft(d.path, typed === null ? null : { text: typed, base: d });
    // without a hash it isn't known what the file holds: left as unsaved, and asked about when it shows
    if (typed !== null && d.hash) void save(d.path, typed);
  };
  /** The share wrote `text` to `p`: a save over it asks nothing. */
  const wrote = (p: string, text: string) => void saved.current.set(p, text);
  /** Keep mine: what is typed was weighed against `theirs`, so it saves over that text and no other (changed once
   *  more meanwhile, it asks again). */
  const keepMine = (theirs: Doc) => {
    const text = draftRef.current;
    if (theirs.path !== currentRef.current || text === null) return;
    docRef.current = theirs;
    setDoc(theirs); // the editor shows the typing as before: only what it saves over changes
    void save(theirs.path, text);
  };
  /** Save as onto another file of the folder: written whatever is there, in that file's turn, and what was unsaved
   *  there goes with it (asked first, App.tsx). Not written, nothing of it goes. */
  const saveOnto = (p: string, text: string) => {
    const turn = inTurn(p, async () => {
      newer(p);
      await api.save(p, text);
      found(p); // made anew
      saved.current.set(p, text);
      keepLeft(p, null);
      isSaved(p);
    });
    awaited(p, turn);
    return turn;
  };
  // Discard changes, on another folder or hub than the window's (OtherPlace.tsx): nothing more of it is saved, and
  // loading the page again asks nothing
  const gone = useRef(false);
  const [letGone, setLetGone] = useState(false);
  const letGo = () => {
    gone.current = true;
    flushSync(() => setLetGone(true)); // at once: the page is loaded next, and nothing may ask about that
  };
  // save what is typed after a pause (700 ms after the last key); the file is the record
  const autosave = useRef<ReturnType<typeof setTimeout>>(undefined);
  // another script shown before the one left was saved: its typing is kept apart before the next one loads, and saved
  // now (julix#135, #320)
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the script shown changes, not when save does
  useEffect(() => {
    const was = draftOf.current,
      t = draftRef.current,
      base = docRef.current;
    if (was && was !== current && t !== null && base?.path === was) {
      draftOf.current = null;
      clearTimeout(autosave.current);
      keepLeft(was, { text: t, base });
      putDraft(null);
      void save(was, t);
    }
    // the script left is held till the next one has come, for what the page says round it, but it is not the shown one
    // again till the disk answers: it showed as it was, and what was typed into it went with the answer
    setDoc((d) => (d && d.path !== current ? { ...d, left: true } : d));
    if (ws) load(current);
  }, [ws, current, load]);
  // before a script with unsaved typing closes, alone or with its folder or hub, Unsaved asks: Save, Don't save,
  // Cancel; one script at a time
  const guard = (what: string | undefined, then: () => void) => {
    const path = unsavedPaths()[0];
    if (path) setClosing({ path, what, run: () => guard(what, then) });
    else then();
  };
  const closeTabs = (paths: string[]) => {
    const path = unsavedPaths().find((p) => paths.includes(p));
    if (path) setClosing({ path, run: () => closeTabs(paths) });
    else dispatch({ type: "tabs/close", paths });
  };
  const close = (p: string) => closeTabs([p]);
  /** Don't save: the typing is let go. */
  const discard = (p: string) => {
    keepLeft(p, null);
    if (p === currentRef.current) putDraft(null);
  };
  /** Unsaved's Save: true once it is on disk; else the script shows, with why (or what changed there). */
  const saveOf = async (p: string) => {
    if (!unsavedAt(p)) return true; // written by now, by a save that was on its way: nothing of it to write
    const ok = await save(p, textOf(p));
    if (!ok && p !== currentRef.current) dispatch({ type: "tabs/open", path: p, keep: true });
    return ok;
  };
  /** Every unsaved script that is `p` or in it (all of them, without) saved, before a step moves or trashes it or
   *  the window goes to another app; false if one couldn't be. */
  const settle = async (p?: string) => {
    let all = true;
    for (const x of unsavedPaths()) if (!p || under(x, p)) all = (await saveOf(x)) && all;
    return all;
  };
  /** This window's folder or hub is open again: the script shown read again, and what wasn't saved is. */
  const resume = () => {
    const c = currentRef.current;
    if (c && draftRef.current === null) reread(c);
    for (const p of unsavedPaths()) void save(p, textOf(p));
  };
  /** A file or folder moved: unsaved typing goes with it. */
  const moved = (from: string, to: string) => {
    const at = (p: string) => moveIn(p, from, to);
    const shared = live.current?.path;
    live.current?.moved(from, to);
    // the editor on a share's copy isn't read again from its new name
    if (shared && under(shared, from) && docRef.current?.path === shared) {
      editor.current.path = at(shared);
      docRef.current = { ...docRef.current, path: at(shared) };
      setDoc(docRef.current);
    }
    for (const [p, k] of [...left.current])
      if (under(p, from)) {
        keepLeft(p, null);
        keepLeft(at(p), { text: k.text, base: { ...k.base, path: at(p) } });
      }
    const was = draftOf.current;
    if (was && draftRef.current !== null && under(was, from)) {
      draftOf.current = at(was);
      setDoc((d) => (d && d.path === was ? { ...d, path: at(was) } : d));
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list (setters, dispatch, refs) is stable or read when it runs; the list is what rebuilds it, and the listed value is a trigger
  useEffect(() => {
    if (draft === null || !current || closing || theirs) return; // not while Unsaved, or a change on disk, asks
    const tick = () => {
      const idle = Date.now() - typedAt.current;
      if (idle < 700) {
        autosave.current = setTimeout(tick, 700 - idle);
        return;
      }
      if (draftRef.current !== null && typedAt.current > askedAt.current) save(current, draftRef.current);
    };
    autosave.current = setTimeout(tick, 700);
    return () => clearTimeout(autosave.current);
  }, [draft, current, doc, save, closing, theirs]);

  // a script just made (New script › Create): the editor takes the focus once it shows it, so what is typed next goes
  // into it (the dialog that asked for the name is gone by then; the Mac QA, 2026-12-15)
  const focusWhenShown = useFocusWhenShown(current, doc && !doc.left ? doc.path : undefined);

  /** The script's text now (what is typed, else what the share's copy or the file has). */
  const textNow = () => draftRef.current ?? (doc && liveAt(doc.path)?.text()) ?? doc?.text ?? "";
  const text = draft ?? doc?.text ?? ""; // as drawn: it follows typing once it pauses
  return {
    doc,
    docRef,
    editorKey: editor.current.key,
    docStates,
    fromDisk,
    reread,
    save,
    keepMine,
    saveOnto,
    guard,
    closeTabs,
    close,
    discard,
    saveOf,
    settle,
    moved,
    unsavedAt,
    idle,
    adopt,
    takeBack,
    wrote,
    lose,
    /** What is known of a script that is in the trash or gone. */
    astray: (p: string) => astray.current.get(p),
    found,
    unsavedTexts: () => unsavedPaths().map((path) => ({ path, text: textOf(path) })),
    /** Why the last save of `p` didn't write it. */
    whyNot: (p: string) => whys.current.get(p),
    resume,
    letGo,
    letGone,
    textNow,
    text,
    focusWhenShown,
  };
}
