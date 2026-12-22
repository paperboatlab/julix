import { editorText } from "./scriptText.ts";
import { editorView } from "./useDocument.ts";
import { addRecent, parseRecent, recentFor, recentMenu, useSharedHub } from "@paperboatlab/ui/workspace";
import { useMemo, useEffect, useEffectEvent, useRef, useState } from "react";
import { AskDialog, Key, type Ask, type Command } from "@paperboatlab/ui";
import type { HubData } from "@paperboatlab/ui/hub";
import { addToHub } from "./api.ts";
import { guestBoard } from "./board/guestBoard.tsx";
import { isBoard } from "../shared/live.ts";
import type { Doc } from "./useDraft.ts";
import type { Entry, Workspace } from "./api.ts";
import type { RuntimeView } from "./runtimeView.ts";
import { connect, type Connection } from "./live.ts";
import { usePage } from "./state/page.tsx";
import { lastFigure } from "./state/figures.ts";
import type { Run } from "../shared/types.ts";
import { tabsReducer } from "./state/tabs.ts";
import { initialGuestPath, openable, parseScalarInput } from "./guestInput.ts";

/** The shared hub as the server lists it: its tree, the files of it Julix edits live, and its Boards. */
export type Listing = { tree: Entry[]; live: string[]; boards: string[] };
export type Access = Listing & { actor?: string; name: string };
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
export function useGuest(access: Access | undefined, figureMade: (run: string) => void) {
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
  const [runtime, showRuntime] = useState<RuntimeView>({});
  const [, update] = useState(0);
  const leaving = useRef(false);
  useEffect(() => {
    const { path } = target;
    if (!access || !path || revoked) return;
    if (!isBoard(path)) dispatch({ type: "tabs/open", path, keep: true });
    const c = connect<RuntimeView>(path, () => stop(true), showRuntime, access.actor);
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

  const previousPlot = useRef<string | null | undefined>(undefined);
  const onFigure = useEffectEvent(figureMade);
  useEffect(() => {
    if (!access) return;
    const tickets = runtime.runs ?? [];
    dispatch({ type: "session", state: runtime.session?.state ?? "stopped" });
    dispatch({ type: "variables", variables: runtime.variables ?? [] });
    const runs = tickets.map<Run>((r) => ({
      id: r.id,
      kind: r.kind ?? (r.variable ? "console" : "file"),
      source: r.path,
      code: "",
      line: r.line ?? 1,
      started: r.started,
      ms: r.ms,
      state:
        r.state === "queued" || r.state === "running" || r.state === "done"
          ? r.state
          : r.state === "cancelling"
            ? "running"
            : "failed",
      outputs: r.outputs,
    }));
    dispatch({ type: "runs", runs });
    dispatch({
      type: "figures/list",
      list: tickets
        .slice()
        .reverse()
        .flatMap((r) =>
          r.outputs
            .filter((f) => f.type === "figure")
            .map((f) => ({
              n: f.n,
              mime: f.mime,
              run: r.id,
              source: r.path,
              kind: r.kind ?? ("file" as const),
              time: r.started ?? "",
            })),
        ),
    });
    // The first snapshot is history. Only a new completed plot should open
    // the pane, even when a reconnect or variable edit resends every run.
    if (runtime.runs) {
      const latest = runs.map(lastFigure).findLast((figure) => figure !== null);
      if (latest && previousPlot.current !== undefined && previousPlot.current !== latest.run) {
        dispatch({ type: "figures/show", shown: latest });
        onFigure(latest.run);
      }
      previousPlot.current = latest?.run ?? null;
    }
  }, [access, runtime, dispatch]);
  // runs name the document as the server knows it
  const queue = useQueue(connection, runtime, target.path);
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
    if (!next) showRuntime({});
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
  async function navigate(url: string) {
    if (await change(null)) location.assign(url);
  }
  async function open(p: string) {
    // a file made or brought back a moment ago may not be listed yet
    const known = files.includes(p) ? files : openable(await relist());
    if (known.includes(p)) return change(p, undefined, known);
    // a note, a flowsheet, a picture: its app shows it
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
    drag: !!runtime.runs && !!board && files.some((f) => f.endsWith(".jl")),
    runtime,
    ...queue,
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
  if (c.id === "kernel.run" || c.id === "kernel.cell") return { ...c, enabled: guest.ready, why: guest.reason };
  if (c.id === "kernel.interrupt")
    return {
      ...c,
      label: "Cancel my run",
      enabled: !!guest.interrupt,
      why: "No run of yours to cancel.",
      run: () => guest.interrupt?.(),
    };
  if (c.id === "hub.switch" && !guest.hub?.targets.length)
    return { ...c, enabled: false, why: "No other shared app available." };
  if (c.id === "view.board" && !guest.board) return { ...c, enabled: false, why: "No Board shared." };
  if (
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
      "kernel.controls",
      "file.new",
      "file.recent",
    ].includes(c.id) ||
    c.id.startsWith("view.theme.") ||
    c.id.startsWith("editor.keys.")
  )
    return c;
  return { ...c, enabled: false, why: "Available in desktop Julix.", run: () => {} };
}
function useQueue(connection: Connection | undefined, runtime: RuntimeView, path: string | null) {
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState<{
    route: string;
    body: object;
    connection: Connection;
    path: string;
    requiresReady: boolean;
  }>();

  const session = connection?.session;
  const allowed = !!connection && !!path?.endsWith(".jl") && session?.path === path;
  const reason = !path?.endsWith(".jl")
    ? "Choose a script before running Julia."
    : !runtime.runs
      ? "Edit only. Running Julia needs host permission."
      : !session || isBoard(session.path)
        ? "Open a shared script to run or create a scalar."
        : !session.presenceBase || session.status().head !== "saved" || session.status().away
          ? "Save and reconnect to run."
          : "Shared Console creates numeric scalars only. Run executes the saved script.";
  const ready =
    allowed &&
    !!runtime.runs &&
    !!session &&
    !isBoard(session.path) &&
    !!session.presenceBase &&
    session.status().head === "saved" &&
    !session.status().away;
  const canRequest = allowed && !!runtime.runs && !session?.status().away;

  useEffect(() => {
    setRetry((current) =>
      current && current.connection === connection && current.path === path ? current : undefined,
    );
    setMessage("");
  }, [connection, path]);

  async function send(route: string, body: object, requiresReady = route !== "cancel") {
    if (!connection || !path || !canRequest || (requiresReady && !ready)) return;
    const id = connection.id;
    setMessage("");
    setRetry(undefined);
    try {
      const r = await fetch(route, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, window: id }),
        signal: AbortSignal.timeout(15000),
      });
      if (r.status >= 500) throw new Error("Missing receipt");
      if (!r.ok)
        setMessage(
          r.status === 403 ? "Run permission unavailable." : "Request declined. Check the latest revision and queue.",
        );
    } catch {
      setRetry({ route, body, connection, path, requiresReady });
      setMessage("Reply unavailable. Retry the same request or check the queue.");
    }
  }
  function create(name: string, value: number) {
    if (!ready || !session) return;
    const base = session.presenceBase;
    if (!base || session.status().head !== "saved") return;
    void send("variable", { ...base, request: crypto.randomUUID(), name, value });
  }
  function consoleInput(input: string) {
    const scalar = parseScalarInput(input);
    if (!scalar) {
      setMessage("Use name = number to create a numeric scalar. Julia code needs host permission.");
      return;
    }
    create(scalar.name, scalar.value);
  }
  function submit(segment?: { kind: "cell" | "line"; line: number; offset?: number; length?: number }) {
    if (!ready || !session) return;
    const base = session.presenceBase;
    if (!base || session.status().head !== "saved") return;
    void send(segment ? "segment" : "run", { ...segment, ...base, request: crypto.randomUUID() });
  }

  const notice = (
    <>
      {message && <span role="alert">{message}</span>}
      {retry && retry.connection === connection && retry.path === path && (
        <Key
          disabled={
            retry.connection !== connection || retry.path !== path || !canRequest || (retry.requiresReady && !ready)
          }
          onClick={() => {
            if (retry.connection === connection && retry.path === path && canRequest && (!retry.requiresReady || ready))
              void send(retry.route, retry.body, retry.requiresReady);
          }}
        >
          Retry request
        </Key>
      )}
    </>
  );
  const own = runtime.runs?.find((ticket) => ticket.mine && ticket.cancellable);
  const cancel = (id: string) => void send("cancel", { id }, false);
  return {
    ready,
    reason,
    console: consoleInput,
    notice,
    run: (kind: "cell" | "line" | "file" = "file", code?: string, line = 1, offset?: number) => {
      if (kind === "file") return submit();
      if (!session || code === undefined) return;
      if (
        kind === "line" &&
        (offset === undefined || editorText(session.text).slice(offset, offset + code.length) !== code)
      )
        return;
      submit({ kind, line, offset, length: code.length });
    },
    cancel,
    start: () => void send("start", {}, false),
    interrupt: own ? () => cancel(own.id) : undefined,
  };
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
