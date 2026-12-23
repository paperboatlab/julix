// A note in a shared hub is Malachite's, so this page edits Malachite's copy of it. Each change is written on top of the
// text last read (PUT /api/note's `base`), what others typed meanwhile is merged in first, so nothing of theirs is
// written over, and their Malachite windows take the change in. Malachite's events say when to read it again.
import { ChangeSet, Text, Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { diff, type Hunk } from "@paperboatlab/collab/core";
import { sha256Hex } from "@paperboatlab/ui/pbr";

export const isNote = (path: string) => /\.md$/i.test(path);

const MALACHITE = "../malachite/";
/** How long after the last key a change is written, and after a lost connection tried again. */
const PAUSE = 300,
  AGAIN = 2000;

type Answer = { status: number; ok: boolean; body: unknown };
type Note = { text: string; sealed?: boolean };
/** One request to Malachite; status 0: no answer. */
async function ask(route: string, init?: RequestInit): Promise<Answer> {
  try {
    const r = await fetch(MALACHITE + route, { ...init, signal: AbortSignal.timeout(15000) });
    return { status: r.status, ok: r.ok, body: await r.json().catch(() => ({})) };
  } catch {
    return { status: 0, ok: false, body: {} };
  }
}
const why = (body: unknown, otherwise: string) => (body as { error?: string }).error ?? otherwise;

/** What to change in `mine` for it to have what `theirs` did to `base`; a change both made is taken once. */
export function incoming(base: string, mine: string, theirs: string): ChangeSet {
  const from = base.split("");
  const ours = diff(from, mine.split(""));
  const both = (t: Hunk<string>) =>
    ours.some((o) => o.from === t.from && o.to === t.to && o.with.join("") === t.with.join(""));
  const set = (hunks: Hunk<string>[]) =>
    ChangeSet.of(
      hunks.map((h) => ({ from: h.from, to: h.to, insert: h.with.join("") })),
      base.length,
    );
  // theirs was written first: where both typed at one spot, theirs comes before
  return set(diff(from, theirs.split("")).filter((t) => !both(t))).map(set(ours), true);
}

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
  private heard = new Set<() => void>();
  private watched = new Set<() => void>();

  readonly path: string;
  /** `at`: the note's path now; `missing`: nothing is there; `found`: it was read; `written`: a write was made. */
  private readonly o: {
    at: () => string;
    missing: () => Promise<void>;
    found: () => void;
    written: () => void;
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
    this.later(PAUSE);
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

  private async read() {
    const r = await ask(`api/note?path=${encodeURIComponent(this.o.at())}`);
    if (r.status === 401) this.o.revoked();
    else if (r.status === 404) await this.o.missing();
    else if (!r.ok && r.status) this.failed = why(r.body, "Could not read it");
    if (!r.ok) return false;
    const note = r.body as Note;
    this.sealed = !!note.sealed;
    this.take(note.text);
    this.o.found();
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
        this.o.written();
      } else if (r.status === 401) this.o.revoked();
      else if (r.status) this.failed = why(r.body, "Could not save");
      else this.unanswered = sent;
      break;
    }
    // typed meanwhile, or not written for want of an answer
    if (this.pending && !this.failed) this.later(this.unanswered ? AGAIN : PAUSE);
  }
}

/** A shared page's connection to a note: what client/live.ts's is for a script, without cursors. */
export function connectNote(path: string, revoked: () => void) {
  let at = path,
    trash: string | undefined,
    lost = false,
    closed = false,
    stream: EventSource,
    retry: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  function file(to: string, entry?: string, gone = false) {
    if (to === at && entry === trash && gone === lost) return;
    at = to;
    trash = entry;
    lost = gone;
    for (const listener of listeners) listener();
  }
  // moved: the hub's list knows the name it has now (server/shared.ts); else it is in the trash, or gone
  async function missing() {
    const moved = await fetch(`tree?${new URLSearchParams({ tab: at })}`)
      .then((r) => r.json())
      .then(
        (found) => found.moved?.[at] as string | undefined,
        () => undefined,
      );
    if (moved) {
      file(moved);
      return void session.pull();
    }
    const r = await ask("api/trash");
    if (!r.ok) return;
    const entry = (r.body as { id: string; path: string }[]).find((e) => at === e.path || at.startsWith(`${e.path}/`));
    file(at, entry?.id, !entry);
  }
  const session = new NoteSession(path, {
    at: () => at,
    missing,
    found: () => file(at),
    written: () => void fetch(`note?${new URLSearchParams({ path: at })}`).catch(() => {}),
    revoked,
  });
  function listen() {
    stream = new EventSource(`${MALACHITE}events`);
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
      if (stream.readyState !== EventSource.CLOSED) return; // it tries again by itself
      void session.pull(); // says whether access ended
      retry = setTimeout(listen, AGAIN);
    };
  }
  listen();
  return {
    session,
    id: path,
    recovery: new Set<string>(),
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
