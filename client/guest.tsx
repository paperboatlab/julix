import { editorText } from "./scriptText.ts";
import { editorView } from "./useDocument.ts";
import { addRecent, parseRecent, recentFor, recentMenu, useSharedHub } from "@paperboatlab/ui/workspace";
import { useMemo, useEffect, useEffectEvent, useRef, useState } from "react";
import { AskDialog, Key, type Ask, type Command } from "@paperboatlab/ui";
import type { HubData } from "@paperboatlab/ui/hub";
import { addToHub, exampleToHub } from "./api.ts";
import { guestBoard } from "./board/guestBoard.tsx";
import { isBoard } from "../shared/live.ts";
import type { Doc } from "./useDraft.ts";
import type { Entry, Workspace } from "./api.ts";
import { connect, type Connection } from "./live.ts";
import { connectNote, isNote } from "./noteLive.ts";
import { usePage } from "./state/page.tsx";
import { tabsReducer } from "./state/tabs.ts";
import { initialGuestPath, openable } from "./guestInput.ts";

/** The shared hub as the server lists it: its tree, the files of it Julix edits live, its notes, and its Boards. */
export type Listing = { tree: Entry[]; live: string[]; notes: string[]; boards: string[] };
/** Who this page is in the hub; `execute`: the host lets them run code. */
export type Access = Listing & { actor?: string; name: string; execute: boolean };
const NEEDS_PERMISSION = "Running Julia needs host permission.";
/** The files of this hub opened in this browser, the newest first: Open recent, and what an address without a name opens. */
const RECENT = () => `julix.recent:${location.pathname}`;
/** Text of a live file the hub hasn't saved, or a draft of it still in this page. */
const unsent = (c: Connection) =>
  c.recovery.size > 0 || (c.session.status().joined && c.session.status().head !== "saved");
/** What the hub holds, for the page's own hub window: the overview route of the Paperboat that shares it. */
async function hubData(): Promise<HubData> {
  const r = await fetch("../api/launcher/overview");
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  return r.json();
}
function readRecent() {
  try {
    return parseRecent(JSON.parse(localStorage.getItem(RECENT()) ?? "null"));
  } catch {
    return parseRecent(null);
  }
}
const under = (p: string, dir: string) => p === dir || p.startsWith(`${dir}/`);
// A shared page is always in a hub, also before the gateway has named it: the well's menu has Sign out from the start.
const fallback: Workspace = { kind: "hub", root: "Shared files", name: "Shared files" };

// One live document owns the visible editor. A tab or Board switch first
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
  // The document keeps the name it was joined by; its file may have another now (renamed or moved by anybody). The
  // page takes the new name together with its tabs, so that the editor stays the one it is.
  const mine = connection && connection.session.path === target.path ? connection : undefined;
  const [named, setNamed] = useState<{ connection: Connection; path: string }>();
  const path = mine && named?.connection === mine ? named.path : target.path;
  const at = mine?.at,
    trashed = mine?.trashed,
    lost = mine?.lost;
  const [signOutError, setSignOutError] = useState(false);
  const hub = useSharedHub(access ? "julix" : undefined, path);
  useEffect(() => {
    if (!access || !path) return;
    const next = addRecent(readRecent(), { kind: "file", app: "julix", path, at: Math.floor(Date.now() / 1000) });
    localStorage.setItem(RECENT(), JSON.stringify(next));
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
  // others make and remove files too: listed again as the window comes back
  const listAgain = useEffectEvent(relist);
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
  const workspace: Workspace = useMemo(
    () => (hubId && hub?.name ? { kind: "hub", root: hub.name, name: hub.name, hub: hubId } : fallback),
    [hubId, hub?.name],
  );
  const [, update] = useState(0);
  const leaving = useRef(false);
  useEffect(() => {
    const { path } = target;
    if (!access || !path || revoked) return;
    if (!isBoard(path)) dispatch({ type: "tabs/open", path, keep: true });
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
  useEffect(() => {
    if (!connection) return;
    const c = connection;
    function unload(e: BeforeUnloadEvent) {
      if (unsent(c)) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, [connection]);

  const [asking, setAsking] = useState<Ask | null>(null);
  const focusNext = useRef("");
  const joined = !!connection?.session.status().joined;
  useEffect(() => {
    if (!joined || connection?.session.path !== focusNext.current) return;
    focusNext.current = "";
    editorView()?.focus();
  }, [connection, joined]);
  const [failed, setFailed] = useState("");
  if (!access) return;
  const { actor } = access;
  const active = target.path && connection?.session.path === target.path ? connection : undefined;
  const session = active?.session;
  const s = session?.status();
  const board = files.find(isBoard);
  const onBoard = !!path && isBoard(path);
  // There is no document to leave when the first join failed. Never bypass
  // checked leave for a Board that has already accepted local changes.
  const refused = onBoard && s?.off && !s.joined;
  const visible = s?.joined && !s.off;
  const doc: Doc | null =
    visible && session && !onBoard && path ? { path, hash: "", text: editorText(session.text) } : null;
  async function change(next: string | null, close?: string, known = files) {
    if (leaving.current || revoked || (next && !known.includes(next))) return;
    // a note is written a moment after the typing: written now, before it is left
    if (path !== next && active && !refused && isNote(active.session.path)) {
      await active.session.save();
      if (leaving.current) return;
    }
    const s = session?.status();
    if (path !== next) {
      // a file that was trashed or deleted can be left as it is when nothing of it is unsent
      const dropped = !!(active?.trashed || active?.lost) && !active.session.pending && !active.recovery.size;
      if (
        path &&
        !refused &&
        !dropped &&
        (!active ||
          !s?.joined ||
          s.off ||
          s.gone ||
          s.away ||
          s.head === "not saved" ||
          active.session.pending ||
          active.recovery.size)
      )
        return;
      leaving.current = true;
      const root = document.getElementById("root");
      if (root) root.inert = true;
      try {
        if (active && !refused && !dropped && !(await active.depart())) return;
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
    setFailed(reply?.ok ? "" : "Could not restore it. Use Save as.");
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
  function toggle(on: boolean) {
    if (on === onBoard) return;
    void change(on ? (board ?? null) : (tabs.current ?? files.find((p) => !isBoard(p)) ?? null));
  }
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
      const { saved } = await session.save();
      return saved && !session.pending;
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
    async drop(dropped: File[], dir: string) {
      for (const file of dropped) await addToHub(dir ? `${dir}/${file.name}` : file.name, file);
    },
    saveAs() {
      if (path && session) saveAs(path, () => session.text, false);
    },
    copyExample,
  };
  const missingBoard = onBoard && !visible && (
    <div className="board-view">
      {refused ? (
        <div className="board-bad" role="alert">
          <p>Cannot open {path}. Ask the host to check the file and its Board name, then retry.</p>
          <Key onClick={() => select({ path, unavailable: false })}>Retry Board</Key>
        </div>
      ) : (
        <p role="status">
          {s?.off
            ? "Editing stopped. Download any changes and reload Julix."
            : s?.away
              ? "Disconnected. Waiting to reconnect."
              : "Opening Board…"}
        </p>
      )}
      {refused && files.some((f) => !isBoard(f)) && <Key onClick={() => toggle(false)}>Back to script</Key>}
    </div>
  );
  const save = () => {
    if (s?.joined && !s.away && !s.off) void session?.save();
  };
  // A file that was trashed or deleted: what it says and what can be done stand above its text, in its own panel.
  const held = !onBoard && (!!trashed || !!lost);
  const banner = held && active && s && (
    <FileStrip
      keys={
        <>
          {trashed && (
            <Key size="sm" onClick={() => void restore(trashed)}>
              Restore
            </Key>
          )}
          {s.joined && (
            <>
              <Key size="sm" onClick={() => saveAs(path ?? "", () => active.session.text, true)}>
                Save as…
              </Key>
              <Key size="sm" onClick={() => download(at?.split("/").pop() ?? "draft.jl", active.session.text)}>
                Download copy
              </Key>
            </>
          )}
        </>
      }
    >
      {failed || (trashed ? "Moved to the trash" : "This file is no longer there")}
    </FileStrip>
  );
  // Before the Launcher takes this window to another hub: text the hub hasn't saved is asked about first.
  const leave = (go: () => void) => {
    if (!active || !unsent(active)) return go();
    setAsking({
      title: "Leave with unsaved text?",
      note: "The hub has not saved what you typed yet.",
      ok: "Leave",
      danger: true,
      run: go,
    });
  };
  // Signing out leaves the page; with unsent work it stays instead, so a local download is still there.
  const signOut = async () => {
    const action = "../auth/sign-out";
    if (!active || (active.session.status().head === "saved" && !active.recovery.size)) {
      const form = document.createElement("form");
      form.method = "post";
      form.action = action;
      document.body.append(form);
      form.submit();
      return;
    }
    try {
      const reply = await fetch(action, { method: "POST", redirect: "manual" });
      if (reply.type === "opaqueredirect" || reply.status === 401) stop(true);
      else setSignOutError(true);
    } catch {
      setSignOutError(true);
    }
  };
  const tools = (
    <div className="live-tools">
      {signOutError && <span role="alert">Could not confirm sign-out. Check the connection and try again.</span>}
      {active && s && !refused && (
        <>
          {!held && (
            <span role="status">
              {s.off
                ? "Download a copy and refresh Julix to resume editing."
                : s.away
                  ? "Disconnected"
                  : (s.why ?? s.head)}
            </span>
          )}
          {!held && s.joined && !s.off && s.head === "not saved" && (
            <Key size="sm" onClick={save} disabled={s.away}>
              Retry save
            </Key>
          )}
          <Drafts connection={active} copy={!held} />
          {asking && <AskDialog ask={asking} onClose={() => setAsking(null)} />}
        </>
      )}
    </div>
  );
  const ended = revoked && (
    <main className="live-tools">
      <p>Access ended. Sign in again to reopen Julix.</p>
      {connection && <Drafts connection={connection} />}
    </main>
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
    doc,
    renamed,
    open,
    close,
    save,
    signOut: actor ? signOut : undefined,
    hubData: actor ? hubData : undefined,
    leave,
    toggle,
    board,
    onBoard,
    missingBoard,
    drag: access.execute && !!board && files.some((f) => f.endsWith(".jl")),
    /** The shown note is sealed: it is only read. */
    sealed: !!s?.sealed,
    /** Why this person may not run code; undefined where they may. */
    blocked: access.execute ? undefined : NEEDS_PERMISSION,
    me: actor,
    /** Somebody else is in the hub now: a restart takes their variables too. */
    others: !!hub?.visible.some((p) => p.id !== actor && p.state !== "lost"),
  };
  return { ...guest, canvas: guestBoard(guest, () => update((n) => n + 1)) };
}
export type Guest = NonNullable<ReturnType<typeof useGuest>>;

/** File › Sign out of shared hub, the hub menu's sign-out, once the gateway has said who this is. */
export function signOutCommands({ signOut }: Guest): Command[] {
  if (!signOut) return [];
  const run = () => void signOut();
  return [{ id: "file.signOut", label: "Sign out of shared hub", menu: "file", group: "session", run }];
}
/** The commands of the Julia session, as on the desktop for who may run code. */
const SESSION = ["kernel.run", "kernel.cell", "kernel.debug", "kernel.controls", "kernel.interrupt", "kernel.restart"];
/** What is the computer's: only the person who shares the hub. */
const HOSTS = ["kernel.runtimes", "kernel.packages", "files.makePackage"];
/** What a person who may not run code has no use of. The run controls and the REPL stay: they say why. */
const RUNNING = [...SESSION.filter((id) => id !== "kernel.controls"), "view.workspace", "view.figure"];

export function guestCommand(c: Command, guest: Guest): Command {
  if (c.id === "file.save") {
    const state = guest.connection?.session.status();
    return { ...c, enabled: !!state?.joined && !state.away && !state.off, run: guest.save };
  }
  if (c.id === "file.saveAs") return { ...c, enabled: !!guest.doc, run: guest.work.saveAs };
  if (c.id === "file.close" && guest.onBoard) return { ...c, enabled: false, why: "Return to the script first." };
  if (c.id === "edit.undo" && guest.onBoard)
    return {
      ...c,
      label: "Undo Board change",
      enabled: !!guest.canvas?.canUndo,
      why: "No Board change of yours to undo.",
      run: () => guest.canvas?.undo(),
    };
  if (c.id === "hub.switch" && !guest.hub?.targets.length)
    return { ...c, enabled: false, why: "No other shared app available." };
  if (c.id === "view.board" && !guest.board) return { ...c, enabled: false, why: "No Board shared." };
  if (guest.blocked && RUNNING.includes(c.id)) return { ...c, enabled: false, why: guest.blocked, run: () => {} };
  if (HOSTS.includes(c.id))
    return { ...c, enabled: false, why: "Only on the computer that shares this hub.", run: () => {} };
  if (
    SESSION.includes(c.id) ||
    c.id.startsWith("example:") ||
    [
      "view.search",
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
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text]));
  const link = document.createElement("a");
  link.download = name;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The line above the text of a file that is in the trash or gone, with its keys: the look of the kit's ExampleBanner. */
function FileStrip({ children, keys }: { children: string; keys: React.ReactNode }) {
  return (
    <div className="example-banner file-strip" role="status">
      <p>{children}</p>
      <span className="file-strip-keys">{keys}</span>
    </div>
  );
}

/** `copy`: offer the text while it isn't saved (a file that is held offers it above its text instead). */
function Drafts({ connection, copy = true }: { connection: Connection; copy?: boolean }) {
  const { session, recovery } = connection;
  const status = session.status();
  const save = (text: string) =>
    download(isBoard(session.path) ? "board.json" : (connection.at.split("/").pop() ?? "draft.jl"), text);
  // Local edits can change the document without changing its status.
  return (
    <>
      {copy && status.joined && status.head !== "saved" && <Key onClick={() => save(session.text)}>Download copy</Key>}
      {[...recovery].map((snapshot, index) => (
        <Key key={snapshot} onClick={() => save(snapshot)}>
          Download recovery {index + 1}
        </Key>
      ))}
    </>
  );
}
