import { editorView } from "./useDocument.ts";
import {
  AccessEnded,
  addRecent,
  parseRecent,
  recentFor,
  recentMenu,
  sharedHubPage,
  under,
  useSharedHub,
} from "@paperboatlab/ui/workspace";
import { useMemo, useEffect, useEffectEvent, useRef, useState } from "react";
import {
  AskDialog,
  Banner,
  download,
  DraftKeys,
  Key,
  LiveStatus,
  writeStored,
  type Ask,
  type Command,
} from "@paperboatlab/ui";
import { GoneBanner } from "@paperboatlab/ui/files";
import { goneBy } from "@paperboatlab/ui/hub";
import { addToHub, events, exampleToHub } from "./api.ts";
import type { Doc } from "./useDraft.ts";
import type { Entry, Workspace } from "./api.ts";
import { connect, type Connection } from "./live.ts";
import { connectNote, isNote } from "./noteLive.ts";
import { usePage } from "./state/page.tsx";
import { tabsReducer } from "./state/tabs.ts";
import { initialGuestPath, openable } from "./guestInput.ts";
import { say } from "../shared/messages.ts";
import { HELP } from "./help.ts";

/** The shared hub as the server lists it: its tree, the files of it Julix edits live, and its notes. */
export type Listing = { tree: Entry[]; live: string[]; notes: string[] };
/** Who this page is in the hub; `execute`: the host lets them run code, as the page opened; `host`: they are the host. */
export type Access = Listing & { actor?: string; name: string; execute: boolean; host?: boolean };
const NEEDS_PERMISSION = say("julix.msg.run-not-allowed").title;
/** The files of this hub opened in this browser, the newest first: Open recent, and what an address without a name opens. */
const RECENT = () => `julix.recent:${location.pathname}`;
/** How many of a page's copies its person has agreed to leave behind. */
const agreed = new WeakMap<Connection, number>();
/** Copies of what was typed that only this page has, and nobody was asked about. */
const lone = (c: Connection) => c.recovery.size > (agreed.get(c) ?? 0);
/** Text of a live file the hub hasn't saved, or a draft of it still in this page. */
const unsent = (c: Connection) => lone(c) || (c.session.status().joined && c.session.status().head !== "saved");
/** A Save that is answered for itself. While the page joins again, or while others type on, the session gets no word of
 *  the hub for it, and what it says meanwhile may be of an earlier write: it is asked again, for a few seconds. */
export async function saveAnswered(
  session: Connection["session"],
): Promise<{ saved: boolean; why?: string; movedOn?: boolean }> {
  const till = Date.now() + 5000;
  let r: { saved: boolean; why?: string; movedOn?: boolean } = await session.save();
  while (!r.saved && !r.why && !session.status().away && Date.now() < till) {
    await new Promise((done) => setTimeout(done, 200));
    r = await session.save();
  }
  return r;
}
/** The hub this page is served under: what it holds, and its sign-out. */
export const hubPage = sharedHubPage("../");
function readRecent() {
  try {
    return parseRecent(JSON.parse(localStorage.getItem(RECENT()) ?? "null"));
  } catch {
    return parseRecent(null);
  }
}
/** Who took this person out of the hub, once they are out: Paperboat says it with each refusal (paperboat-ui#822). It is
 *  asked when the hub stops saying who is here (`here`), which a page hears with a script open or without, or ends the
 *  script's stream (`refused`). null: the access ended and nobody took them out; undefined: not known yet. */
function useTakenOut(here: boolean, refused: boolean) {
  const [by, setBy] = useState<string>();
  const [asked, setAsked] = useState(false); // since the access ended
  const was = useRef(false);
  useEffect(() => {
    const left = was.current && !here;
    was.current ||= here;
    if (!left && !refused) return;
    void fetch("access")
      .then(async (r) => goneBy(r.status, await r.json()))
      .then((name) => void (name !== undefined && setBy(name)))
      .catch(() => {})
      .finally(() => refused && setAsked(true));
  }, [here, refused]);
  return by ?? (asked ? null : undefined);
}
// A shared page is always in a hub, also before the gateway has named it: the well's menu has Sign out from the start.
const fallback: Workspace = { kind: "hub", root: "Shared files", name: "Shared files" };

// One live document owns the visible editor. A tab switch first
// waits for the host to confirm leave, with local downloads still available.
/** `otherFiles`: Settings › Other files, "app" sends a note to Malachite; else it opens here, as on the desktop. */
export function useGuest(access: Access | undefined, otherFiles?: "preview" | "app") {
  const {
    state: { tabs },
    dispatch,
  } = usePage();
  const [listing, setListing] = useState<Listing | undefined>(access);
  const files = useMemo(() => openable(listing), [listing]);
  const [recent, setRecent] = useState(readRecent);
  const [target, select] = useState(() =>
    initialGuestPath(files, new URLSearchParams(location.search).get("open"), recent.recent[0]?.path),
  );
  const { unavailable } = target;
  const [revoked, stop] = useState(false);
  const [connection, set] = useState<Connection>();
  // The connection was made for one name; its file may have another now (renamed or moved by anybody). The page takes
  // the new name together with its tabs, so that the editor stays the one it is.
  const mine = connection && connection.opened === target.path ? connection : undefined;
  const [named, setNamed] = useState<{ connection: Connection; path: string }>();
  const path = mine && named?.connection === mine ? named.path : target.path;
  const at = mine?.at,
    trashed = mine?.trashed,
    lost = mine?.lost;
  const [signOutError, setSignOutError] = useState(false);
  // Leave was answered: the typing is not warned of as the page goes. A key pressed here says it stayed.
  const [left, setLeft] = useState(false);
  useEffect(() => {
    if (!left) return;
    const stayed = () => setLeft(false);
    addEventListener("keydown", stayed, { capture: true, once: true });
    return () => removeEventListener("keydown", stayed, true);
  }, [left]);
  const hub = useSharedHub(access ? "julix" : undefined, path);
  const takenBy = useTakenOut(!!hub, revoked);
  useEffect(() => void (takenBy && stop(true)), [takenBy]);
  const [readEnded, setReadEnded] = useState(false);
  // the host gives and takes the right while the page is open: the session's stream says it each time it opens. Kept
  // apart from `access`, which the file that is open hangs on: what is typed there stays
  const [execute, setExecute] = useState(!!access?.execute);
  useEffect(() => events((e) => void (e.type === "access" && setExecute(e.execute))), []);
  useEffect(() => {
    if (!access || !path) return;
    const next = addRecent(readRecent(), { kind: "file", app: "julix", path, at: Math.floor(Date.now() / 1000) });
    writeStored(RECENT(), next);
    setRecent(next);
  }, [access, path]);
  // The files again, and the tabs behind the shown one follow theirs: the shown one is told as it happens.
  async function relist() {
    try {
      const query = new URLSearchParams(tabs.tabs.filter((tab) => tab !== path).map((tab) => ["tab", tab]));
      const r = await fetch(`tree?${query}`);
      if (!r.ok) return listing;
      const { moved = {}, ...found }: Listing & { moved?: Record<string, string> } = await r.json();
      setListing(found);
      for (const [from, to] of Object.entries(moved)) dispatch({ type: "tabs/moved", from, to });
      return found;
    } catch {
      return listing; // as it was
    }
  }
  // others make and remove files too: the share says when, as it says to a desktop window (useServerEvents). What it
  // said while the page's stream was down is lost: the list is read again as each one opens (its first word has `beat`)
  const listAgain = useEffectEvent(relist);
  useEffect(() => events((e) => void (e.type === "access" && e.beat !== undefined && listAgain())), []);
  // a save it says nothing of, though the list gives a file's time and size: read again as the window comes back
  useEffect(() => {
    if (!access || revoked) return;
    const read = () => void listAgain();
    window.addEventListener("focus", read);
    return () => window.removeEventListener("focus", read);
  }, [access, revoked]);
  // the tab, the address and the list follow the file
  const [renamed, setRenamed] = useState<{ from: string; to: string }>();
  // where this page's own move takes the file shown: not news to say
  const own = useRef("");
  useEffect(() => {
    if (!mine || !at || !path || at === path) return;
    dispatch({ type: "tabs/moved", from: path, to: at });
    setNamed({ connection: mine, path: at });
    const url = new URL(location.href);
    url.searchParams.set("open", at);
    history.replaceState(history.state, "", url);
    if (own.current !== at) setRenamed({ from: path, to: at });
  }, [mine, at, path, dispatch]);
  // and the list is read again when the file has moved, or gone and come back
  const listedFor = useRef<{ mine?: Connection; now?: string }>({});
  useEffect(() => {
    const now = `${path ?? ""}\0${trashed ?? ""}\0${lost ?? ""}`,
      was = listedFor.current;
    listedFor.current = { mine, now };
    if (mine && was.mine === mine && was.now !== now) void listAgain();
  }, [mine, path, trashed, lost]);
  const tree = useMemo(() => ({ files: listing?.tree ?? [] }), [listing]);
  const hubId = hub?.id;
  // the name stays once heard, also when the hub lets this page in no more
  const heard = useRef<Workspace>(fallback);
  const workspace: Workspace = useMemo(() => {
    if (hubId && hub?.name) heard.current = { kind: "hub", root: hub.name, name: hub.name, hub: hubId };
    return heard.current;
  }, [hubId, hub?.name]);
  const [, update] = useState(0);
  const leaving = useRef(false);
  useEffect(() => {
    const { path } = target;
    if (!access || !path || revoked) return;
    dispatch({ type: "tabs/open", path, keep: true });
    const c = isNote(path) ? connectNote(path, () => stop(true)) : connect(path, () => stop(true), access.actor);
    set(c);
    const refresh = () => update((n) => n + 1);
    const off = c.subscribe(refresh);
    const unwatch = c.session.watch(refresh);
    return () => {
      off();
      unwatch();
      c.close();
    };
  }, [access, target, revoked, dispatch]);
  // drawn again as long as the page has the connection, also once access ended: its copies may still come
  useEffect(() => connection?.subscribe(() => update((n) => n + 1)), [connection]);

  const [asking, setAsking] = useState<Ask | null>(null);
  const focusNext = useRef("");
  const joined = !!connection?.session.status().joined;
  useEffect(() => {
    if (!joined || connection?.opened !== focusNext.current) return;
    focusNext.current = "";
    editorView()?.focus();
  }, [connection, joined]);
  const [failed, setFailed] = useState("");
  if (!access) return;
  // for the Launcher's question (useUnsaved.ts): the file with work only this page has, and its Save
  const unsaved = connection && !left && unsent(connection) ? [connection.at.split("/").pop() ?? ""] : [];
  async function saveUnsaved() {
    const c = connection;
    if (!c) return;
    const r = await saveAnswered(c.session);
    if (c.session.status().away) throw new Error("Disconnected");
    if (lone(c)) throw new Error("The hub has not saved what you typed yet.");
    // without a reason it is no failure: others typed on while the hub was asked, and the hub has their words
    const why = r.why ?? c.session.status().why;
    if (!r.saved && why) throw new Error(why);
  }
  const { actor } = access;
  const active = target.path && connection?.opened === target.path ? connection : undefined;
  const session = active?.session;
  const s = session?.status();
  const visible = s?.joined && !s.off;
  const doc: Doc | null =
    visible && session && path ? { path, hash: "", text: session.state.editor.doc.toString() } : null;
  async function change(next: string | null, close?: string, known = files) {
    if (leaving.current || revoked || (next && !known.includes(next))) return;
    // a note is written a moment after the typing: written now, before it is left
    if (path !== next && active && isNote(active.session.path)) {
      await active.session.save();
      if (leaving.current) return;
    }
    const s = session?.status();
    if (path !== next) {
      // a file that was trashed or deleted can be left as it is when nothing of it is unsent
      const dropped = !!(active?.trashed || active?.lost) && !active.session.pending;
      if (
        path &&
        !dropped &&
        (!active || !s?.joined || s.off || s.gone || s.away || s.head === "not saved" || active.session.pending)
      )
        return;
      if (active && lone(active)) await new Promise<void>(leave);
      if (leaving.current) return;
      leaving.current = true;
      const root = document.getElementById("root");
      if (root) root.inert = true;
      try {
        if (active && !dropped && !(await active.depart())) return;
        show(next);
      } finally {
        if (root) root.inert = false;
        leaving.current = false;
      }
    }
    if (close) dispatch({ type: "tabs/close", paths: [close] });
    return true;
  }
  /** Shows `next` with no more questions: what was open has been left or is in a file. */
  function show(next: string | null) {
    set(undefined);
    const url = new URL(location.href);
    if (next) url.searchParams.set("open", next);
    else url.searchParams.delete("open");
    history.replaceState(history.state, "", url);
    select({ path: next, unavailable: false });
  }
  // Malachite does the file work of a shared hub, by its own rules for what a guest may change.
  async function restore(entry: string) {
    const reply = await fetch("../malachite/api/trash/restore", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: entry }),
    }).catch(() => undefined);
    setFailed(reply?.ok ? "" : NOT_RESTORED);
  }
  /** The shown file's text in a new file of the hub, which is then shown; `replaces`: the old tab goes. */
  function saveAs(from: string, text: () => string, replaces: boolean) {
    setAsking({
      title: "Save as",
      label: "File",
      value: from,
      ok: "Save",
      run: async (to) => {
        if (to === from && !replaces) return save();
        const saved = await addToHub(to, text()).catch(() => undefined);
        if (!saved) return setFailed("Could not save it there. Try another name.");
        setFailed("");
        const found = openable(await relist());
        if (replaces) {
          dispatch({ type: "tabs/close", paths: [from] });
          show(saved.path);
        } else await change(saved.path, undefined, found);
      },
    });
  }
  /** One of the host's installed examples, copied into a new folder of the hub, and its script shown. */
  function copyExample(e: { id: string; name: string }, fail: (error: unknown, title: string) => void) {
    setAsking({
      title: `Copy ${e.name} into this hub`,
      label: "Folder",
      value: e.id.slice(e.id.lastIndexOf("/") + 1),
      ok: "Copy",
      run: async (to) => {
        try {
          const script = await exampleToHub(e.id, to);
          await relist();
          if (script) await open(script);
        } catch (error) {
          fail(error, `Could not copy ${e.name}`);
        }
      },
    });
  }
  async function navigate(url: string) {
    if (await change(null)) location.assign(url);
  }
  async function open(p: string) {
    // a file made or brought back a moment ago may not be listed yet
    const known = files.includes(p) ? files : openable(await relist());
    const elsewhere = isNote(p) && otherFiles === "app" && hub?.destination(p);
    if (!elsewhere && known.includes(p)) return change(p, undefined, known);
    // a flowsheet, a picture, a note that is to open there: its app shows it
    const target = hub?.destination(p);
    if (target) return navigate(target);
  }
  /** These tabs close; where the shown one is among them it is left first, as for any other. */
  async function closeTabs(paths: string[]) {
    const next = tabsReducer(tabs, { type: "tabs/close", paths }).current;
    if (path && paths.includes(path) && !(await change(next))) return;
    dispatch({ type: "tabs/close", paths });
  }
  const close = (p: string) => void closeTabs([p]);
  // those of them that are still there
  const openRecent = recentMenu(
    recentFor({ version: 1, recent: recent.recent.filter((e) => files.includes(e.path)) }, "julix"),
    (e) => void open(e.path),
    () => {
      localStorage.removeItem(RECENT());
      setRecent(parseRecent(null));
    },
  );
  // what Files' steps need of the page (client/useFiles.ts)
  const work = {
    relist,
    closeTabs,
    /** A file made here takes the keys once it is shown. */
    focusWhenShown(p: string) {
      focusNext.current = p;
    },
    /** What is typed in `dir` or under it (anywhere, without one) saved; false if it couldn't be. */
    async settle(dir?: string) {
      if (!session || !path || !s?.joined || active?.trashed || active?.lost) return true;
      if (dir !== undefined && !under(path, dir)) return true;
      // `movedOn`, a script's only: the hub took what was asked, and newer words came since, another's as they type
      const { saved, movedOn }: { saved: boolean; movedOn?: boolean } = await session.save();
      return !!movedOn || (saved && !session.pending);
    },
    moved(from: string, to: string) {
      if (!active || !path || !under(path, from)) return;
      own.current = to + path.slice(from.length);
      active.follow(own.current);
    },
    /** Files' steps closed these tabs: the shown one is left for the next, its file is in the trash. */
    closed(paths: string[]) {
      if (path && paths.includes(path)) show(tabsReducer(tabs, { type: "tabs/close", paths }).current);
    },
    saveAs() {
      if (path && session) saveAs(path, () => session.text, false);
    },
    copyExample,
  };
  const save = () => {
    if (session && s?.joined && !s.away && !s.off) void saveAnswered(session);
  };
  // What takes a sentence stands above the text, in its own panel: a file that was trashed or deleted, with what can be
  // done, or why what was typed isn't in the file. The top bar keeps its place for one word.
  const held = !!trashed || !!lost;
  const sentence = visible && s.why?.endsWith(".") ? s.why : undefined;
  const banner = !held ? (
    sentence && <Banner className="file-strip">{sentence}</Banner>
  ) : active && s ? (
    // Save as… and Download copy once the page has joined: before that it has no text of its own
    <GoneBanner
      className="file-strip"
      onRestore={trashed ? () => void restore(trashed) : undefined}
      onSaveAs={s.joined ? () => saveAs(path ?? "", () => active.session.text, true) : undefined}
      onDownload={
        s.joined ? () => download(at?.split("/").pop() ?? "draft.jl", new Blob([active.session.text])) : undefined
      }
      why={failed}
    />
  ) : undefined;
  // Before this window goes to another hub or the hub's page: text the hub hasn't saved is asked about first.
  const leave = (go: () => void) => {
    if (!active || !unsent(active)) return go();
    setAsking({
      title: "Leave with unsaved text?",
      note: "The hub has not saved what you typed yet.",
      ok: "Leave",
      danger: true,
      run: () => {
        agreed.set(active, active.recovery.size);
        setLeft(true);
        go();
      },
    });
  };
  // Signing out leaves the page; with unsent work it stays instead, so a local download is still there.
  const signOut = async () => {
    if (!active || (active.session.status().head === "saved" && !active.recovery.size)) return hubPage.signOut();
    try {
      const reply = await fetch("../auth/sign-out", { method: "POST", redirect: "manual" });
      if (reply.type === "opaqueredirect" || reply.status === 401) stop(true);
      else setSignOutError(true);
    } catch {
      setSignOutError(true);
    }
  };
  const tools = (
    <div className="live-tools">
      {signOutError && <span role="alert">Could not confirm sign-out. Check the connection and try again.</span>}
      {active && s && (
        <>
          {!held &&
            (revoked ? (
              <span className="lbl" role="status">
                {takenBy ? "Taken out" : "Access ended"}
              </span>
            ) : s.off ? (
              <span role="status">Download a copy and refresh Julix to resume editing.</span>
            ) : (
              // a sentence stands above the text: only the word here
              <LiveStatus
                status={sentence ? { ...s, why: undefined } : s}
                onSave={() => void saveAnswered(active.session)}
              />
            ))}
          <Drafts connection={active} copy={!held} />
          {asking && <AskDialog ask={asking} onClose={() => setAsking(null)} />}
        </>
      )}
    </div>
  );
  // the window every app shows, over the script, which stays to be read and copied. The text the page still has is
  // taken from the same keys, whichever way access ended
  const ended = revoked && takenBy !== undefined && !readEnded && (
    <AccessEnded
      by={takenBy ?? undefined}
      help={HELP["server-gone"]}
      keys={connection && (takenBy === null || unsent(connection)) && <Drafts connection={connection} />}
      onClose={() => setReadEnded(true)}
    />
  );
  const guest = {
    workspace,
    hub,
    navigate,
    tree,
    files,
    unavailable,
    connection: active,
    visible,
    tools,
    banner,
    work,
    recent: openRecent,
    ended,
    /** The hub lets this page in no more: what it shows is only read. */
    over: revoked,
    /** The file the window shows, also while its text is still joining (`doc` is null then). */
    path,
    doc,
    renamed,
    open,
    close,
    save,
    signOut: actor ? signOut : undefined,
    hubData: actor ? hubPage.hubData : undefined,
    leave,
    unsaved,
    saveUnsaved,
    /** The shown note is sealed: it is only read. */
    sealed: !!s?.sealed,
    /** Why this person may not run code; undefined where they may. */
    blocked: execute ? undefined : NEEDS_PERMISSION,
    me: actor,
    /** This person is the host, signed in to the share of their own computer. */
    host: !!access.host,
    /** Somebody else is in the hub now: a restart takes their variables too. */
    others: !!hub?.visible.some((p) => p.id !== actor && p.state !== "lost"),
  };
  return guest;
}
export type Guest = NonNullable<ReturnType<typeof useGuest>>;

/** File › Sign out of shared hub, the hub menu's sign-out, once the gateway has said who this is. */
export function signOutCommands({ signOut }: Guest): Command[] {
  return signOut ? [{ ...hubPage.signOutCommand, run: () => void signOut() }] : [];
}
/** A debug run's command and keys (commands.ts). */
const DEBUG = [
  "kernel.debug",
  "kernel.bp",
  "kernel.continue",
  "kernel.pause",
  "kernel.over",
  "kernel.into",
  "kernel.out",
  "kernel.stop",
];
/** Whether this window has the command at all. Who may not run code in a shared hub has no debugger: no row in a menu,
 *  the search or Shortcuts, where the other commands of a run are greyed with the reason. */
export const offered = (guest?: Guest) => (c: Command) => !guest?.blocked || !DEBUG.includes(c.id);
/** The commands of the Julia session, as on the desktop for who may run code. */
const SESSION = ["kernel.run", "kernel.cell", "kernel.debug", "kernel.controls", "kernel.interrupt", "kernel.restart"];
/** What is the computer's: only the person who shares the hub. */
const HOSTS = ["kernel.runtimes", "kernel.packages", "files.makePackage"];
/** What a person who may not run code has no use of. The run controls and the REPL stay: they say why. */
const RUNNING = [...SESSION.filter((id) => id !== "kernel.controls"), "view.workspace", "view.figure"];

export function guestCommand(c: Command, guest: Guest): Command {
  if (c.id === "file.save") {
    const state = guest.connection?.session.status();
    return { ...c, enabled: !guest.over && !!state?.joined && !state.away && !state.off, run: guest.save };
  }
  if (c.id === "file.saveAs") return { ...c, enabled: !guest.over && !!guest.doc, run: guest.work.saveAs };
  if (guest.over && SESSION.includes(c.id))
    return { ...c, enabled: false, why: "Your access to this hub has ended.", run: () => {} };
  if (c.id === "hub.switch" && !guest.hub?.targets.length)
    return { ...c, enabled: false, why: "No other shared app available." };
  if (guest.blocked && RUNNING.includes(c.id)) return { ...c, enabled: false, why: guest.blocked, run: () => {} };
  if (HOSTS.includes(c.id))
    return { ...c, enabled: false, why: "Only on the computer that shares this hub.", run: () => {} };
  if (
    SESSION.includes(c.id) ||
    c.id.startsWith("example:") ||
    [
      "view.search",
      "help.docs",
      "help.about",
      "hub.files",
      "hub.switch",
      "file.settings",
      "file.close",
      "edit.undo",
      "edit.redo",
      "edit.find",
      "view.files",
      "view.figure",
      "view.workspace",
      "view.console",
      "view.focus",
      "view.board",
      "file.new",
      "file.recent",
    ].includes(c.id) ||
    c.id.startsWith("view.theme.") ||
    c.id.startsWith("editor.keys.")
  )
    return c;
  return { ...c, enabled: false, why: "Available in desktop Julix.", run: () => {} };
}

export const NOT_RESTORED = "Could not restore it. Use Save as.";
/** What can be done about text the host's script doesn't have, in the line over it: saved again, or copied out. */
export function SaveKeys({ connection }: { connection: Connection }) {
  const { joined, off, away, head } = connection.session.status();
  return (
    <>
      {joined && !off && head === "not saved" && (
        <Key size="sm" onClick={() => void saveAnswered(connection.session)} disabled={away}>
          Retry save
        </Key>
      )}
      <Drafts connection={connection} />
    </>
  );
}

/** Copies of what was typed, to keep. `copy`: the text too, while it isn't saved (a file that is trashed or deleted
 *  offers it above its text instead). */
export function Drafts({
  connection: { session, recovery, at },
  copy = true,
}: {
  connection: Connection;
  copy?: boolean;
}) {
  // For a held file the kit's keys show the recovery copies only.
  const shown = copy ? session : { path: session.path, text: "", status: () => ({ joined: false, head: "" }) };
  return <DraftKeys session={shown} recovery={recovery} name={at.split("/").pop()} />;
}
