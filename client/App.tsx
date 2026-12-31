// Julix's page (agent-docs/rebrand/apps/julix, and apps/files for the one file workflow): one window, no rail.
// The bar (mark, the menu bar, the workspace well, the runtimes key, the Panels key, the window keys); the run
// notch (Run, Interrupt, a debug run's keys) in the middle bay's bottom edge; Settings (File › Settings…, Ctrl ,) is the kit's window: General, Julix, Editor, Hub, Shortcuts; Files at the left; the script and its figure; the Workspace card at the right; the Console below.
// No workspace: the Start page in the bay. Everything shown comes from the app server; the files are the record.
import {
  useBarFit,
  DocsScope,
  download,
  AskDialog,
  HelpScope,
  settingItems,
  usePaperboatRows,
  Panel,
  SLIM_WIDTH,
  Split,
  Toasts,
  usePanelWidth,
  ExampleBanner,
  examplePackage,
  readStored,
  useFocusMode,
  usePanelFit,
  useScale,
  useShortcuts,
  useTheme,
  tipsRef,
  useEngineNotices,
  useToasts,
  writeStored,
  type Ask,
  type Command,
  type Example,
  type Theme,
} from "@paperboatlab/ui";
import { lastWindow, toAnotherApp } from "@paperboatlab/ui/hold-window";
import { editorOf, editorPatch, type EditorSettings } from "@paperboatlab/ui/editor";
import { extOf, fileStepMenu, trashMenuItem } from "@paperboatlab/ui/files";
import { type ShotFile, useScreenshot } from "@paperboatlab/ui/annotate";
import { DocsWindow } from "@paperboatlab/ui/reader";
import {
  Morph,
  openInApp,
  ServerGone,
  useSettings,
  Start,
  baseName,
  shell,
  tilde,
  useOpening,
  usePickSave,
  type AppEntry,
  type LoadedSettings,
} from "@paperboatlab/ui/workspace";
import { BoardSwitch } from "@paperboatlab/ui/board";
import { redo, undo } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import { EditorView } from "@codemirror/view";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { type Access, guestCommand, hubPage, offered, signOutCommands, useGuest } from "./guest.tsx";
import {
  api,
  events,
  guestMode,
  kept,
  listenEngine,
  resultsFiles,
  settingsIO,
  type Breakpoint,
  type Entry,
  type Workspace,
} from "./api.ts";
import { cells } from "../shared/cells.ts";
import { DocumentDialogs } from "./DocumentDialogs.tsx";
import { WindowDialogs } from "./WindowDialogs.tsx";
import { FilesPanel } from "./FilesPanel.tsx";
import { TopBar } from "./TopBar.tsx";
import { useFiles } from "./useFiles.ts";
import { useOpen, useStopped } from "./useOpen.ts";
import { pickedFiles, searchItems as searchItemsOf } from "./state/search.ts";
import { readRun, useDeepLink, useFirstLoad, useNotStarted, useSharedSession } from "./useStartup.ts";
import { useRunKeys, useRuns } from "./useRuns.ts";
import { inside, leaveExample, opened, useHubsAndRecent, useWorkspace } from "./useWorkspace.ts";
import { type Closing, editorView, type LiveFile, useDocument } from "./useDocument.ts";
import { useHostLive } from "./useHostLive.ts";
import { OpenDialogs, TYPES } from "./OpenDialogs.tsx";
import { files } from "./entries.ts";
import { FILES_W, ROW_FIXED, SCRIPT_MIN, WORKSPACE_W, isHidden } from "./panelLayout.ts";
import { FigurePanel } from "./FigurePanel.tsx";
import { useFigureRemoval } from "./figure/useFigureRemoval.ts";
import type { FigureRef } from "./state/figures.ts";
import { type How, isResults } from "./state/tabs.ts";
import { APP, GUIDE_ITEMS, HELP, docsAt, docsWindow, openDocs, toast } from "./help.ts";
import { SETTING_PAGES } from "./SettingsDialog.tsx";
import { saveFigure } from "./figure/saveFigure.ts";
import { ScriptPanel } from "./ScriptPanel.tsx";
import { store } from "./store.ts";
import { Console } from "./Console.tsx";
import { RunNotch } from "./RunNotch.tsx";
import { WorkspacePanel, type WorkspaceTab } from "./WorkspacePanel.tsx";
import { useServerEvents } from "./useServerEvents.ts";
import { useScriptNeeds } from "./useScriptNeeds.tsx";
import { OtherPlace } from "./OtherPlace.tsx";
import { waitsShort } from "./waits.ts";
import { isAway, isOtherPlace, onPlace } from "./place.ts";
import { Debug } from "./Debug.tsx";
import { useDraft, useTheirs } from "./useDraft.ts";
import { usePage } from "./state/page.tsx";
import { running as isRunning } from "./state/session.ts";
import { julixCommands, type PanelId } from "./commands.ts";
import { BoardView } from "./board/BoardView.tsx";
import { saveBoard } from "./board/saveBoard.ts";
import { boardOf } from "./board/boardResults.ts";
import { useBoards } from "./board/useBoards.ts";
import { useUnsaved } from "./useUnsaved.ts";
import { isMesh } from "../shared/meshes.ts";

/** Screenshot and annotate's files, as base64 for the server (POST /api/screenshots). */
async function saveShots(files: ShotFile[]) {
  const base64 = async (b: Blob) => {
    const bytes = new Uint8Array(await b.arrayBuffer());
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  await api.saveShots(await Promise.all(files.map(async (f) => ({ path: f.path, data: await base64(f.data) }))));
}

export function App({ settings: loaded, access }: { settings: LoadedSettings; access?: Access }) {
  // every app's settings ($PAPERBOAT_HOME/settings.json through the kit's schema), live: a change anywhere shows here
  const [shared, set] = useSettings(settingsIO, loaded);
  const theme = shared.theme;
  const setTheme = useCallback((t: Theme) => set("theme", t), [set]);
  const appTheme = useTheme(theme);
  useScale(shared.scale);
  // the editor settings (theme, font, keys: Standard, Vim or Helix): settings.json's, every app's and window's
  const editor = useMemo(() => editorOf(shared), [shared]);
  const setEditor = useCallback(
    (next: EditorSettings) => {
      for (const [k, v] of Object.entries(editorPatch(next, editor))) set(k, v);
    },
    [editor, set],
  );
  const guest = useGuest(access, shared.otherFiles);
  /** A shared hub's page of somebody who may not run code: no Console, Workspace or figures. */
  const blocked = guest?.blocked;
  // what Julix works in: a folder, a hub, or nothing (the Start page); undefined till the server says
  const [info, setInfo] = useState<{
    workspace: Workspace | null;
    home: string;
    documents?: string;
    version: string;
  }>();
  const ws = guest?.workspace ?? info?.workspace ?? null;
  // an example opened in place is read-only (the server refuses every write in it too): it runs as it is, and
  // the banner's Copy makes one to change. The example: as its URL says (paperboat example open), else as the server
  // knows it ($PAPERBOAT_EXAMPLE, paperboat#85), so a window opened without ?example= has the banner and Copy too.
  const readOnly = !!ws?.readOnly;
  const example = guest ? null : (opened ?? (ws?.example ? { ...ws.example, to: undefined } : null));
  const { hubs, readHubs, recent, setRecent, readRecent } = useHubsAndRecent();
  const [localTree, setTree] = useState<{ files: Entry[] }>({ files: [] });
  const tree = guest?.tree ?? localTree;
  const [examples, setExamples] = useState<Example[]>([]); // Open example: in Ctrl K, read once (paperboat#72)
  const { state: page, dispatch } = usePage();
  const { tabs, current, preview, pinned } = page.tabs;
  const currentRef = useRef(current);
  currentRef.current = current;
  const { theirs, setTheirs, asking, held, askedAt, asked } = useTheirs();
  const { draft, draftRef, putDraft, edited, typedAt, draftOf } = useDraft(
    currentRef,
    () => dispatch({ type: "tabs/edited" }), // the first edit keeps a preview
  );
  // the cursor, for the editor's footer only (its own store: a cursor move redraws the footer)
  const cursor = useMemo(() => store({ line: 1, col: 1 }), []);
  const [hidden, setHidden] = useState<Record<PanelId, boolean>>(
    () => readStored("julix.panels", isHidden) ?? { l: false, f: false, b: false, r: false },
  );
  const { runs, state: session, detail, error: notStartedWhy, log: startLog, waits, variables, paused } = page.session;
  const { list: figures, shown } = page.figures;
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("vars");
  // the debugger: breakpoints per file (kept in the browser), and where a debug run waits
  const [breakpointsByFile, setBreakpointsByFile] = useState<Record<string, Breakpoint[]>>(
    () =>
      readStored(kept("julix.breakpoints"), (v): v is Record<string, Breakpoint[]> => !!v && typeof v === "object") ??
      {},
  );
  useEffect(() => writeStored(kept("julix.breakpoints"), breakpointsByFile), [breakpointsByFile]);
  // Files and Workspace are sized by dragging their inner edge (the kit's Panel `onWidth`): the widths are kept in the
  // browser, held to the window, and the panel fit counts them
  const [filesW, setFilesW] = usePanelWidth("julix.files", FILES_W, { mainMin: SCRIPT_MIN });
  const [workspaceW, setWorkspaceW] = usePanelWidth("julix.workspace", WORKSPACE_W, { mainMin: SCRIPT_MIN });
  // the figure pane's default: 45% of what Files and Workspace leave the editor and it (less the four 14 px
  // --gutter around and between), never so much the editor drops under its 320; the gutter to the editor sizes it
  const figWidth = () => {
    const both = innerWidth - 4 * 14 - (hidden.l ? SLIM_WIDTH : filesW) - (hidden.r ? SLIM_WIDTH : workspaceW) - 14;
    return Math.round(Math.max(320, Math.min(900, both * 0.45, both - 320)));
  };
  const [figW, setFigW] = useState(
    () => readStored("julix.figure", (v): v is number => typeof v === "number") ?? figWidth(),
  );
  useEffect(() => writeStored("julix.figure", figW), [figW]);
  // the Figure pane is there only once there is a figure to look at: a run that plotted, or a figure's card (or a
  // "→ figure n" link) clicked. Its Hide key, or its card clicked again, takes it away until then; not kept (a new
  // page, a new folder: none). While away it takes no room in the panel fit, and no slim bar is left.
  const [figureKept, setFigureOpen] = useState(false);
  // who may not run code has no figures: the pane is away meanwhile, and back with the right, as the Workspace is
  const figureOpen = figureKept && !blocked;
  const opening = useRef(false); // the pane opened just now: its panel fit, as a panel shown, once it is in the fit
  // the panels as laid out: those the window has no room for folded, one opened again lying over the script
  const fit = usePanelFit({
    hidden,
    onHidden: (h) => setHidden(h as Record<PanelId, boolean>),
    panels: blocked ? { l: filesW } : figureOpen ? { r: workspaceW, l: filesW, f: figW } : { r: workspaceW, l: filesW },
    main: SCRIPT_MIN,
    fixed: ROW_FIXED,
  });
  const laid = fit.hidden as Record<PanelId, boolean>;
  const [search, setSearch] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [dialog, setDialog] = useState<
    "settings" | "about" | "help" | "ask" | "open" | "save" | "folder" | "file" | "copy" | "trash" | null
  >(null);
  const [settingsPage, setSettingsPage] = useState<string>(); // the page Settings opens on (Help › Keyboard shortcuts: "shortcuts")
  const settings = (page?: string) => {
    setSettingsPage(page);
    setDialog("settings");
  };
  // unsaved changes before a file (or the folder or hub holding it) closes: what closes, and what then
  const [closing, setClosing] = useState<Closing | null>(null);
  const notes = useToasts();
  const { toasts, show, dismiss, fail: failed, copy } = notes;
  // a request refused because another folder or hub is open is said by the window as a whole (below), not as a failure
  const fail = useCallback<typeof failed>((e, title) => (isOtherPlace(e) ? -1 : failed(e, title)), [failed]);
  // somebody renamed the file open here: said once
  const renamed = guest?.renamed;
  useEffect(() => {
    if (renamed) show(toast("julix.msg.file-renamed", renamed));
  }, [renamed, show]);
  // Podman starting, failing or lacking its machine, a lease that runs natively on a Mac, a failed download: the kit says them
  const engine = useEngineNotices(listenEngine, {
    show,
    dismiss,
    app: "julix",
    makeMachine: api.makeMachine,
    retry: (r) => (r.startsWith("julia@") ? () => api.startSession().catch(fail) : undefined),
  });
  const starting = useRef<number | null>(null); // the "Starting Julia" toast, till the session is up or gave up
  const { notStarted, cleared } = useNotStarted(show, fail, dismiss, engine.said);
  const switching = useRef(false); // this page moves the server to another folder: it reloads itself
  const opener = useOpening(); // a folder or hub on its way: Start, the well and Connect to a hub say so

  const [apps, setApps] = useState<AppEntry[]>([]);
  useEffect(() => {
    if (!guestMode) api.apps().then(setApps, () => {});
  }, []);
  useEffect(() => writeStored("julix.panels", hidden), [hidden]);
  useEffect(() => {
    if (!guestMode) writeStored("julix.pinned", [...pinned]);
  }, [pinned]);
  useEffect(() => {
    if (guestMode) return;
    writeStored("julix.tabs", tabs);
    writeStored("julix.current", current);
    writeStored("julix.preview", preview);
  }, [tabs, current, preview]);
  const toggle = fit.toggle; // a side panel shown or hidden (`hide`), or the other way round
  // the Figure pane's own: shown (when it was away, a figure's card clicked) or taken away, never a slim bar
  const openFigure = () => {
    if (figureOpen) toggle("f", false);
    else {
      opening.current = true;
      setFigureOpen(true);
    }
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once the pane is in the fit; `toggle` is stable
  useLayoutEffect(() => {
    if (figureOpen && opening.current) {
      opening.current = false;
      toggle("f", false);
    }
  }, [figureOpen]);
  const closeFigure = () => {
    opening.current = false;
    setFigureOpen(false);
  };
  const showFigure = (f: FigureRef) => {
    boards.close();
    dispatch({ type: "figures/show", shown: f });
    openFigure();
  };
  // the Figure's key (Ctrl Alt F, View, the Panels key): away it shows the figure last shown, if any; shown it hides;
  // folded for want of room it opens as any panel does
  const lastMade = useRef<string | null>(null); // the run whose plot opened the pane: its later news doesn't open it again
  function figureMade(run: string) {
    if (lastMade.current === run) return;
    lastMade.current = run;
    openFigure();
  }
  const shownFigure = shown && figures.find((f) => f.run === shown.run && f.n === shown.n);
  const panelToggle = (id: string, hide?: boolean) => {
    boards.close(); // a panel is the work's: the Board makes way for it
    if (id !== "f") return toggle(id, hide);
    if (!figureOpen) {
      if (hide === true) return;
      if (shownFigure) openFigure();
      else show(toast("julix.msg.no-figure-yet"));
    } else if (hide === true || (hide === undefined && fit.shown("f") && fit.overlay !== "f")) closeFigure();
    else toggle("f", hide);
  };
  const panelShown = (id: string) => (id === "f" ? figureOpen && fit.shown("f") : fit.shown(id));
  // focus mode's key left the Board: the focus goes to the script, the main view it shows
  const leftByFocus = useRef(false);
  // The Board (julix#224 stage 5): in place of the script, the Figure pane and the Console, with Files and the
  // Workspace panel slim bars at its sides. Both views stay laid out, one over the other (the kit's BoardSwitch): the
  // switch is a cross-fade on --glide and lays nothing out, and going back finds every panel as it was. The Board key
  // (Alt B) shows the Board used last and goes back; a variable's row or a figure's card dragged out of the Workspace
  // panel shows it too (stage 6).
  const boards = useBoards({
    root: ws?.root ?? null,
    figures,
    variables,
    show,
    fail,
    // focus mode's key takes the focus to the script, as what had it may be in a panel that key collapses
    refocus: () => {
      if (!leftByFocus.current) return false;
      leftByFocus.current = false;
      const v = editorView();
      if (v?.dom.isConnected) v.focus();
      else document.querySelector<HTMLElement>(".panel.ed")?.focus({ preventScroll: true });
      return true;
    },
  });
  const boardsNow = useRef(boards);
  boardsNow.current = boards;
  // Focus mode (Ctrl Shift F, View › Focus mode; paperboat-ui#67): Files, Figure, Console and Workspace collapse, the
  // script stays; the same key opens them again as they were (their sizes are kept while collapsed)
  const focusMode = useFocusMode({
    hidden,
    // focus mode hears its key itself (ahead of the registry): either way it shows the work, so it leaves the Board
    onHidden: (h) => {
      leftByFocus.current = boards.on;
      boards.close();
      setHidden(h as Record<PanelId, boolean>);
    },
    remember: "julix.focus",
  });
  const guestNow = useRef(guest);
  guestNow.current = guest;
  // the run dock (julix#273, julix#277): in the bay's bottom edge, in the script's view and in the Board's, so a run is
  // started, stopped and restarted from either. Both are drawn (the view not shown is inert, as its panels are) and
  // they are one dock: its open state is held here, and only the one on show may change it (a dock under the inert
  // view must not close what the other is being used in) and has the page's Run controls (Ctrl .).
  const [dockOpen, setDockOpen] = useState(false);
  const runDock = (on: boolean) => (
    <RunNotch
      session={session}
      detail={detail}
      waits={waits}
      runs={runs}
      paused={paused}
      debugging={debugging}
      script={isJl ? current : null}
      front={current}
      notText={notText}
      runtime={julia && `julia ${julia.version}`}
      blocked={blocked}
      shared={!!guest}
      error={notStartedWhy}
      onRun={() => run("file")}
      onCell={runCellAtCursor}
      onInterrupt={interrupt}
      onRestart={restart}
      onRuntimes={
        guest
          ? undefined
          : () => {
              api.manageRuntimes().catch(fail);
            }
      }
      onDebug={command}
      onLine={showLine}
      handle={on ? notch : undefined}
      open={dockOpen}
      onOpenChange={on ? setDockOpen : undefined}
    />
  );
  // a results file (.pbr) isn't text: it is loaded as a variable of the session, whose signals the Workspace lists. With
  // no Julia running it is offered first, as loading it runs code; and one saved from a Board opens as a Board again
  // (once: opened again, the Board it made is shown while it is there)
  const adopted = useRef(new Map<string, string>());
  const loadResults = (p: string) =>
    api.loadResults(p).then(() => {
      setWorkspaceTab("vars");
      setHidden((h) => (h.r ? { ...h, r: false } : h));
    }, fail);
  const reading = useRef(new Set<string>()); // a double click opens it once
  const openResults = (p: string) => {
    if (reading.current.has(p)) return;
    reading.current.add(p);
    const name = baseName(p);
    const load = { label: "Load as a variable", run: () => void loadResults(p) };
    resultsFiles
      .open(p)
      .manifest()
      .then(
        ({ manifest }) => ({ board: boardOf(manifest), loads: !blocked && manifest.kind === "results" }),
        () => ({ board: null, loads: false }),
      )
      .then(async ({ board, loads }) => {
        if (loads && !board && page.session.state !== "stopped") return loadResults(p);
        show({
          ...toast("julix.msg.results-file", { name }),
          actions: board
            ? [
                {
                  label: "Open in Board",
                  primary: true,
                  run: () => {
                    const b = boardsNow.current;
                    const had = adopted.current.get(p);
                    const there = had !== undefined ? b.list.find((x) => x.file === b.fileOf(had)) : undefined;
                    const made = there ? { file: there.file, name: there.board.name } : b.adopt(board);
                    adopted.current.set(p, made.file);
                    b.open(made.file);
                    show(toast("julix.msg.board-opened", { name, board: made.name }));
                  },
                },
                ...(loads ? [load] : []),
              ]
            : loads
              ? [{ ...load, primary: true }]
              : [],
        });
      })
      .finally(() => reading.current.delete(p));
  };
  // a mesh file is the figure of itself, which Julia draws (the run's end shows it): opening one runs code, so where
  // Julia waits for a person's first run it is asked first, and it is said to who may not run any
  const openMesh = (p: string) => {
    if (blocked) return void show({ title: blocked });
    const draw = () => {
      boards.close();
      api.mesh(p).then((r) => r.figure && showFigure(r.figure), fail);
    };
    if (session !== "stopped" || !waits) return draw();
    setAsk({
      title: `Start Julia to show ${baseName(p)}?`,
      note: waits.changed.length ? `${waitsShort(waits)}.` : undefined,
      ok: "Start Julia",
      run: draw,
    });
  };
  const { open, keep } = useOpen(editor.previewTabs, openResults, openMesh);
  /** A file opened by its name on a shared hub's page: a mesh, and a results file where its reader may run code, as on
   *  the desktop; any other in the hub's own way (its app shows it). */
  const guestOpen = (p: string) => {
    if (isMesh(p)) openMesh(p);
    else if (isResults(p) && !blocked) openResults(p);
    else void guest?.open(p);
  };
  // a script shown for a run (where it failed or stopped): in a shared hub by its own way of showing one
  const showScript = useCallback(
    (p: string, how?: How) => {
      const g = guestNow.current;
      if (!g) open(p, how);
      else void g.open(p);
    },
    [open],
  );
  // a script's line (the run notch's error): its file shown, the cursor on the line
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list (setters, dispatch, refs) is stable or read when it runs; the list is what rebuilds it
  const showLine = useCallback(
    (p: string, line: number) => {
      showScript(p, "look");
      // shortcut: a file opened just now gets the cursor if it has loaded within 300 ms; else it shows from its start
      setTimeout(() => {
        const v = editorView();
        if (!v || (guestNow.current ?? { doc: docRef.current }).doc?.path !== p || line > v.state.doc.lines) return;
        const at = v.state.doc.line(line).from;
        v.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: "center" }) });
        v.focus();
      }, 300);
    },
    [showScript],
  );
  const stopped = useStopped({ open: showScript, currentRef, setWorkspaceTab, setHidden });
  const reload = useCallback(() => api.tree().then(setTree, fail), [fail]);
  const reloadFigures = useCallback(
    () =>
      api.figures().then(
        (list) => dispatch({ type: "figures/list", list }),
        () => {},
      ),
    [dispatch],
  );
  // figures deleted (a card's ×, Delete on it) and cleared (the Figure pane's key): client/figure/useFigureRemoval.ts
  const removal = useFigureRemoval({
    figures,
    boards,
    show,
    fail,
    reload: reloadFigures,
    gone: (taken) => {
      if (shown && taken.some((f) => f.run === shown.run && f.n === shown.n)) closeFigure();
    },
  });
  useFirstLoad({
    readHubs,
    readRecent,
    setExamples,
    setInfo,
    starting,
    show,
    notStarted,
    open,
    reload,
    reloadFigures,
    stopped,
    fail,
  });
  // the right is gone: what said a session was starting, or didn't, would stay up for good
  const unsaid = useCallback(() => {
    if (starting.current !== null) dismiss(starting.current);
    starting.current = null;
    cleared();
    // nor has a question about stopping or starting Julia anything left to do
    setAsk((a) => (a && ["Stop", "Restart", "Start Julia"].includes(a.ok) ? null : a));
  }, [dismiss, cleared]);
  useSharedSession({
    on: !!access && !guest?.over,
    may: !!guest && !guest.blocked,
    actor: access?.actor,
    reloadFigures,
    stopped,
    unsaid,
  });

  // the shown script's copy at the share, while the open hub is shared (useHostLive.ts)
  const liveFile = useRef<LiveFile | null>(null);
  const [share, setShare] = useState(0);
  const scripts = useDocument({
    ws: guest ? null : ws,
    readOnly,
    live: liveFile,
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
  });
  const {
    doc: localDoc,
    docRef,
    editorKey,
    docStates,
    fromDisk,
    reread,
    save,
    keepMine,
    saveOnto,
    guard,
    closeTabs,
    close: localClose,
    discard,
    saveOf,
    settle,
    moved,
    unsavedAt: localUnsaved,
    unsavedTexts,
    whyNot,
    resume: resumeDocument,
    letGo,
    letGone,
    textNow: localTextNow,
    text: localText,
    focusWhenShown,
  } = scripts;

  const doc = guest ? guest.doc : localDoc;
  /** The script shown, once it has come: till then the page still holds the one before it, and nothing of that is run
   *  or saved as under this one's name. */
  const arrived = doc && !doc.left && doc.path === current ? doc : null;
  const text = guest ? (guest.doc?.text ?? "") : localText;
  const textNow = guest ? () => text : localTextNow;
  const close = guest?.close ?? localClose;
  const unsavedAt = guest
    ? (p: string) => guest.doc?.path === p && guest.connection?.session.status().head !== "saved"
    : localUnsaved;
  // the line over a script that names packages you don't have
  const script = guest ? guest.path : doc?.path;
  const needs = useScriptNeeds({
    path: !blocked && script && !doc?.notText && extOf(script) === "jl" ? script : null,
    here: !!doc,
    text: textNow,
    guest: !!guest && !guest.host,
    fail,
  });
  // live: files (anyone's changes), runs, the variables, the session
  useServerEvents({
    needs: needs.heard,
    dispatch,
    current: currentRef,
    starting,
    switching,
    reload: guest ? guest.work.relist : reload,
    reread,
    reloadFigures,
    shared: setShare,
    figureMade,
    stopped,
    notStarted,
    cleared,
    moved: () => {
      // another folder or hub, or something not saved: below, so the page is never told to load twice
      if (isAway() || unsavedTexts().length || boards.unsent()) return;
      leaveExample();
      location.reload();
    },
    show,
    fail,
  });

  const running = isRunning(page.session);
  // Closing the last window ends the server, and what runs with it: the browser, or the Paperboat window, asks first
  // ("is still working", Keep open or Close anyway). Switching to another app ends nothing: it asks nothing.
  useEffect(() => {
    if (!running || guest) return;
    const ask = (e: BeforeUnloadEvent) => {
      if (lastWindow() && !toAnotherApp()) e.preventDefault();
    };
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [running, guest]);

  useDeepLink({ open, switching, fail });

  // ── another folder or hub is open ── another window opened it. A window with everything saved is loaded again for
  // it; one with something not saved keeps that and waits for its own (OtherPlace.tsx), and goes on once it is back
  const away = useSyncExternalStore(onPlace, isAway);
  const unsaved = unsavedTexts().length > 0 || boards.unsent();
  const waited = useRef(false);
  const goOn = useRef(() => {});
  goOn.current = () => {
    reload();
    reloadFigures();
    boards.resume();
    resumeDocument();
    api.workspace().then((v) => {
      setInfo(v);
      dispatch({ type: "opened", state: v.session, detail: v.detail, error: v.error, log: v.log, waits: v.waits });
      readRun(dispatch, stopped);
    }, fail);
  };
  useEffect(() => {
    if (!away) {
      if (waited.current) goOn.current();
      waited.current = false;
    } else if (switching.current)
      return; // this window's own switch: it loads itself again
    else if (unsaved) waited.current = true;
    else {
      leaveExample();
      location.reload();
    }
  }, [away, unsaved]);

  const hostLive = useHostLive({
    file: liveFile,
    share,
    on: !guest && ws?.kind === "hub" && !ws.readOnly && !away,
    current,
    currentRef,
    docs: scripts,
    draftRef,
    theirs,
    held,
    setTheirs,
    renamed: (from, to) => dispatch({ type: "tabs/moved", from, to }),
  });
  /** The shown script's words are written by the share. */
  const onShare = !!hostLive.connection;

  // the one file workflow: the server switches the workspace (a folder, a hub, none), the page reloads on it
  const home = info?.home;
  const systemDialogs = guest ? undefined : shell();
  // where to save a file: the system's dialog, or the path typed in a browser (New script, Save the figure)
  const pickSave = usePickSave();
  const {
    switchTo,
    openAbs,
    pickLocal,
    openFile,
    openFolder,
    offer,
    offerExample,
    openExample,
    copyTo,
    copyExample,
    connect,
    closeWorkspace,
    openRecent,
    recentItems,
    hub,
    pickHub,
  } = useWorkspace({
    ws,
    home,
    example,
    examples,
    setExamples,
    hubs,
    readHubs,
    recent,
    setRecent,
    setDialog,
    show,
    fail,
    guard,
    switching,
    systemDialogs,
    open,
    opener,
  });
  /** The shown script saved, when something of it isn't in its file. */
  const saveShown = () => {
    if (current && (draftRef.current !== null || onShare)) save(current, textNow());
  };
  const saveNow = () => (guest ? guest.save() : saveShown());
  // Save as onto another file of the folder. What is unsaved there goes with it, which no picker's own Replace knows:
  // asked here, first (julix#340)
  const saveOver = (p: string, body: string, saved?: () => void) => {
    const go = () =>
      saveOnto(p, body).then(() => {
        saved?.();
        reload();
        open(p);
      }, fail);
    if (!unsavedAt(p)) go();
    else
      setAsk({
        help: HELP.unsaved,
        title: `Replace ${baseName(p)}?`,
        note: `${baseName(p)} has unsaved text here. Replacing the file drops that text too.`,
        ok: "Replace",
        danger: true,
        wait: true,
        run: go,
      });
  };
  // the hub picker's Save. A script that is in the trash or gone leaves its tab to the new file, as a guest's does
  const savePicked = (p: string) => {
    if (!arrived) return; // another script was asked for while the picker was open
    const from = arrived.path,
      body = textNow();
    if (!scripts.astray(from)) {
      if (p === from) save(p, body);
      else saveOver(p, body);
    } else if (p === from)
      saveOnto(p, body).then(() => reread(p), fail); // made anew under its own name
    else
      saveOver(p, body, () => {
        discard(from);
        dispatch({ type: "tabs/close", paths: [from] });
      });
  };
  // Save as…: in a hub, our picker over it; in a Paperboat window, the system's dialog; in a browser, a download
  const saveAs = () => {
    if (guest) return guest.work.saveAs();
    if (!current || !arrived) return; // as a run: the script shown, not before it is
    const body = textNow();
    if (ws?.kind === "hub") return setDialog("save");
    if (systemDialogs) {
      systemDialogs.pickSave(baseName(current), TYPES, "Save as").then((p) => {
        const rel = p && ws && inside(ws.root, p);
        if (rel && ws && readOnly) show(toast("julix.msg.save-as-into-example", { folder: ws.name }));
        else if (rel === current)
          save(current, body); // onto itself: a save, which asks over a change on disk
        else if (rel) saveOver(rel, body);
        else if (p) switchTo(null, () => api.saveAs(p, body), false); // the old file keeps what it had on disk
      }, fail);
      return;
    }
    download(baseName(current), new Blob([body], { type: "text/plain" }));
  };
  const {
    debugging,
    command,
    interrupt,
    restart,
    notch,
    run,
    setBreakpoints,
    toggleBreakpoint,
    moveBreakpoints,
    bpItems,
    runConsole,
    runCellAtCursor,
  } = useRuns({
    // a shared hub's page runs what it shows: what is typed there is saved first. So is the host's, on a share's copy,
    // though a save that fails holds no run of theirs up
    before: guest
      ? () => (guest.blocked ? Promise.resolve(false) : guest.work.settle())
      : onShare && current
        ? () =>
            save(current, textNow()).then(
              () => true,
              () => true,
            )
        : undefined,
    shared: guest ? { me: guest.me, others: guest.others } : undefined,
    asking,
    draftRef,
    doc: arrived,
    save,
    keep,
    textNow,
    cursor,
    breakpointsByFile,
    setBreakpointsByFile,
    setHidden,
    setAsk,
    show,
    fail,
  });

  const {
    revealed,
    appLabels,
    askFolder,
    chosenFiles,
    drops,
    fileSteps,
    making,
    menuFor,
    newFolder,
    newScript,
    openAny,
    openSwitcher,
    pickFolder,
    restoredHere,
    setAskFolder,
    setChosenFiles,
    setMaking,
    setSwitcher,
    setTrashVersion,
    showFiles,
    strip,
    switcher,
    tabItems,
    trashList,
    treeActions,
    treeView,
    undoWords,
  } = useFiles({
    ws,
    readOnly: !guest && readOnly,
    home,
    tree,
    recent,
    apps,
    shared,
    docStates,
    settle: guest ? guest.work.settle : settle,
    moved: guest ? guest.work.moved : moved,
    unsavedAt,
    open: guest ? guestOpen : open,
    focusWhenShown: guest?.work.focusWhenShown ?? focusWhenShown,
    keep,
    closeTabs: guest?.work.closeTabs ?? closeTabs,
    reload: guest ? guest.work.relist : reload,
    guest: guest?.work,
    switchTo,
    systemDialogs,
    pickSave: pickSave.pick,
    setAsk,
    setHidden,
    toggle,
    show,
    fail,
    copy,
  });

  useRunKeys({ run, paused, debugging, command, setDialog });

  // Screenshot and annotate (the kit's): Save writes into the folder's screenshots/; none in an example
  const shot = useScreenshot({
    app: "julix",
    folder: ws?.name,
    save: ws && !guest && !readOnly ? saveShots : null,
    // the folder's files, so a name that is taken is asked about before it is replaced
    existing: () => files(tree.files),
    notify: show,
  });

  // the command registry: the menu bar, the command search and the shortcuts read it (REBRAND "Menu bar")
  const view = editorView;
  const registry: Command[] = julixCommands({
    ws,
    readOnly,
    current,
    preview,
    doc: !!doc && !doc.notText,
    notText: !!doc?.notText && doc.path === current,
    hubs: hubs.length > 0,
    recent: guest?.recent ?? recentItems,
    undo: {
      files: !!undoWords.files,
      undo: undoWords.undo,
      redo: undoWords.redo,
      canUndo: fileSteps.canUndo,
      canRedo: fileSteps.canRedo,
    },
    editor,
    setEditor,
    shown: panelShown,
    focus: {
      on: focusMode.on,
      onToggle: focusMode.toggle,
    },
    board: { on: boards.on, onToggle: boards.toggle },
    figure: { shown: !!shownFigure && figureOpen, onClear: () => shownFigure && removal.clear(shownFigure) },
    theme,
    running,
    debugging,
    chosen: chosenFiles.length,
    examples,
    on: {
      newScript: () => newScript(),
      openFile,
      openFolder,
      connect,
      save: saveNow,
      saveAs,
      closeFile: () => {
        if (current) close(current);
      },
      closeWorkspace,
      settings,
      undoFiles: () => {
        void fileSteps.undo();
      },
      redoFiles: () => {
        void fileSteps.redo();
      },
      undoScript: () => {
        const v = view();
        if (v) undo(v);
      },
      redoScript: () => {
        const v = view();
        if (v) redo(v);
      },
      find: () => {
        const v = view();
        if (v) openSearchPanel(v);
      },
      files: () => {
        boards.close();
        showFiles();
      },
      switchApp: guest ? () => setSwitcher(guest.hub?.targets ?? []) : openSwitcher,
      search: () => setSearch((x) => !x),
      toggle: (s) => panelToggle(s),
      setTheme,
      run: () => run("file"),
      cell: () => runCellAtCursor(),
      debug: () => run("file", undefined, 1, true),
      controls: () => notch.current?.toggle(),
      interrupt,
      restart,
      runtimes: () => {
        api.manageRuntimes().catch(fail);
      },
      make: () => setMaking(chosenFiles),
      docs: openDocs,
      help: () => setDialog("help"),
      // Ctrl / in the script is the editor's (comment the lines); everywhere else it opens Settings › Shortcuts
      shortcuts: () => {
        if (!document.activeElement?.closest('.cm-content[contenteditable="true"]')) settings("shortcuts");
      },
      manual: () => {
        window.open("https://github.com/paperboatlab/julix#readme", "_blank", "noopener");
      },
      about: () => setDialog("about"),
      keep: (p) => keep(p),
      // an example's window: its own folder. A shared hub's page copies the example into the hub
      openExample: (id) => {
        const e = guest && examples.find((x) => x.id === id);
        if (e) guest.work.copyExample(e, show);
        else void openExample(id);
      },
      offerExample,
    },
  });
  const commands = (
    guest
      ? [...registry.filter(offered(guest)).map((c) => guestCommand(c, guest)), ...signOutCommands(guest)]
      : registry.concat(shot.commands)
  ).map((c) => {
    if (!boards.on || c.id !== "edit.undo") return c;
    return {
      ...c,
      label: "Undo Board change",
      enabled: !!boards.undo,
      why: "No Board removal of yours to undo.",
      run: () => boards.undo?.(),
    };
  });
  useShortcuts(commands);
  // what other apps offer and what isn't installed, from Paperboat's list
  const fromPaperboat = usePaperboatRows({
    app: APP,
    read: guest ? hubPage.list : api.list,
    listen: events,
    searching: search,
    plan: api.examplePlan,
    install: async (pkg) => setExamples(await api.installExamplePackage(pkg)),
    show,
    guest: guest ? { apps: guest.hub?.targets.map((t) => t.app) ?? [] } : undefined,
    openApp: (app) => {
      const theirs = guest?.hub?.targets.find((t) => t.app === app);
      if (guest) return void (theirs && guest.navigate(theirs.url));
      openInApp({ app, label: appLabels[app] ?? app }, () => api.appPage(app), {
        mode: shared.open,
        before: settle,
        path: "",
      }).catch(fail);
    },
    showApps: () => void api.showApps().catch(fail),
    openExample: (id) => void openExample(id),
    offerExample,
  });
  const ownItems = searchItemsOf({
    files: files(tree.files),
    variables,
    figures,
    commands,
    open: (p) => (guest ? guestOpen(p) : void openAny(p, "look")),
    showVariables: () => {
      setWorkspaceTab("vars");
      toggle("r", false);
    },
    showFigure,
  });
  const searchItems = [
    ...ownItems,
    ...fromPaperboat.items,
    ...settingItems(SETTING_PAGES, (page) => settings(page)),
    ...GUIDE_ITEMS,
  ];
  // the hubs are read again as anything that shows them opens
  useEffect(() => {
    if (!guestMode && (search || dialog === "settings")) readHubs();
  }, [search, dialog, readHubs]);

  // the shown file isn't text (its tab says so): nothing of it is edited, saved or run
  const notText = !!doc?.notText && doc.path === current;
  const isJl = !!current && extOf(current) === "jl" && !notText;
  const scriptCells = useMemo(() => (isJl ? cells(text) : []), [isJl, text]);
  const julia = runs.findLast((r) => r.runtime)?.runtime;
  // in a window too narrow for the bar's keys: icons only (the kit's useBarFit; the menus one Menu key)
  const bar = useBarFit();

  // what closing the window would lose, said to whoever closes it (useUnsaved.ts)
  useUnsaved({ unsaved: unsavedTexts, whyNot, settle, letGone, boards: () => boardsNow.current, guest });

  return (
    <DocsScope docs={docsAt()}>
      {/* the kit's own toasts link Learn more to Julix's docs */}
      <div className="win frame">
        {!guest && <Morph app="julix" label="Julix" before={settle} />}
        <TopBar
          guest={guest}
          julia={guest ? { blocked, interrupt, restart } : undefined}
          barRef={bar}
          running={running}
          commands={commands}
          ws={ws}
          home={home}
          recent={guest?.recent ?? recentItems}
          hubs={hubs}
          opening={opener.opening}
          onOpenFolder={openFolder}
          onCloseWorkspace={closeWorkspace}
          // before the Launcher takes the window to another hub: what is typed is asked about first
          onLeave={(go) => {
            if (guest) guest.leave(go);
            else guard(ws?.kind === "hub" ? "the hub" : "the folder", go);
          }}
          onFiles={showFiles}
          notes={notes}
          shown={panelShown}
          onToggle={panelToggle}
          board={ws ? { on: boards.on, onToggle: boards.toggle } : undefined}
        />

        {info && !ws && (
          <main className="ws start">
            <div className="mid bay" ref={tipsRef}>
              <section className="panel start-card" data-help={HELP.start}>
                <Start
                  app="Julix"
                  noun="script"
                  nouns="scripts"
                  hubs={hubs.length > 0}
                  recent={recent}
                  home={home}
                  opening={opener.opening}
                  onOpenFolder={openFolder}
                  onOpenFile={openFile}
                  onNew={() => newScript()}
                  onConnect={connect}
                  onRecent={openRecent}
                  onDrop={(e) => {
                    // a Paperboat window gives a dropped file's path; a browser can't say where it lives: type it
                    const f = e.dataTransfer.files[0] as (File & { path?: string }) | undefined;
                    const dropped = f?.path;
                    if (f && dropped) {
                      if (f.type || /\.\w+$/.test(f.name)) openAbs(dropped);
                      else
                        switchTo({ name: baseName(dropped), path: dropped }, () =>
                          api.workIn({ kind: "folder", path: dropped }),
                        );
                    } else setDialog(f && /\.\w+$/.test(f.name) ? "file" : "folder");
                  }}
                />
              </section>
            </div>
          </main>
        )}
        {ws && (
          <BoardSwitch
            className="ws-switch"
            showBoard={boards.on}
            board={
              (boards.on || boards.list.length > 0 || boards.dragging) &&
              boards.shown && (
                <div className="ws board-ws">
                  <Panel
                    name="Files"
                    side="left"
                    hidden
                    icon="folder"
                    width={FILES_W}
                    onHidden={() => {
                      boards.close();
                      toggle("l", false);
                    }}
                  />
                  <div className="mid bay" ref={tipsRef}>
                    <BoardView
                      boards={boards}
                      figures={figures}
                      variables={variables}
                      home={home}
                      backTo={current ? baseName(current) : "the script"}
                      onSave={(b, cards) =>
                        saveBoard(b, {
                          ...cards,
                          ws,
                          documents: info?.documents,
                          home,
                          version: info?.version,
                          pickSave: pickSave.pick,
                          ask: setAsk,
                          saved: guest?.work.relist,
                          show,
                          fail,
                        })
                      }
                    />
                    {runDock(boards.on)}
                  </div>
                  {!blocked && (
                    <Panel
                      name="Workspace"
                      side="right"
                      hidden
                      icon="a-variables"
                      width={WORKSPACE_W}
                      onHidden={() => {
                        boards.close();
                        toggle("r", false);
                      }}
                    />
                  )}
                </div>
              )
            }
          >
            <main className="ws">
              <FilesPanel
                {...fit.panel("l")}
                width={filesW}
                onWidth={setFilesW}
                files={tree.files}
                people={guest?.hub?.files}
                readOnly={guest ? guest.sealed || guest.over : readOnly}
                onNewScript={() => newScript("")}
                onNewFolder={() => newFolder("")}
                more={[
                  ...fileStepMenu(fileSteps),
                  "-",
                  trashMenuItem(trashList?.list.length ?? 0, () => setDialog("trash")),
                ]}
                actions={guest ? { ...treeActions, onOpen: (e) => guestOpen(e.path) } : treeActions}
                drops={drops}
                menu={menuFor}
                reveal={revealed}
                treeView={treeView}
                onChosen={setChosenFiles}
                ws={ws}
                home={home}
              />

              <div className="mid bay" ref={tipsRef}>
                {example && (
                  <ExampleBanner
                    name={example.name}
                    pkg={examplePackage(
                      examples.find((x) => x.id === example.id && x.source !== "index") ?? {
                        package: null,
                        version: null,
                      },
                    )}
                    folder={example.to && tilde(example.to, home)}
                    onCopy={copyExample}
                  />
                )}
                {needs.line}
                <Split
                  className={`top${laid.f || !figureOpen ? " fig-hidden" : ""}${figureOpen ? "" : " fig-away"}`}
                  sized="end"
                  size={!figureOpen ? 0 : laid.f ? SLIM_WIDTH : figW}
                  defaultSize={figWidth()}
                  min={320}
                  otherMin={SCRIPT_MIN}
                  onSize={setFigW}
                  onHidden={closeFigure}
                  label="Figure width"
                >
                  <ScriptPanel
                    guest={guest}
                    live={guest ? undefined : hostLive}
                    unavailable={guest?.unavailable ?? false}
                    apps={apps}
                    openOther={(p) => void openAny(p, "keep", true)}
                    strip={strip}
                    onShow={guest?.open ?? ((p) => open(p, "look"))}
                    onClose={close}
                    tabMenu={tabItems}
                    onKeep={keep}
                    unsavedAt={unsavedAt}
                    isJl={isJl}
                    bpItems={bpItems}
                    readOnly={readOnly || !!guest?.over}
                    onNewScript={() => newScript("")}
                    doc={doc}
                    editorKey={editorKey}
                    docStates={docStates}
                    text={textNow()}
                    onEdit={edited}
                    cursor={cursor}
                    cells={scriptCells}
                    editor={editor}
                    breakpoints={breakpointsByFile}
                    onBreakpoint={toggleBreakpoint}
                    onBreakpointsMoved={moveBreakpoints}
                    onFigure={(run, n) => showFigure({ run, n })}
                    appTheme={appTheme}
                    onSaveAs={saveAs}
                    run={{
                      cell: (c, l) => run("cell", c, l),
                      line: (c, l) => run("line", c, l),
                      file: () => run("file"),
                      save: guest?.save ?? saveShown,
                    }}
                  />

                  <FigurePanel
                    {...fit.panel("f")}
                    hidden={figureOpen && laid.f}
                    away={!figureOpen}
                    onHidden={(h) => (h ? closeFigure() : toggle("f", false))}
                    width={figureOpen ? figW : 0}
                    onSave={(f) =>
                      saveFigure(f, {
                        ws,
                        documents: info?.documents,
                        home,
                        pickSave: pickSave.pick,
                        ask: setAsk,
                        show,
                        fail,
                      })
                    }
                    onClear={removal.clear}
                  />
                </Split>

                {/* the run dock stands in the console's strip, before its line in the tab order, which keeps Tab for
              completion */}
                <Console
                  dock={runDock(!boards.on)}
                  blocked={blocked}
                  runs={runs}
                  running={running}
                  state={session}
                  failed={!!notStartedWhy}
                  waits={waits}
                  log={startLog}
                  hidden={hidden.b}
                  onHidden={(h) => toggle("b", h)}
                  onRun={runConsole}
                  onInterrupt={interrupt}
                  onFigure={(run, n) => showFigure({ run, n })}
                />
              </div>

              {!blocked && (
                <Panel
                  help={HELP.workspace}
                  name="Workspace"
                  count={julia ? `julia ${julia.version}` : session === "starting" ? "starting…" : ""}
                  side="right"
                  {...fit.panel("r")}
                  icon="a-variables"
                  width={workspaceW}
                  onWidth={setWorkspaceW}
                  mainMin={SCRIPT_MIN}
                  defaultWidth={WORKSPACE_W}
                >
                  <WorkspacePanel
                    tab={workspaceTab}
                    onTab={setWorkspaceTab}
                    variables={variables}
                    figures={figures}
                    shown={figureOpen ? shown : null}
                    onCopy={copy}
                    onError={fail}
                    onDragOut={ws ? boards.startDrag : undefined}
                    onShow={(f) => {
                      // the card that is selected, clicked again: deselected, and the pane next to the script closes
                      if (figureOpen && fit.shown("f") && shown?.run === f.run && shown.n === f.n) closeFigure();
                      else showFigure(f);
                    }}
                    onRemove={removal.remove}
                    paused={!!paused}
                    debug={
                      <Debug
                        paused={paused}
                        debugging={debugging}
                        current={isJl ? current : null}
                        breakpoints={breakpointsByFile}
                        onStart={() => run("file", undefined, 1, true)}
                        onCommand={command}
                        onBreakpoints={setBreakpoints}
                        onOpen={(p) => showScript(p, "look")}
                        onError={fail}
                      />
                    }
                  />
                </Panel>
              )}
            </main>
          </BoardSwitch>
        )}
        {removal.asking && <AskDialog ask={removal.asking} onClose={removal.closeAsk} />}

        <WindowDialogs
          guest={guest}
          dialog={dialog}
          setDialog={setDialog}
          ws={ws}
          home={home}
          readOnly={readOnly}
          show={show}
          fail={fail}
          switcher={switcher}
          setSwitcher={setSwitcher}
          appLabels={guest?.hub?.labels ?? appLabels}
          openAny={(p) => openAny(p, "keep", true)}
          shared={shared}
          set={set}
          settle={settle}
          search={search}
          setSearch={setSearch}
          searchItems={searchItems}
          picked={pickedFiles(chosenFiles)}
          examples={examples}
          ask={ask}
          setAsk={setAsk}
          offer={offer}
          making={making}
          setMaking={setMaking}
          pickFolder={pickFolder}
          reload={guest ? guest.work.relist : reload}
          askFolder={askFolder}
          setAskFolder={setAskFolder}
          settingsPage={settingsPage}
          editor={editor}
          setEditor={setEditor}
          hub={hub}
          julia={julia}
          failed={!!notStartedWhy}
          commands={commands}
          connect={connect}
          closeWorkspace={closeWorkspace}
          trashList={trashList}
          restoredHere={restoredHere}
          setTrashVersion={setTrashVersion}
        />
        {fromPaperboat.offer && <HelpScope id={HELP["example-offer"]}>{fromPaperboat.offer}</HelpScope>}
        {!guest && (
          <>
            {pickSave.element}
            <OpenDialogs
              dialog={dialog}
              onClose={() => setDialog(null)}
              hubs={hubs}
              onLocal={pickLocal}
              onConnect={connect}
              pickHub={pickHub}
              files={tree.files}
              current={current}
              onOpen={(p) => open(p)}
              onSave={savePicked}
              onFolder={(p) => switchTo({ name: baseName(p), path: p }, () => api.workIn({ kind: "folder", path: p }))}
              onCopy={copyTo}
              onFile={openAbs}
            />
            <DocumentDialogs
              closing={closing}
              onClosing={() => setClosing(null)}
              theirs={theirs}
              setTheirs={setTheirs}
              held={held}
              keepMine={keepMine}
              saveOf={saveOf}
              discard={discard}
              putDraft={putDraft}
              fromDisk={fromDisk}
            />
            {shot.element}
          </>
        )}
        {away && unsaved && !switching.current && ws && (
          <OtherPlace
            own={ws}
            unsaved={unsavedTexts}
            board={boards.unsent()}
            discard={() => {
              letGo();
              leaveExample();
              location.reload();
            }}
          />
        )}
        {guest?.ended}
        <DocsWindow docs={docsWindow} shortcuts={() => settings("shortcuts")} />
        <Toasts toasts={toasts} onDismiss={dismiss} />
        {!guest && (
          <HelpScope id={HELP["server-gone"]}>
            <ServerGone app="Julix" />
          </HelpScope>
        )}
      </div>
    </DocsScope>
  );
}
