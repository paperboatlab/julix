// A note in a shared hub is Malachite's, so this page edits Malachite's copy of it. Each change is written on top of the
// text last read (PUT /api/note's `base`), what others typed meanwhile is merged in first, so nothing of theirs is
// written over, and their Malachite windows take the change in. Malachite's events say when to read it again. A note that
// is renamed or moved is followed to the name Malachite answers with, else by its log; one that is nowhere is looked
// for again, ever less often.
import { type ChangeSet, Text, Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { type TrashItem, tookFile } from "@paperboatlab/ui/files";
import { sha256Hex } from "@paperboatlab/ui/pbr/node";
import { type EventSocket, eventSocket } from "@paperboatlab/ui/workspace";
import { incoming } from "./noteMerge.ts";

export const isNote = (path: string) => /\.md$/i.test(path);

const MALACHITE = "../malachite/";
/** How long after the last key a change is written, and after a lost connection tried again. */
const PAUSE = 300,
  AGAIN = 2000;
/** How long until a note that is nowhere is looked for again: twice as long each time, up to the second. */
const SEEK = 1000,
  SEEK_MAX = 15000;

/** `at`: when Malachite answered, by its own clock. */
type Answer = { status: number; ok: boolean; body: unknown; at?: number };
type Note = { text: string; sealed?: boolean };
/** One request to Malachite; status 0: no answer. */
async function ask(route: string, init?: RequestInit): Promise<Answer> {
  try {
    const r = await fetch(MALACHITE + route, { ...init, signal: AbortSignal.timeout(15000) });
    const at = Date.parse(r.headers.get("date") ?? "") || undefined;
    return { status: r.status, ok: r.ok, body: await r.json().catch(() => ({})), at };
  } catch {
    return { status: 0, ok: false, body: {} };
  }
}
const why = (body: unknown, otherwise: string) => (body as { error?: string }).error ?? otherwise;

/** A note as the editor and the page see it: the part of a script's session they use (client/live.ts). */
export class NoteSession {
  state: { editor: { doc: Text }; delta: ChangeSet | null } = { editor: { doc: Text.empty }, delta: null };
  away = false;
  private sealed = false;
  private failed: string | undefined;
  /** The text as Malachite last had it, what a write is made on; undefined until it was read. */
  private held: string | undefined;
  private saved = Text.empty;
  private bom = "";
  private eol = "\n";
  /** A write that got no answer: found in the text read next, it was made. */
  private unanswered: Text | undefined;
  private turn: Promise<unknown> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped = false;
  /** Nothing is at its name: what is typed waits here till it is found, or back. */
  private absent = false;
  private heard = new Set<() => void>();
  private watched = new Set<() => void>();
  /** The view the others' changes go in (`followView`). */
  view?: () => EditorView | null;

  readonly path: string;
  /** `at`: the note's path now; `missing`: nothing is there (`moved`: the path Malachite says it has now), answered with
   *  whether it has another path now; `found`: it
   *  was read, at that time of Malachite's clock, asked for at `asked` of this page's; `replaced`: its file is another
   *  one, by a write of this page's or of somebody else's. */
  private readonly o: {
    at: () => string;
    missing: (moved?: string) => Promise<boolean>;
    found: (at: number | undefined, asked: number) => void;
    replaced: () => void;
    revoked: () => void;
  };

  constructor(path: string, o: NoteSession["o"]) {
    this.path = path;
    this.o = o;
  }

  private get doc() {
    return this.state.editor.doc;
  }
  get text() {
    return this.bom + this.doc.sliceString(0, this.doc.length, this.eol);
  }
  get pending() {
    return this.held !== undefined && !this.doc.eq(this.saved);
  }
  status() {
    const head: "saved" | "saving" | "not saved" = this.failed ? "not saved" : this.pending ? "saving" : "saved";
    return {
      joined: this.held !== undefined,
      sealed: this.sealed,
      head,
      why: this.failed ?? (this.sealed ? "Sealed: read only" : undefined),
      away: this.away,
      gone: false,
      off: false,
    };
  }
  subscribe(listener: () => void) {
    this.heard.add(listener);
    return () => void this.heard.delete(listener);
  }
  /** Called when the text changes by something other than this page's own typing. */
  watch(listener: () => void) {
    this.watched.add(listener);
    return () => void this.watched.delete(listener);
  }
  tell() {
    for (const listener of this.heard) listener();
  }

  /** The person typed. */
  edit(changes: ChangeSet) {
    this.state = { editor: { doc: changes.apply(this.doc) }, delta: null };
    this.failed = undefined;
    if (!this.absent) this.later(PAUSE);
    this.tell();
  }

  /** Reads the note again. */
  pull() {
    return this.next(async () => {
      await this.read();
    });
  }
  /** Writes what is typed. */
  save() {
    clearTimeout(this.timer);
    this.failed = undefined;
    return this.next(async () => {
      await this.write();
      return { saved: !this.pending };
    });
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private later(ms: number) {
    clearTimeout(this.timer);
    if (!this.stopped) this.timer = setTimeout(() => void this.save(), ms);
  }
  // one exchange with Malachite at a time: an answer is never older than the text it is merged into
  private next<T>(run: () => Promise<T>): Promise<T> {
    const done = this.turn.then(run).finally(() => this.tell());
    this.turn = done.catch(() => {});
    return done;
  }

  private async read(): Promise<boolean> {
    const asked = Date.now();
    const r = await ask(`api/note?path=${encodeURIComponent(this.o.at())}`);
    // a name the note no longer has is answered with the one it has now
    const { moved } = r.body as { moved?: string };
    if (r.status === 401) this.o.revoked();
    else if (r.status === 404 || (r.status === 409 && moved)) {
      if (await this.o.missing(moved)) return this.read();
      this.absent = true;
    } else if (!r.ok && r.status) this.failed = why(r.body, "Could not read it");
    if (!r.ok) return false;
    const note = r.body as Note,
      before = this.held;
    this.sealed = !!note.sealed;
    this.take(note.text);
    this.o.found(r.at, asked);
    if (this.held !== before) this.o.replaced();
    // what was typed while it was nowhere, joined with what is there now, is written like any typing
    if (this.absent && this.pending) this.later(PAUSE);
    this.absent = false;
    return true;
  }

  /** The text Malachite has now: what others changed in it goes into what is shown. */
  private take(text: string) {
    const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
    const raw = text.slice(bom.length);
    const theirs = Text.of(raw.split(/\r\n|\r|\n/));
    const first = this.held === undefined;
    if (this.unanswered && theirs.eq(this.unanswered)) this.saved = theirs;
    this.unanswered = undefined;
    this.bom = bom;
    this.eol = raw.includes("\r\n") ? "\r\n" : "\n";
    this.held = raw;
    if (!first && theirs.eq(this.saved)) return;
    // the view tells first of a caret or a letter it hasn't told of yet, as for a script
    const view = this.view?.() as (EditorView & { observer: { forceFlush(): void } }) | null | undefined;
    view?.observer.forceFlush();
    const delta = first ? null : incoming(this.saved.toString(), this.doc.toString(), theirs.toString());
    this.saved = theirs;
    if (delta?.empty) return;
    this.state = { editor: { doc: delta ? delta.apply(this.doc) : theirs }, delta };
    for (const listener of this.watched) listener();
  }

  private async write() {
    // the note is read first, so that the write is made on what is there, and nothing is written where nothing is
    for (let tries = 0; tries < 5 && this.pending; tries++) {
      if (!(await this.read()) || !this.pending) break;
      if (this.sealed) {
        this.failed = "Sealed: read only";
        return;
      }
      const sent = this.doc;
      const text = sent.sliceString(0, sent.length, this.eol);
      const r = await ask(`api/note?path=${encodeURIComponent(this.o.at())}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: this.bom + text,
          base: await sha256Hex(new TextEncoder().encode(this.held)),
        }),
      });
      if (r.status === 409) continue; // another wrote first: theirs is read and ours written on it
      if (r.ok) {
        this.saved = sent;
        this.held = text;
        this.o.replaced();
      } else if (r.status === 401) this.o.revoked();
      else if (r.status) this.failed = why(r.body, "Could not save");
      else this.unanswered = sent;
      break;
    }
    // typed meanwhile, or not written for want of an answer
    if (this.pending && !this.failed && !this.absent) this.later(this.unanswered ? AGAIN : PAUSE);
  }
}

/** A shared page's connection to a note: what client/live.ts's is for a script, without cursors. */
export function connectNote(path: string, revoked: () => void) {
  let at = path,
    trash: string | undefined,
    lost = false,
    closed = false,
    stream: EventSocket,
    retry: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  function file(to: string, entry?: string, gone = false) {
    if (to === at && entry === trash && gone === lost) return;
    at = to;
    trash = entry;
    lost = gone;
    for (const listener of listeners) listener();
  }
  let since = Number.POSITIVE_INFINITY,
    /** When the page last asked for the note and got it, by its own clock: what took it to the trash is newer. */
    had = performance.timeOrigin,
    pause = SEEK,
    seeking: ReturnType<typeof setTimeout> | undefined;
  // a hidden name isn't one a shared hub's page hears of: the note is no longer there
  const hidden = (path: string) => path.split("/").some((part) => part.startsWith("."));
  /** Its path now by Malachite's log, from the moves since it was last read at the path it had. */
  async function logged() {
    const r = await ask("api/log?limit=500");
    if (!r.ok || !Array.isArray(r.body)) return;
    let to = at,
      last = since;
    // the newest first; a line that couldn't be read has none of these
    for (const e of (r.body as { time?: string; action?: string; target?: string; details?: { from?: unknown } }[])
      .slice()
      .reverse()) {
      const time = Date.parse(e.time ?? ""),
        from = e.details?.from;
      if (e.action !== "file.moved" || !(time >= since) || !e.target || typeof from !== "string") continue;
      if (to !== from && !to.startsWith(`${from}/`)) continue; // it, or a folder it is in
      to = e.target + to.slice(from.length);
      last = time;
    }
    if (to === at || hidden(to)) return;
    since = last;
    return to;
  }
  /** Its path now by the hub's list, which knows a file that another program moved (server/shared.ts). */
  const listed = () =>
    fetch(`tree?${new URLSearchParams({ tab: at })}`)
      .then((r) => r.json())
      .then(
        (found) => found.moved?.[at] as string | undefined,
        () => undefined,
      );
  /** Nothing is at its path. Whether it has another now, which is taken; else it is in the trash, or nowhere. */
  async function missing(moved?: string) {
    const from = at;
    const said = moved && moved !== from && !hidden(moved) ? moved : undefined;
    const to = said ?? (await logged()) ?? (await listed());
    if (at !== from) return true; // this page moved it meanwhile
    if (to) {
      file(to);
      return true;
    }
    const r = await ask("api/trash");
    const entry = r.ok ? tookFile(r.body as TrashItem[], at, had) : undefined;
    if (r.ok) file(at, entry?.id, !entry);
    if (!entry) seek();
    return false;
  }
  /** Looks for it again in a while, and goes on so while it is nowhere, whatever a look is answered. */
  function seek() {
    clearTimeout(seeking);
    if (closed) return;
    const look = setTimeout(async () => {
      await session.pull();
      if (seeking === look && lost) seek();
    }, pause);
    seeking = look;
    pause = Math.min(2 * pause, SEEK_MAX);
  }
  const session = new NoteSession(path, {
    at: () => at,
    missing,
    found: (when, asked) => {
      since = when ?? Number.POSITIVE_INFINITY;
      had = asked;
      clearTimeout(seeking);
      pause = SEEK;
      file(at);
    },
    replaced: () => void fetch(`note?${new URLSearchParams({ path: at })}`).catch(() => {}),
    revoked,
  });
  function listen() {
    stream = eventSocket(`${MALACHITE}events`);
    stream.onopen = () => {
      session.away = false;
      void (session.pending ? session.save() : session.pull());
    };
    stream.onmessage = (message) => {
      const e: { type: string; changed?: string[] } = JSON.parse(message.data);
      if (e.type !== "files") return;
      // a folder that moved or went is named, not what is in it; an empty list: anything may have changed
      if (!e.changed?.length || e.changed.some((c) => at === c || at.startsWith(`${c}/`))) void session.pull();
    };
    stream.onerror = () => {
      session.away = true;
      session.tell();
      if (stream.readyState !== 2 /* closed for good */) return; // it tries again by itself
      void session.pull(); // says whether access ended
      retry = setTimeout(listen, AGAIN);
    };
  }
  listen();
  return {
    session,
    id: path,
    recovery: new Set<string>(),
    opened: path,
    get at() {
      return at;
    },
    follow: (to: string) => file(to),
    get trashed() {
      return trash;
    },
    get lost() {
      return lost;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      const off = session.subscribe(listener);
      return () => {
        listeners.delete(listener);
        off();
      };
    },
    async depart() {
      const { saved } = await session.save();
      return saved && !closed;
    },
    close() {
      closed = true;
      clearTimeout(retry);
      clearTimeout(seeking);
      stream.close();
      session.stop();
    },
  };
}

/** The editor's changes, told to the note's session; what came from others (client/scriptLink.ts) is not. */
export const noteEdits = (session: NoteSession) =>
  EditorView.updateListener.of((u) => {
    for (const tr of u.transactions) if (tr.docChanged && !tr.annotation(Transaction.remote)) session.edit(tr.changes);
  });
