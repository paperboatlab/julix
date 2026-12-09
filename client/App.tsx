// Julix's page (agent-docs/rebrand/apps/julix, and apps/files for the one file workflow): one window, no rail.
// The bar (mark, the menu bar, the workspace well, the runtimes key, the Panels key, the window keys); the run
// notch (Run, Interrupt, a debug run's keys) in the middle bay's bottom edge; Settings (File › Settings…, Ctrl ,) is the kit's window: General, Julix, Editor, Hub, Shortcuts; Files at the left; the script and its figure; the Workspace card at the right; the Console below.
// No workspace: the Start page in the bay. Everything shown comes from the app server; the files are the record.
import {
  About,
  AppMark,
  AskDialog,
  useBarFit,
  DocsScope,
  HelpScope,
  formatBytes,
  Dialog,
  HelpWindow,
  Icon,
  Key,
  Menu,
  MenuBar,
  Notifications,
  Panel,
  PanelsKey,
  Search,
  GeneralSettings,
  SettingRow,
  Settings,
  SettingsSection,
  ShortcutList,
  SLIM_WIDTH,
  Spinner,
  Split,
  Toasts,
  WindowKeys,
  ExampleBanner,
  ExampleOffer,
  EXAMPLES_TO_INSTALL,
  EXAMPLES_TO_INSTALL_LABEL,
  exampleFromUrl,
  exampleLine,
  examplePackage,
  installOffer,
  offeredAddons,
  type OfferedAddon,
  readStored,
  useFocusMode,
  usePanelFit,
  useScale,
  useShortcuts,
  useTheme,
  useToasts,
  writeStored,
  type Ask,
  type Command,
  type Credit,
  type Example,
  type HelpProvider,
  type MenuEntry,
  type NotchHandle,
  type PaneRect,
  type SearchItem,
  type Theme,
} from "@paperboatlab/ui";
import {
  DocStates,
  EditorSettingsPane,
  EditorTabs,
  afterClose,
  reloadText,
  keepTab,
  openTab,
  orderTabs,
  tabMenu,
  editorOf,
  editorPatch,
  type EditorPos,
  type EditorSettings,
  type TabStrip,
} from "@paperboatlab/ui/editor";
import {
  extOf,
  FilesMoreKey,
  FileTree,
  TrashDialog,
  editUndoLabels,
  fileIconFor,
  fileStepMenu,
  trashMenuItem,
  mediaOf,
  undoFocus,
  useFileHistory,
  type FileActions,
  type FileEntry,
  type FileStep,
  type TrashItem,
} from "@paperboatlab/ui/files";
import { ConnectHub, HubMark, OpenFile, SaveFile, folderOf, type Hub } from "@paperboatlab/ui/hub";
import { makeItem } from "@paperboatlab/ui/packages";
import { type ShotFile, useScreenshot } from "@paperboatlab/ui/annotate";
import {
  AppSwitcher,
  AskOpen,
  Morph,
  ServerGone,
  useSettings,
  Start,
  TypedPath,
  Unsaved,
  WorkspaceWell,
  baseName,
  focusFiles,
  openAnywhere,
  openInApp,
  openInItem,
  recentFor,
  recentMenu,
  shell,
  switchItems,
  tilde,
  useOpening,
  type AppEntry,
  type Opening,
  type RecentEntry,
  type LoadedSettings,
  type SwitchItem,
} from "@paperboatlab/ui/workspace";
import { redo, undo } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import { EditorView } from "@codemirror/view";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  api,
  fileOps,
  listen,
  settingsIO,
  session as juliaSession,
  type Breakpoint,
  type DebugCommand,
  type Entry,
  type Figure,
  type HubInfo,
  type Output,
  type Paused,
  type Run,
  type Variable,
  type Workspace as Place,
} from "./api.ts";
import { cellAt, cells, type Cell } from "./cells.ts";
import { Code } from "./Code.tsx";
import { Console } from "./Console.tsx";
import { JuliaRuntimes, PACKAGES } from "./Keys.tsx";
import { RunNotch } from "./RunNotch.tsx";
import { Workspace, type FigureRef, type WorkspaceTab } from "./Workspace.tsx";
import { Debug } from "./Debug.tsx";
import { applyRun, type Result } from "./results.ts";
import { FIGURE } from "../shared/types.ts";
import { figureStem, saveFolder, saveTarget, stagePng } from "./figure/save.ts";
import { MakePackage } from "./MakePackage.tsx";
import { EDITOR_KEYS, GROUP_TITLES, MENUS, PANELS, julixCommands, type Side } from "./commands.ts";
import { MAKE_WHY } from "./makeWords.ts";
import { HELP, docsAt, docsUrl, f1, setDocsVersion, toast } from "./help.ts";
import { say } from "../shared/messages.ts";
// the figure code (and three.js, for 3D axes) loads with the first figure shown: most of the bundle, none of the start
const FigurePane = lazy(() => import("./figure/Figure.tsx").then((m) => ({ default: m.Figure })));

/** What Julix opens: the pickers' types. */
const TYPES = ["jl", "mx"];
/** The file menu's entries that change the folder: off in an example. */
const WRITES = new Set(["new", "folder", "rename", "dup", "trash"]);
// an example's window (paperboat#75): read before anything rewrites the URL
const opened = exampleFromUrl(location.search);
/** Before the page reloads in another workspace: it is no longer the example's window. */
const leaveExample = () => history.replaceState(history.state, "", location.pathname); // history.state: the kit's Back
/** The window as the Panels key sketches it: files, editor, figure, console, workspace. */
const LAYOUT: Record<string, PaneRect> = {
  l: [4, 4, 10, 36],
  e: [16, 4, 16, 26],
  f: [34, 4, 12, 26],
  b: [16, 32, 30, 8],
  r: [48, 4, 12, 36],
};
type Doc = { path: string; text: string; hash: string };
const isList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const isPath = (v: unknown): v is string | null => v === null || typeof v === "string";
/** How a file opens: a look (a click in Files, search, a run's error, a debug stop) in the preview tab, a kept tab,
 *  or kept beside the shown one without showing it (Open to the side). */
type How = "look" | "keep" | "side";
const isHidden = (v: unknown): v is Record<Side, boolean> =>
  !!v && typeof v === "object" && PANELS.every((p) => typeof (v as any)[p.side] === "boolean");
const files = (es: Entry[]): string[] => es.flatMap((e) => (e.kind === "dir" ? files(e.children ?? []) : [e.path]));
const FILES_W = 250,
  WORKSPACE_W = 300; // the side cards' widths (hidden, the kit's slim bar, SLIM_WIDTH)
// The script's minimum width: in a narrower window the side panels fold to their slim bars (the kit's usePanelFit),
// the Figure kept longest, then Files; what the row takes besides: the bay's edges and padding, the Split's gutter
const SCRIPT_MIN = 320,
  ROW_FIXED = 2 + 3 * 14;
/** The server's tree as the kit's FileTree takes it: one row per entry, its depth beside it. */
const rows = (es: Entry[], depth = 0): FileEntry[] =>
  es.flatMap((e) => [
    { path: e.path, name: e.name, depth, kind: e.kind === "dir" ? "folder" : "file" } as FileEntry,
    ...(e.kind === "dir" ? rows(e.children ?? [], depth + 1) : []),
  ]);
/** A folder's icon, in the file tree's folder colour. */
function FolderGlyph() {
  const { icon, tone } = fileIconFor("", "folder");
  return (
    <span className="fi" style={{ color: `var(--file-${tone})` }}>
      <Icon name={icon} size={14} />
    </span>
  );
}
const kitHub = (h: HubInfo): Hub => ({
  id: h.id,
  name: h.name,
  place: h.place,
  path: h.shown,
  missing: h.missing,
  conflicts: h.conflicts,
  holds: h.holds,
});
/** The entry at a path in the server's tree. */
const entryAt = (es: Entry[], p: string): Entry | undefined => {
  for (const e of es) {
    if (e.path === p) return e;
    const c = e.children && entryAt(e.children, p);
    if (c) return c;
  }
};
/** When a file changed: "today 14:12", else the day and time. */
const day = (ms: number) => {
  const d = new Date(ms),
    hm = d.toTimeString().slice(0, 5);
  return d.toDateString() === new Date().toDateString()
    ? `today ${hm}`
    : `${d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })} ${hm}`;
};
/** The editor on the page (CodeMirror's view), for the Edit menu. */
const editorView = () => {
  const el = document.querySelector<HTMLElement>(".ed .cm-editor");
  return el ? EditorView.findFromDOM(el) : null;
};
/** The script's path in the workspace, when a whole path lies inside it. */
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

const inside = (root: string, abs: string) => (abs.startsWith(`${root}/`) ? abs.slice(root.length + 1) : null);
const NEW_SCRIPT =
  "# A Julia script. F5 runs it; Ctrl Enter runs the cell at the cursor (a cell starts at ##).\n\n## First cell\n";

/** A run's outputs with the new ones after them: a stream goes on in the last one of its name, as the server keeps them. */
function appended(outputs: Output[], more: Output[]): Output[] {
  const out = [...outputs];
  for (const o of more) {
    const last = out.at(-1);
    if (o.type === "stream" && last?.type === "stream" && last.name === o.name)
      out[out.length - 1] = { ...last, text: last.text + o.text };
    else out.push(o);
  }
  return out;
}

/** A value a few parts of the page read (useSyncExternalStore), set without redrawing the rest. */
function store<T extends Record<string, unknown>>(first: T) {
  let v = first;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set: (n: T) => {
      if (Object.keys(n).every((k) => n[k] === v[k])) return;
      v = n;
      for (const f of subs) f();
    },
    sub: (f: () => void) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
  };
}
type Cursor = ReturnType<typeof store<{ line: number; col: number }>>;

/** The editor footer's place: line, column and the cell at the cursor (of `cells`, as drawn). */
function Where({ cursor, cells }: { cursor: Cursor; cells: Cell[] }) {
  const { line, col } = useSyncExternalStore(cursor.sub, cursor.get);
  const at = cells.findIndex((c) => line >= c.from && line <= c.to);
  return (
    <span>
      Ln {line}, Col {col}
      {cells.length > 1 && at >= 0 ? ` · cell ${at + 1} of ${cells.length}` : ""}
    </span>
  );
}

export function App({ settings: loaded }: { settings: LoadedSettings }) {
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
  // what Julix works in: a folder, a hub, or nothing (the Start page); undefined till the server says
  const [info, setInfo] = useState<{ workspace: Place | null; home: string; documents?: string; version: string }>();
  const ws = info?.workspace ?? null;
  // an example opened in place is read-only (the server refuses every write in it too): it runs as it is, and
  // the banner's Copy makes one to change. The example: as its URL says (paperboat example open), else as the server
  // knows it ($PAPERBOAT_EXAMPLE, paperboat#85), so a window opened without ?example= has the banner and Copy too.
  const ro = !!ws?.readOnly;
  const example = opened ?? (ws?.example ? { ...ws.example, to: undefined } : null);
  const LOCKED = "an example: copy it to change it";
  // the hubs Malachite knows: read when the page opens, and again as anything that shows them opens.
  // No Malachite, no hub: with none, nothing on the page mentions hubs.
  const [hubs, setHubs] = useState<HubInfo[]>([]);
  const readHubs = useCallback(
    () =>
      api.hubs().then(
        (l) => {
          setHubs(l);
          return l;
        },
        () => [] as HubInfo[],
      ),
    [],
  );
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const readRecent = useCallback(
    () =>
      api.recent().then(
        (r) => setRecent(r.recent),
        () => {},
      ),
    [],
  );
  const [tree, setTree] = useState<{ files: Entry[] }>({ files: [] });
  const [examples, setExamples] = useState<Example[]>([]); // Open example: in Ctrl K, read once (paperboat#72)
  // the offer to install the package of an example you don't have (paperboat#296): which, and what the package adds
  const [offer, setOffer] = useState<{
    id: string;
    name: string;
    pkg: string;
    version?: string;
    index?: string;
    adds?: OfferedAddon[];
  } | null>(null);
  // the strip (the kit's openTab): its tabs in order, the shown one, and the preview a look opened (the hub's Preview
  // tabs note). An older page kept the shown tab first in julix.tabs and no julix.current
  const [{ tabs, current, preview }, setStrip] = useState<TabStrip>(() => {
    const tabs = readStored("julix.tabs", isList) ?? [],
      at = readStored("julix.current", isPath),
      pv = readStored("julix.preview", isPath);
    return {
      tabs,
      current: at !== undefined ? (at && tabs.includes(at) ? at : (tabs[0] ?? null)) : (tabs[0] ?? null),
      preview: pv && tabs.includes(pv) ? pv : null,
    };
  });
  const [pinned, setPinned] = useState<Set<string>>(() => new Set(readStored("julix.pinned", isList) ?? []));
  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;
  const [bpAt, setBpAt] = useState<{ path: string; line: number; x: number; y: number } | null>(null); // the breakpoint gutter's right-click menu
  const [doc, setDoc] = useState<Doc | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  // our own text on disk, not a change from elsewhere: a save's still on its way (its change may come back, or two
  // saves cross, autosave and :w), or the last one through (an outside write of that text loses nothing of theirs)
  const sending = useRef<string[]>([]),
    saved = useRef<string | null>(null);
  const ours = (t: string) => t === saved.current || sending.current.includes(t);
  // the open script changed on disk while it has unsaved changes here: what is on disk now, till the page asks which
  // stays; nothing saves or runs meanwhile. Esc (Not now) leaves the typing unsaved and the question `held`: the next
  // save or run asks again, and autosave waits for more typing (`askedAt`: when it last asked)
  const [theirs, setTheirsHere] = useState<Doc | null>(null);
  const theirsRef = useRef(theirs),
    held = useRef<Doc | null>(null),
    askedAt = useRef(0);
  const setTheirs = useCallback((t: Doc | null) => {
    theirsRef.current = t;
    held.current = null;
    if (t) askedAt.current = Date.now();
    setTheirsHere(t);
  }, []);
  /** Whether a change on disk waits for an answer (asked again if Esc put it off). */
  const asking = useCallback(() => {
    if (held.current) setTheirs(held.current);
    return !!theirsRef.current;
  }, [setTheirs]);
  // what is typed and not yet saved: `draftRef` has it as typed; `draft`, what the page draws from it (the tab's
  // dot, the cell count), follows at once when the script becomes or stops being unsaved, else when typing pauses,
  // so a key redraws the editor and not the whole window
  const draftRef = useRef<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const typedAt = useRef(0),
    drawn = useRef<ReturnType<typeof setTimeout>>(undefined);
  const putDraft = useCallback((t: string | null) => {
    clearTimeout(drawn.current);
    draftRef.current = t;
    setDraft(t);
  }, []);
  const draftOf = useRef<string | null>(null); // the script the draft was typed in
  const edited = useCallback((t: string) => {
    typedAt.current = Date.now();
    draftOf.current = currentRef.current;
    setStrip((s) => (s.current !== null && s.preview === s.current ? { ...s, preview: null } : s)); // the first edit keeps a preview
    const was = draftRef.current;
    draftRef.current = t;
    clearTimeout(drawn.current);
    if (was === null) setDraft(t);
    else drawn.current = setTimeout(() => setDraft(draftRef.current), 300);
  }, []);
  // the cursor, for the editor's footer only (its own store: a cursor move redraws the footer)
  const cursor = useMemo(() => store({ line: 1, col: 1 }), []);
  const [hidden, setHidden] = useState<Record<Side, boolean>>(
    () => readStored("julix.panels", isHidden) ?? { l: false, f: false, b: false, r: false },
  );
  const [runs, setRuns] = useState<Run[]>([]);
  const [session, setSession] = useState<"stopped" | "starting" | "running">("stopped");
  const [detail, setDetail] = useState<string>(); // what a starting session is doing (the run notch says precompiling)
  const [variables, setVariables] = useState<Variable[]>([]);
  const [figures, setFigures] = useState<Figure[]>([]);
  const [shown, setShown] = useState<FigureRef | null>(null);
  const [results, setResults] = useState<Record<string, Result[]>>({}); // per file: what its lines made when they last ran
  const [wtab, setWtab] = useState<WorkspaceTab>("vars");
  // the debugger: breakpoints per file (kept in the browser), and where a debug run waits
  const [bps, setBps] = useState<Record<string, Breakpoint[]>>(
    () => readStored("julix.breakpoints", (v): v is Record<string, Breakpoint[]> => !!v && typeof v === "object") ?? {},
  );
  const [paused, setPaused] = useState<Paused | null>(null);
  useEffect(() => writeStored("julix.breakpoints", bps), [bps]);
  const [resetSeq, setResetSeq] = useState(0);
  // the figure pane's default: 45% of what Files and Workspace leave the editor and it (less the four 14 px
  // --gutter around and between), never so much the editor drops under its 320; the gutter to the editor sizes it
  const figWidth = () => {
    const both = innerWidth - 4 * 14 - (hidden.l ? SLIM_WIDTH : FILES_W) - (hidden.r ? SLIM_WIDTH : WORKSPACE_W) - 14;
    return Math.round(Math.max(320, Math.min(900, both * 0.45, both - 320)));
  };
  const [figW, setFigW] = useState(
    () => readStored("julix.figure", (v): v is number => typeof v === "number") ?? figWidth(),
  );
  useEffect(() => writeStored("julix.figure", figW), [figW]);
  // the panels as laid out: those the window has no room for folded, one opened again lying over the script
  const fit = usePanelFit({
    hidden,
    onHidden: (h) => setHidden(h as Record<Side, boolean>),
    panels: { r: WORKSPACE_W, l: FILES_W, f: figW },
    main: SCRIPT_MIN,
    fixed: ROW_FIXED,
  });
  const laid = fit.hidden as Record<Side, boolean>;
  const [peekVersion, setPeekVersion] = useState(0);
  const [search, setSearch] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [dialog, setDialog] = useState<
    "settings" | "about" | "help" | "hub" | "ask" | "open" | "save" | "folder" | "file" | "copy" | "trash" | null
  >(null);
  const [settingsPage, setSettingsPage] = useState<string>(); // the page Settings opens on (Help › Keyboard shortcuts: "shortcuts")
  const settings = (page?: string) => {
    setSettingsPage(page);
    setDialog("settings");
  };
  // unsaved changes before a file (or the folder or hub holding it) closes: what closes, and what then
  const [closing, setClosing] = useState<{ what?: string; then: () => void } | null>(null);
  const notes = useToasts();
  const { toasts, show, dismiss, fail, copy } = notes;
  const currentRef = useRef(current);
  const starting = useRef<number | null>(null); // the "Starting Julia" toast, till the session is up or gave up
  // a session that didn't start: why, and Retry (one try each time it is pressed, never on a loop)
  const notStarted = useCallback(
    (error: string, id: number | null) =>
      show({
        ...(id !== null ? { id } : {}),
        ...toast("julix.msg.julia-not-started", { error }),
        actions: [
          {
            label: "Retry",
            primary: true,
            run: () => {
              api.startSession().catch(fail);
            },
          },
        ],
      }),
    [show, fail],
  );
  const unsaved = useRef(new Map<string, number>()); // a file that failed to save: its toast, till a save goes through
  currentRef.current = current;
  const switching = useRef(false); // this page moves the server to another folder: it reloads itself
  const opener = useOpening(); // a folder or hub on its way: Start, the well and Connect to a hub say so

  const [apps, setApps] = useState<AppEntry[]>([]);
  useEffect(() => {
    api.apps().then(setApps, () => {});
  }, []);
  useEffect(() => writeStored("julix.panels", hidden), [hidden]);
  useEffect(() => writeStored("julix.pinned", [...pinned]), [pinned]);
  useEffect(() => {
    writeStored("julix.tabs", tabs);
    writeStored("julix.current", current);
    writeStored("julix.preview", preview);
  }, [tabs, current, preview]);
  const toggle = fit.toggle; // a side panel shown or hidden (`hide`), or the other way round
  // Focus mode (Ctrl Shift F, View › Focus mode; paperboat-ui#67): Files, Figure, Console and Workspace collapse, the
  // script stays; the same key opens them again as they were (their sizes are kept while collapsed)
  const focusMode = useFocusMode({
    hidden,
    onHidden: (h) => setHidden(h as Record<Side, boolean>),
    remember: "julix.focus",
  });

  // Settings › Editor › Preview tabs: off, every open is kept
  const looks = useRef(true);
  looks.current = editor.previewTabs;
  const open = useCallback((p: string, how: How = "keep") => {
    setStrip((s) => {
      // at most 12 kept tabs, the preview not counted; a pinned or the shown tab never goes (only the shown one is unsaved)
      const next = openTab(s, p, { keep: how !== "look" || !looks.current, pinned: pinnedRef.current, limit: 12 });
      return how === "side" ? { ...next, current: s.current } : next;
    });
  }, []);
  /** The preview becomes a normal tab, where it is: an edit, a double click, Pin, a run, Keep open. */
  const keep = useCallback((p: string | null) => {
    if (p) setStrip((s) => keepTab(s, p));
  }, []);
  // a script's line (the run notch's error): its file shown, the cursor on the line
  const showLine = useCallback(
    (p: string, line: number) => {
      open(p, "look");
      // shortcut: a file opened just now gets the cursor if it has loaded within 300 ms; else it shows from its start
      setTimeout(() => {
        const v = editorView();
        if (!v || docRef.current?.path !== p || line > v.state.doc.lines) return;
        const at = v.state.doc.line(line).from;
        v.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: "center" }) });
        v.focus();
      }, 300);
    },
    [open],
  );
  // a debug run waits (or goes on): the Debug tab shows, and the file it waits in
  const stopped = useCallback(
    (p: Paused | null) => {
      setPaused(p);
      if (p) {
        setWtab("debug");
        setHidden((h) => (h.r ? { ...h, r: false } : h));
        if (p.source !== currentRef.current) open(p.source, "look");
      }
    },
    [open],
  );
  const reload = useCallback(() => api.tree().then(setTree, fail), [fail]);
  const reloadFigures = useCallback(
    () =>
      api.figures().then(
        (fs) => {
          setFigures(fs);
          setShown((s) => s ?? (fs[0] ? { run: fs[0].run, n: fs[0].n } : null));
        },
        () => {},
      ),
    [],
  );
  useEffect(() => {
    readHubs();
    readRecent();
    api.examples().then(setExamples, () => {});
    api.workspace().then((v) => {
      setDocsVersion(v.docs);
      setInfo(v);
      setSession(v.session);
      // the server starts the folder's session as it opens (#43): this page may come while it starts, or after it failed
      if (v.session === "starting")
        starting.current ??= show({ ...toast("julix.msg.julia-starting"), state: "working" });
      else if (v.error) notStarted(v.error, null);
      document.title = v.workspace ? `${v.workspace.name} · Julix` : "Julix";
      if (!v.workspace) return;
      // the tabs this browser kept belong to the workspace they were opened in
      if (readStored("julix.root", (x): x is string => typeof x === "string") !== v.workspace.root) {
        setStrip({ tabs: [], current: null, preview: null });
        setPinned(new Set());
        // the file this page was opened on (?open=, a morph's) was asked for in this workspace: it stays (Morph QA N1)
        const asked = new URLSearchParams(location.search).get("open");
        if (asked && !/^(\/|~)/.test(asked)) open(asked);
      }
      writeStored("julix.root", v.workspace.root);
      reload();
      reloadFigures();
      api.variables().then(setVariables, () => {});
      api.runs().then(
        (rs) => {
          setRuns(rs);
          setResults(rs.reduce(applyRun, {}));
        },
        () => {},
      );
      api.paused().then(
        (r) => stopped(r.paused),
        () => {},
      );
    }, fail);
  }, [reload, reloadFigures, readHubs, readRecent, fail, stopped, notStarted, show, open]);

  // the window's kept editor states (paperboat-ui#205): a script's undo, cursor and scroll while another shows
  const [docStates] = useState(() => new DocStates());
  /** The text on disk shown: a new file mounts with it; the one that shows takes it in place (the kit's
   *  `reloadText`), as one step Ctrl Z takes back, and it isn't unsaved typing. */
  const fromDisk = useCallback(
    (d: Doc) => {
      const v = editorView(),
        same = docRef.current?.path === d.path;
      setDoc((o) => (o && o.path === d.path ? { ...o, text: d.text, hash: d.hash } : d));
      if (same && v) reloadText(v, d.text);
      putDraft(null);
    },
    [putDraft],
  );
  const load = useCallback(
    (p: string | null) => {
      setTheirs(null);
      if (!p) {
        setDoc(null);
        return;
      }
      api.file(p).then(
        (d) => {
          if (currentRef.current === p) fromDisk(d);
        },
        (e) => {
          setDoc(null);
          fail(e);
        },
      );
      if (!p.startsWith("@")) api.opened(p).catch(() => {}); // first in recent.json
    },
    [fail, fromDisk],
  );
  useEffect(() => {
    if (ws) load(current);
  }, [ws, current, load]);
  /** The open script changed on disk: read again, and drawn again only when it differs from what the editor shows
   *  (our own save comes back as a change: the editor stays as it is, its undo and cursor too). With unsaved changes
   *  here, a change from elsewhere (another editor, git, a script) asks first: autosave would write over it. */
  const reread = useCallback(
    (p: string) => {
      api.file(p).then(
        (d) => {
          if (currentRef.current !== p) return;
          if (draftRef.current === null) {
            if (docRef.current?.text !== d.text) fromDisk(d);
            return;
          }
          if (d.text === draftRef.current) {
            putDraft(null);
            setDoc((o) => (o && o.path === p ? { ...o, text: d.text, hash: d.hash } : o));
          } else if (d.text !== docRef.current?.text && !ours(d.text)) setTheirs(d); // not our own save coming back
        },
        () => {},
      );
    },
    [putDraft, setTheirs, fromDisk],
  );

  // live: files (anyone's changes), runs, the variables, the session
  useEffect(
    () =>
      listen((e) => {
        if (e.type === "files") {
          reload();
          const c = currentRef.current;
          if (c && (e.changed as string[]).includes(c)) reread(c);
        } else if (e.type === "run") {
          const r = e.run as Run;
          setRuns((rs) => {
            const i = rs.findIndex((x) => x.id === r.id);
            return i < 0 ? [...rs, r].slice(-300) : rs.map((x, j) => (j === i ? r : x));
          });
          if (r.state === "done" || r.state === "failed") {
            setPeekVersion((v) => v + 1);
            const figs = r.outputs.filter((o) => o.type === "figure");
            setResults((m) => applyRun(m, r));
            if (figs.length) {
              reloadFigures();
              setShown({ run: r.id, n: (figs.at(-1) as { n: number }).n });
              setHidden((h) => (h.f ? { ...h, f: false } : h));
            }
          }
        } else if (e.type === "clc") {
          // clc(): the console cleared, this run's output so far too
          setRuns((rs) => rs.filter((x) => x.id === e.run).map((x) => ({ ...x, outputs: [] })));
        } else if (e.type === "output") {
          // what a run printed or showed since the last: added to the run's outputs
          setRuns((rs) =>
            rs.map((x) => (x.id === e.run ? { ...x, outputs: appended(x.outputs, e.outputs as Output[]) } : x)),
          );
        } else if (e.type === "variables") setVariables(e.variables);
        else if (e.type === "figures") reloadFigures();
        // a Julia package installed or removed anywhere (paperboat#258): a new one is ready in this session, no restart; an
        // update takes effect after a session restart, offered here
        else if (e.type === "packages")
          show({
            title: String(e.title),
            detail: String(e.detail),
            state: "done",
            ...(e.id ? { help: docsUrl(String(e.id)) } : {}),
            actions: e.restart
              ? [
                  {
                    label: "Restart session",
                    primary: true,
                    run: () => {
                      api.restart().catch(fail);
                    },
                  },
                  { label: "Later", run: () => {} },
                ]
              : undefined,
          });
        else if (e.type === "debug") stopped(e.paused as Paused | null);
        else if (e.type === "folder" && !switching.current) {
          leaveExample();
          location.reload();
        } // another page moved the server to another workspace
        else if (e.type === "session") {
          setSession(e.state);
          setDetail(e.detail as string | undefined);
          if (!e.detail) setPeekVersion((v) => v + 1);
          // the session starts in the background as the folder opens (#43): one toast, working to its end; its packages
          // first, when the folder's deps volume lacks them: the detail follows Pkg's latest line
          if (e.state === "starting") {
            const said = e.detail
              ? toast("julix.msg.julia-preparing", { step: String(e.detail) })
              : toast("julix.msg.julia-starting");
            if (starting.current === null) starting.current = show({ ...said, state: "working" });
            else if (e.detail) show({ id: starting.current, ...said, state: "working" });
          } else if (e.state === "running" && starting.current !== null) {
            show({ id: starting.current, ...toast("julix.msg.julia-ready") });
            starting.current = null;
          } else if (e.state === "stopped" && e.error) {
            notStarted(e.error, starting.current);
            starting.current = null;
          } else if (starting.current !== null) {
            show({ id: starting.current, ...toast("julix.msg.julia-stopped") });
            starting.current = null;
          }
        }
      }),
    [reload, reloadFigures, reread, show, notStarted],
  );

  const running = runs.some((r) => r.state === "running" || r.state === "queued");
  const now = runs.find((r) => r.state === "running"); // the run the session is on; queued ones wait behind it
  const busy =
    now && now.kind !== "console"
      ? { path: now.source, from: now.line, to: now.line + now.code.split("\n").length - 1 }
      : undefined;

  // a deep link opens a file (the Launcher and other apps use it): /?open=<path in the workspace>, or a whole
  // path, which brings its folder or hub as File › Open file… does
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("open");
    if (!p) return;
    if (!/^(\/|~)/.test(p)) {
      open(p);
      return;
    }
    const rest = new URLSearchParams(location.search);
    rest.delete("open"); // the example's params stay
    history.replaceState(history.state, "", `${location.pathname}${rest.size ? `?${rest}` : ""}`);
    switching.current = true; // the server may move: this page reloads itself, not on the event
    api
      .workspace()
      .then((was) =>
        api.openPath(p).then((r) => {
          if (was.workspace?.root === r.workspace.root) {
            switching.current = false;
            open(r.path);
            return;
          }
          writeStored("julix.root", r.workspace.root);
          writeStored("julix.tabs", [r.path]);
          writeStored("julix.current", null);
          writeStored("julix.preview", null);
          writeStored("julix.pinned", []);
          leaveExample();
          location.reload();
        }),
      )
      .catch((e) => {
        switching.current = false;
        fail(e);
      });
  }, [open, fail]);
  /** `over`: Keep mine, written whatever is on disk; else only over the text it was typed over (the server checks). */
  const save = useCallback(
    async (p: string, text: string, over = false) => {
      if (ro) {
        show(toast("julix.msg.example-no-save", { name: baseName(p) }));
        return false;
      }
      if (!over && asking()) return false; // the page asks which stays first
      const id = unsaved.current.get(p);
      try {
        sending.current.push(text);
        const d0 = docRef.current,
          put = (base?: string) => api.save(p, text, base);
        const { hash } =
          (await put(over || d0?.path !== p ? undefined : d0.hash)
            .catch(async (e) => {
              if ((e as { status?: number }).status !== 409) throw e;
              // the file holds something else than it was read with: one of our own saves got there first, or a change from elsewhere
              const d = await api.file(p);
              if (!ours(d.text)) {
                if (currentRef.current === p) setTheirs(d);
                return null;
              }
              return put(d.hash);
            })
            .finally(() => sending.current.splice(sending.current.indexOf(text), 1))) ?? {};
        if (hash === undefined) return false;
        saved.current = text;
        if (draftRef.current === text) putDraft(null);
        setDoc((d) => (d && d.path === p ? { ...d, text, hash } : d));
        if (id !== undefined) {
          unsaved.current.delete(p);
          show({ id, ...toast("julix.msg.saved", { name: baseName(p) }) });
        }
        return true;
      } catch (e) {
        // changed again, from elsewhere, while it retried: ask which stays
        if ((e as { status?: number }).status === 409) {
          api.file(p).then(
            (d) => currentRef.current === p && setTheirs(d),
            () => {},
          );
          return false;
        }
        // autosave retries on the next pause; one toast per file, not one per try
        unsaved.current.set(
          p,
          show({
            id,
            ...toast("julix.msg.save-failed", { name: baseName(p), error: String((e as Error).message ?? e) }),
          }),
        );
        return false;
      }
    },
    [show, ro, putDraft, setTheirs, asking],
  );
  // only the shown tab can be unsaved (the rest were saved as they were left): before it closes, alone or with
  // its folder or hub, Unsaved asks: Save, Don't save, Cancel
  const dirty = !!current && draft !== null;
  // and leaving the page (a reload, a morph, the window closing) asks while it is
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [dirty]);
  const guard = (what: string | undefined, then: () => void) => (dirty ? setClosing({ what, then }) : then());
  const closeTabs = (paths: string[]) => {
    const go = () => {
      const next = afterClose(tabs, current, paths);
      setStrip({ ...next, preview: preview && paths.includes(preview) ? null : preview });
      setPinned((s) => (paths.some((p) => s.has(p)) ? new Set([...s].filter((p) => !paths.includes(p))) : s));
    };
    if (current && paths.includes(current)) guard(undefined, go);
    else go();
  };
  const close = (p: string) => closeTabs([p]);

  // the one file workflow: the server switches the workspace (a folder, a hub, none), the page reloads on it
  const home = info?.home;
  const sh = shell();
  // `what`: the folder, file or hub on its way: Start, the well and Connect to a hub say so until the page reloads in it
  const switchTo = (
    what: Omit<Opening, "error" | "detail"> | null,
    go: () => Promise<Place | null | { workspace: Place; path: string }>,
    ask = true,
  ) => {
    const work = async () => {
      switching.current = true;
      const r = await go();
      const w = r && "path" in r ? r.workspace : (r as Place | null);
      writeStored("julix.root", w?.root ?? null);
      writeStored("julix.tabs", r && "path" in r ? [r.path] : []);
      writeStored("julix.current", null);
      writeStored("julix.preview", null);
      writeStored("julix.pinned", []);
      leaveExample();
      location.reload();
    };
    const run = () =>
      (what ? opener.open(what, work) : work()).catch((e) => {
        switching.current = false;
        fail(e);
      });
    if (ask) guard(ws?.kind === "hub" ? "the hub" : "the folder", run);
    else run();
  };
  /** A file by its whole path (`~` the home folder): in the workspace it opens; from outside, the workspace follows it. */
  const openAbs = (p: string) => {
    const abs = home && /^~(\/|$)/.test(p.trim()) ? home + p.trim().slice(1) : p.trim();
    const rel = ws && inside(ws.root, abs);
    if (rel) open(rel);
    else switchTo({ name: baseName(abs), path: p }, () => api.openPath(abs));
  };
  const pickLocal = () => {
    setDialog(null);
    if (sh) sh.pickFile(TYPES, "Open a script").then((p) => p && openAbs(p), fail);
    else setDialog("file");
  };
  // Open file…: in a hub, our picker over it; outside, with Malachite, ask (a local file, or a hub); else the local file
  const openFile = () => {
    if (ws?.kind === "hub") setDialog("open");
    else if (hubs.length) {
      readHubs();
      setDialog("ask");
    } else pickLocal();
  };
  const openFolder = () => {
    if (sh)
      sh.pickFolder("Open folder").then(
        (p) => p && switchTo({ name: baseName(p), path: p }, () => api.workIn({ kind: "folder", path: p })),
        fail,
      );
    else setDialog("folder");
  };
  // Open example: where it is, in a new window (paperboat example open). One of a package you don't have, from the
  // indexes or a link, is offered first (paperboat#296, the kit's ExampleOffer: what the package adds, from its
  // install's dry run); Install and open installs it as every install does, then opens it.
  type Offer = NonNullable<typeof offer>;
  const offerExample = (o: Offer) => {
    setOffer(o);
    const said = (adds: OfferedAddon[]) => setOffer((x) => (x && x.id === o.id ? { ...x, adds } : x));
    api.examplePlan(o.pkg).then(
      (plan) => said(offeredAddons(plan)),
      () => said([]),
    );
  };
  const openExample = (id: string) =>
    api.openExample(id, opened ? (opened.to ?? null) : undefined).then(
      () => {},
      (e) => {
        const i = installOffer(e);
        if (!i) return fail(e);
        offerExample({
          id,
          name: examples.find((x) => x.id === id)?.name ?? id.split("/").pop()!,
          pkg: i.package,
          version: i.version || undefined,
        });
      },
    );
  const installAndOpen = (o: Offer) => {
    const t = show({
      ...toast("julix.msg.example-package-installing", { package: o.pkg, example: o.name }),
      state: "working",
    });
    api.installExamplePackage(o.pkg).then(
      (list) => {
        setExamples(list);
        show({
          id: t,
          ...toast("julix.msg.example-package-installed", {
            package: `${o.pkg}${o.version ? ` ${o.version}` : ""}`,
            example: o.name,
          }),
        });
        return openExample(o.id);
      },
      (e) =>
        show({ id: t, ...toast("julix.msg.example-package-failed", { package: o.pkg, error: (e as Error).message }) }),
    );
  };
  // the example banner's Copy: into the folder it was opened from, else one picked as Open folder… picks;
  // the CLI opens the copy in a new window
  const copyTo = (to: string) =>
    api
      .copyExample(example!.id, to)
      .then((r) => show(toast("julix.msg.example-copied", { path: tilde(r.path, home) })), fail);
  const copyExample = () => {
    if (example?.to) copyTo(example.to);
    else if (sh)
      sh.pickFolder("Copy the example to").then((p) => {
        if (p) copyTo(p);
      }, fail);
    else setDialog("copy");
  };
  const connect = () => {
    readHubs();
    setDialog("hub");
  };
  const toHub = (id: string) =>
    switchTo({ name: hubs.find((h) => h.id === id)?.name ?? "the hub", hub: id }, () =>
      api.workIn({ kind: "hub", id }),
    );
  const closeWorkspace = () => switchTo(null, () => api.workIn({ kind: null }));
  const newHub = () =>
    setAsk({
      help: HELP["new-hub"],
      title: "New hub",
      label: "Name",
      ok: "Create",
      run: (n) => switchTo({ name: n }, () => api.hubNew(n)),
    });
  const openRecent = (e: RecentEntry) => {
    if (e.kind === "file") openAbs(e.path);
    else if (e.kind === "hub" && e.hub && hubs.some((h) => h.id === e.hub))
      toHub(e.hub); // by its id: a moved hub is found
    else switchTo({ name: baseName(e.path), path: e.path }, () => api.workIn({ kind: "folder", path: e.path })); // the server knows a hub's folder
  };
  const openRecentRef = useRef(openRecent);
  openRecentRef.current = openRecent;
  const recentItems = useMemo(
    () =>
      recentMenu(
        recentFor({ version: 1, recent }, "julix", { hubs: hubs.length > 0 }),
        (e) => openRecentRef.current(e),
        () => {
          api.clearRecent().then(() => setRecent([]), fail);
        },
      ),
    [recent, hubs.length, fail],
  );
  const hub = ws?.kind === "hub" ? hubs.find((h) => h.id === ws.hub) : undefined;
  // the hub's picker needs the hub: before the list is read, what the workspace says of it
  const pickHub: Hub = hub
    ? kitHub(hub)
    : { id: ws?.hub ?? "", name: ws?.name ?? "", place: "local", path: ws ? tilde(ws.root, home) : "" };
  const saveNow = () => {
    if (current && draftRef.current !== null) save(current, draftRef.current);
  };
  // Save as…: in a hub, our picker over it; in a Paperboat window, the system's dialog; in a browser, a download
  const saveAs = () => {
    if (!current) return;
    const body = draftRef.current ?? doc?.text ?? "";
    if (ws?.kind === "hub") return setDialog("save");
    if (sh) {
      sh.pickSave(baseName(current), TYPES, "Save as").then((p) => {
        const rel = p && ws && inside(ws.root, p);
        if (rel && ro) show(toast("julix.msg.save-as-into-example", { folder: ws!.name }));
        else if (rel === current)
          save(current, body); // onto itself: a save, which asks over a change on disk
        else if (rel)
          api.save(rel, body).then(() => {
            reload();
            open(rel);
          }, fail);
        else if (p) switchTo(null, () => api.saveAs(p, body), false); // the old file keeps what it had on disk
      }, fail);
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    a.download = baseName(current);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // save what is typed after a pause (700 ms after the last key); the file is the record
  const autosave = useRef<ReturnType<typeof setTimeout>>(undefined);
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

  // another script shown before autosave's pause ran out: what was typed in the one left is saved now, never dropped
  // with the draft when the next one loads (julix#135)
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the script shown changes, not when save does
  useEffect(() => {
    const was = draftOf.current,
      t = draftRef.current;
    if (!was || was === current || t === null || theirsRef.current) return;
    draftOf.current = null;
    clearTimeout(autosave.current);
    void save(was, t);
  }, [current]);

  /** The script's text now (what is typed, else what was read). */
  const textNow = () => draftRef.current ?? doc?.text ?? "";
  const text = draft ?? doc?.text ?? ""; // as drawn: it follows typing once it pauses
  const debugging = runs.some((r) => r.debug && (r.state === "running" || r.state === "queued"));
  const command = useCallback(
    (c: DebugCommand) => {
      api.debug(c).catch(fail);
    },
    [fail],
  );
  // the run notch: Kernel › Run controls opens or closes it, as Ctrl . does (hover, focus and its key open it too)
  const notch = useRef<NotchHandle>(null);
  const run = useCallback(
    (kind: "file" | "cell" | "line", code?: string, line = 1, debug = false) => {
      if (kind === "file" && paused && !debug) return command("continue"); // F5 while a debug run waits goes on
      if (!current || extOf(current) !== "jl") return; // as the Run key: off, and its hover says why
      if (asking()) return; // the script changed on disk: which text runs waits for the answer
      const now = draftRef.current ?? doc?.text ?? "";
      if (draftRef.current !== null) save(current, draftRef.current);
      keep(current); // a running file's tab (its spinner) stays
      const dbg = debug ? { debug: true, breakpoints: bps[current] ?? [] } : {};
      api
        .run(kind, kind === "file" ? { path: current, code: now, ...dbg } : { path: current, code, line, ...dbg })
        .catch(fail);
      setHidden((h) => (h.b ? { ...h, b: false } : h));
    },
    [current, doc, save, show, fail, paused, command, bps, asking, keep],
  );
  const setBreakpoints = useCallback(
    (path: string, list: Breakpoint[]) => {
      setBps((m) => {
        const n = { ...m, [path]: list };
        if (!list.length) delete n[path];
        return n;
      });
      if (debugging) api.setBreakpoints(path, list).catch(() => {}); // the run that's going takes them at once
    },
    [debugging],
  );
  const toggleBreakpoint = useCallback(
    (path: string, line: number) => {
      const list = bps[path] ?? [];
      setBreakpoints(
        path,
        list.some((b) => b.line === line)
          ? list.filter((b) => b.line !== line)
          : [...list, { line, enabled: true }].sort((a, b) => a.line - b.line),
      );
    },
    [bps, setBreakpoints],
  );
  // the gutter's right click: add, remove, turn off, or give a breakpoint a condition (Julia code read where it stops)
  const bpItems = ({ path, line }: { path: string; line: number }): MenuEntry[] => {
    const list = bps[path] ?? [],
      b = list.find((x) => x.line === line);
    const put = (n: Breakpoint) =>
      setBreakpoints(
        path,
        [...list.filter((x) => x.line !== line), n].sort((p, q) => p.line - q.line),
      );
    const condition = () =>
      setAsk({
        help: HELP["breakpoint-condition"],
        title: `Condition for ${baseName(path)}:${line}`,
        label: "Stop when (Julia)",
        value: b?.condition ?? "",
        ok: b?.condition ? "Change" : "Add",
        note: "Julia code, read in the frame each time the line comes: it stops when this is true.",
        run: (c) => put({ ...(b ?? { line, enabled: true }), condition: c }),
      });
    return b
      ? [
          { id: "bp-cond", label: b.condition ? "Edit condition…" : "Add condition…", run: condition },
          ...(b.condition
            ? [{ id: "bp-nocond", label: "Remove condition", run: () => put({ ...b, condition: undefined }) }]
            : []),
          {
            id: "bp-on",
            label: b.enabled === false ? "Enable breakpoint" : "Disable breakpoint",
            run: () => put({ ...b, enabled: b.enabled === false }),
          },
          "-",
          { id: "bp-rm", label: "Remove breakpoint", shortcut: "F9", run: () => toggleBreakpoint(path, line) },
        ]
      : [
          { id: "bp-add", label: "Add breakpoint", shortcut: "F9", run: () => toggleBreakpoint(path, line) },
          { id: "bp-addc", label: "Add conditional breakpoint…", run: condition },
        ];
  };
  const runConsole = useCallback(
    (code: string) => {
      api.run("console", { code }).catch(fail);
    },
    [fail],
  );
  const runCellAtCursor = () => {
    const c = cellAt(textNow(), cursor.get().line);
    if (c) run("cell", c.code, c.cell.from);
  };

  // undo in Files (julix#118, paperboat-ui#205): a rename or move, a new script, folder or copy, and Move to trash are
  // the window's steps; Ctrl Z in the tree, the toast's Undo and Edit › Undo (while Files has the focus) take them back,
  // each checked on disk by the server (a refusal says why and changes nothing)
  const under = (x: string, from: string) => x === from || x.startsWith(`${from}/`);
  const moveIn = (x: string, from: string, to: string) => (under(x, from) ? to + x.slice(from.length) : x);
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  /** What follows a move: tabs, pinned tabs, the shown file, the kept editor states. */
  const movedTo = (from: string, to: string) => {
    docStates.rename(from, to);
    const by = (x: string | null) => (x === null ? null : moveIn(x, from, to));
    setStrip((s) => ({ tabs: s.tabs.map((x) => moveIn(x, from, to)), current: by(s.current), preview: by(s.preview) }));
    setPinned((s) => new Set([...s].map((x) => moveIn(x, from, to))));
  };
  /** What follows the trash: its tabs close (remembered, to open again if it comes back) and its kept states go. */
  const wasOpen = useRef(new Set<string>());
  const [trashVersion, setTrashVersion] = useState(0);
  const trashedHere = (p: string) => {
    const gone = tabsRef.current.filter((x) => under(x, p));
    gone.forEach((x) => wasOpen.current.add(x));
    docStates.drop(p);
    if (gone.length) {
      setStrip((s) => ({
        ...afterClose(s.tabs, s.current, gone),
        preview: s.preview && gone.includes(s.preview) ? null : s.preview,
      }));
      setPinned((s) => new Set([...s].filter((x) => !gone.includes(x))));
    }
    setTrashVersion((n) => n + 1);
  };
  const restoredHere = (p: string) => {
    setTrashVersion((n) => n + 1);
    for (const x of [...wasOpen.current])
      if (under(x, p)) {
        wasOpen.current.delete(x);
        open(x, x !== p ? "side" : "keep");
      }
  };
  const fileSteps = useFileHistory(fileOps, {
    show,
    // what is typed in the shown script is saved before a step moves or trashes it
    before: async () => {
      const c = currentRef.current,
        t = draftRef.current;
      if (c && t !== null) await save(c, t);
    },
    follow: { moved: movedTo, trashed: trashedHere, restored: restoredHere, done: reload },
  });
  /** What is typed in the shown script saved first, when it is `p` or in it (a move or the trash takes it). */
  const settled = async (p: string) => {
    const c = currentRef.current,
      t = draftRef.current;
    return !(c && t !== null && under(c, p)) || (await save(c, t));
  };
  const step = (s: FileStep) => {
    fileSteps.record(s);
    show(fileSteps.toast(s));
  };
  useEffect(() => {
    fileSteps.clear();
    wasOpen.current.clear();
  }, [ws?.root]);
  // Edit › Undo follows the focus: Files' step while the tree had it last, else the script's
  const [, setFocusIn] = useState(undoFocus());
  useEffect(() => {
    const f = () => queueMicrotask(() => setFocusIn(undoFocus()));
    addEventListener("focusin", f);
    return () => removeEventListener("focusin", f);
  }, []);
  const undoWords = editUndoLabels(fileSteps);
  // the trash (Files › ⋯ › Trash (n)…): read as the folder opens and after every step
  const [trashList, setTrashList] = useState<{ list: TrashItem[]; keep: number | null } | null>(null);
  useEffect(() => {
    if (ws && !ro) api.trashed().then(setTrashList, () => setTrashList(null));
  }, [ws, ro, trashVersion]);
  // Make a package from these… (julix#114): the files chosen in Files (Shift or Ctrl click), and the dialog's files
  const [chosenFiles, setChosenFiles] = useState<string[]>([]);
  const [making, setMaking] = useState<string[] | null>(null);
  // a folder asked for by typing it (a browser has no folder dialog), and what waits on it
  const [askFolder, setAskFolder] = useState<{ title: string; done: (p: string | null) => void } | null>(null);
  useEffect(() => setChosenFiles([]), [ws?.root]);
  const pickFolder = (title: string): Promise<string | null> =>
    sh ? sh.pickFolder(title) : new Promise((done) => setAskFolder({ title, done }));

  // New script: in the workspace, a name; with none, where it goes (the system's dialog, or a typed path)
  const newScript = (dir = current && !current.startsWith("@") ? folderOf(current) : "") => {
    if (ro) {
      show(toast("julix.msg.new-script-in-example", { folder: ws!.name }));
      return;
    }
    if (!ws) {
      if (sh)
        sh.pickSave("untitled.jl", ["jl"], "New script").then(
          (p) => p && switchTo(null, () => api.saveAs(p, NEW_SCRIPT)),
          fail,
        );
      else
        setAsk({
          help: HELP["new-script"],
          title: "New script",
          label: "Whole path",
          value: `${home ? "~" : ""}/untitled.jl`,
          ok: "Create",
          run: (p) =>
            switchTo(null, () => api.saveAs(home && /^~(\/|$)/.test(p) ? home + p.slice(1) : p, NEW_SCRIPT, true)),
        });
      return;
    }
    setAsk({
      help: HELP["new-script"],
      title: "New script",
      label: "Name",
      value: "untitled.jl",
      ok: "Create",
      run: (name) =>
        api
          .create(
            dir ? `${dir}/${name.endsWith(".jl") ? name : `${name}.jl`}` : name.endsWith(".jl") ? name : `${name}.jl`,
            NEW_SCRIPT,
          )
          .then((r) => {
            reload();
            open(r.path);
            step({ kind: "create", items: [{ path: r.path, expect: r.expect }] });
          }, fail),
    });
  };

  const newFolder = (dir: string) =>
    setAsk({
      help: HELP["new-folder"],
      title: "New folder",
      label: "Name",
      ok: "Create",
      run: (n) =>
        api.mkdir(dir ? `${dir}/${n}` : n).then((r) => {
          reload();
          step({ kind: "create", items: [{ path: r.path, expect: r.expect }] });
        }, fail),
    });
  /** A move: the tabs follow (the kept editor states too: `fileSteps`' `moved`), and it is a step. */
  const moveFile = (from: string, to: string) => {
    if (to === from) return;
    const go = () =>
      api.move(from, to).then((r) => {
        reload();
        movedTo(from, to);
        step({ kind: "move", items: [{ from, to, expect: r.expect }] });
      }, fail);
    void settled(from).then((ok) => {
      if (ok) void go();
    });
  };
  /** How many files a folder holds, by the tree the server sent. */
  const filesIn = (p: string): number => {
    const count = (e: Entry): number => (e.kind === "file" ? 1 : (e.children ?? []).reduce((n, c) => n + count(c), 0));
    const find = (es: Entry[]): Entry | undefined => {
      for (const e of es) {
        if (e.path === p) return e;
        if (e.children && p.startsWith(`${e.path}/`)) return find(e.children);
      }
      return undefined;
    };
    const e = find(tree.files);
    return e ? count(e) : 0;
  };
  const rename = (p: string) =>
    setAsk({
      help: HELP.rename,
      title: "Rename",
      label: "Path in the folder",
      value: p,
      ok: "Rename",
      run: (to) => moveFile(p, to),
    });
  // Move to trash: no question now, it comes back (Ctrl Z, the toast's Undo, Files › ⋯ › Trash)
  const trash = (p: string) => {
    const go = () =>
      api.trash(p).then((r) => {
        trashedHere(p);
        reload();
        step({ kind: "trash", items: [{ path: p, id: r.id }] });
      }, fail);
    void settled(p).then((ok) => {
      if (ok) void go();
    });
  };
  const into = (e?: FileEntry) => (!e ? "" : e.kind === "folder" ? e.path : folderOf(e.path));
  // a file another app opens (apps.toml opens, paperboat-ui#116): in that app, by a morph of this window or in a new
  // one (Settings › General), once what is typed here is saved; a save that fails keeps the window here (its toast
  // says why). Julix's own and unclaimed types open here
  const settle = async () => !(current && draftRef.current !== null) || (await save(current, draftRef.current));
  const openAny = (p: string, how: How = "keep") =>
    openAnywhere(p, {
      apps,
      self: "julix",
      here: (q) => open(q, how),
      openIn: api.openIn,
      mode: shared.open,
      before: settle,
    }).catch(fail);
  // the well's Files key (Show files): the panel shown, the tree focused; Switch app…: this workspace's running apps
  // and recent files (paperboat-ui#129)
  const showFiles = () => {
    toggle("l", false);
    focusFiles();
  };
  const [switcher, setSwitcher] = useState<SwitchItem[] | null>(null);
  const openSwitcher = () => {
    if (ws)
      void api
        .sessions()
        .catch(() => [])
        .then((s) => setSwitcher(switchItems(s, recent, ws.root, "julix")));
  };
  const appLabels = Object.fromEntries(apps.map((a) => [a.name, a.label]));
  const treeActions: FileActions = ro
    ? {
        // an example: open and copy a path; no new, rename, duplicate, delete or move (drag)
        // another app's file opens there, on the example as the example (QA of Morph mode, X1: it opened here as text)
        onOpen: (e, by) => {
          if (e.kind === "file") void openAny(e.path, by?.keep ? "keep" : "look");
        },
        onCopyPath: (e) => {
          copy(e.path, "Path");
        },
      }
    : {
        onOpen: (e, by) => {
          if (e.kind === "file") void openAny(e.path, by?.keep ? "keep" : "look");
        },
        onNewFile: (e) => newScript(into(e)),
        onNewFolder: (e) => newFolder(into(e)),
        onRename: (e) => rename(e.path),
        onDuplicate: (e) => {
          api.copy(e.path, e.path).then((r) => {
            reload();
            open(r.path);
            step({ kind: "copy", items: [{ path: r.path, expect: r.expect }], of: e.path });
          }, fail);
        },
        onDelete: (e) => trash(e.path),
        onCopyPath: (e) => {
          copy(e.path, "Path");
        },
        onMove: (src, dst) => {
          const to = `${dst ? `${into(dst)}/` : ""}${src.name}`;
          // a folder of over 100 files asks first (the owner, 2026-12-06): a drag is easy to make by mistake
          const n = src.kind === "folder" ? filesIn(src.path) : 0;
          if (n <= 100 || to === src.path) return moveFile(src.path, to);
          setAsk({
            help: HELP["move-folder"],
            title: `Move ${src.name} to ${dst ? `${into(dst)}/` : "the top of the folder"}?`,
            note: `It holds ${n} files. Undo or Ctrl Z in Files brings it back.`,
            ok: "Move",
            run: () => moveFile(src.path, to),
          });
        },
        onUndo: () => {
          void fileSteps.undo();
        },
        onRedo: () => {
          void fileSteps.redo();
        },
      };
  // an example's: what would change it stays in the menu, off, saying why
  const menuFor = (e?: FileEntry, chosen?: FileEntry[]): MenuEntry[] => {
    const items = menuItems(e, chosen);
    return ro
      ? items.map((m) =>
          typeof m === "object" && "id" in m && WRITES.has(m.id) ? { ...m, disabled: true, why: LOCKED } : m,
        )
      : items;
  };
  const menuItems = (e?: FileEntry, chosen?: FileEntry[]): MenuEntry[] => {
    if (!e || e.kind === "folder") {
      const dir = into(e);
      return [
        { id: "new", label: "New script here", shortcut: "Ctrl N", run: () => newScript(dir) },
        { id: "folder", label: "New folder here", run: () => newFolder(dir) },
        ...(e
          ? [
              "-" as const,
              { id: "rename", label: "Rename…", shortcut: "F2", run: () => rename(e.path) },
              {
                id: "path",
                label: "Copy path",
                icon: "copy" as const,
                run: () => {
                  copy(e.path, "Path");
                },
              },
              {
                id: "reveal",
                label: "Reveal in file manager",
                run: () => {
                  api.reveal(e.path).catch(fail);
                },
              },
              "-" as const,
              {
                id: "trash",
                label: "Move to trash",
                icon: "trash" as const,
                shortcut: "Del",
                run: () => trash(e.path),
              },
            ]
          : []),
      ];
    }
    const t = extOf(e.path);
    // Open in <app>: the app the manifests say owns the file (apps.toml `opens`), opened there as a click on it does
    const openIn = openInItem(e.path, apps, "julix", () => {
      void openAny(e.path);
    });
    return [
      { id: "open", label: "Open", shortcut: "Enter", run: () => open(e.path, "look") },
      { id: "side", label: "Open to the side", run: () => open(e.path, "side") },
      ...(openIn ? [openIn] : []),
      ...(t === "jl"
        ? [
            "-" as const,
            { note: "Julix" },
            { id: "run", label: "Run", icon: "play" as const, shortcut: "F5", run: () => runPath(e.path) },
          ]
        : []),
      "-",
      { id: "rename", label: "Rename…", shortcut: "F2", run: () => rename(e.path) },
      { id: "dup", label: "Duplicate", run: () => treeActions.onDuplicate!(e) },
      "-",
      {
        id: "path",
        label: "Copy path",
        icon: "copy",
        run: () => {
          copy(e.path, "Path");
        },
      },
      {
        id: "reveal",
        label: "Reveal in file manager",
        run: () => {
          api.reveal(e.path).catch(fail);
        },
      },
      // a package of the chosen files, else of this one (make-package-p7-3a9f.html, section 2); the dialog greys what nothing takes
      "-",
      makePackageItem((chosen ?? [e]).filter((c) => c.kind === "file").map((c) => c.path)),
      "-",
      { id: "trash", label: "Move to trash", icon: "trash", shortcut: "Del", run: () => trash(e.path) },
    ];
  };
  // a tab's menu: its own group (the closes, Pin), then the file's menu as the tree shows it, without Open
  const strip = orderTabs(tabs, pinned);
  const tabItems = (p: string): MenuEntry[] => {
    const e: FileEntry = { path: p, name: baseName(p), kind: "file", depth: 0 };
    const file = menuFor(e).filter(
      (m) => typeof m === "string" || !("id" in m) || !["open", "side", "in"].includes(m.id),
    );
    while (file[0] === "-") file.shift();
    return tabMenu(
      p,
      { tabs: strip, pinned, preview, dirty: (t) => t === current && draft !== null },
      {
        close: closeTabs,
        file,
        keep,
        pin: (t, on) =>
          setPinned((s) => {
            const n = new Set(s);
            if (on) n.add(t);
            else n.delete(t);
            return n;
          }),
      },
    );
  };
  const makePackageItem = (paths: string[]) => makeItem(paths, () => setMaking(paths), MAKE_WHY);
  const runPath = (p: string) => {
    open(p);
    keep(p);
    api.run("file", { path: p }).catch(fail);
    setHidden((h) => ({ ...h, b: false }));
  };

  // the run and debug keys (the editor has its own: Ctrl Enter, Shift Enter); every chord with Ctrl is the registry's
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "F5" && mod && !e.defaultPrevented) {
        e.preventDefault();
        run("file", undefined, 1, true);
        return;
      }
      if (e.key === "F5" && e.shiftKey && debugging) {
        e.preventDefault();
        command("stop");
        return;
      }
      if (e.key === "F6" && debugging && !paused) {
        e.preventDefault();
        command("pause");
        return;
      }
      if (paused && (e.key === "F10" || e.key === "F11")) {
        e.preventDefault();
        command(e.key === "F10" ? "over" : e.shiftKey ? "out" : "into");
        return;
      }
      if (e.key === "F5" && !e.defaultPrevented) {
        e.preventDefault();
        run("file");
        return;
      }
      // F1: the docs' page of the panel or dialog with the focus (its help id); in the script's text, or with nothing
      // focused, Help with Julia's docs
      if (e.key === "F1") {
        e.preventDefault();
        f1(() => setDialog("help"));
      }
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, [run, paused, debugging, command]);

  // Screenshot and annotate (Alt S, the kit's): Save writes into the folder's screenshots/; none in an example
  const shot = useScreenshot({
    app: "julix",
    folder: ws?.name,
    save: ws && !ro ? saveShots : null,
    notify: show,
  });

  // the command registry: the menu bar, the command search and the shortcuts read it (REBRAND "Menu bar")
  const view = editorView;
  const commands: Command[] = julixCommands({
    ws,
    ro,
    current,
    preview,
    doc: !!doc,
    hubs: hubs.length > 0,
    recent: recentItems,
    undo: {
      files: !!undoWords.files,
      undo: undoWords.undo,
      redo: undoWords.redo,
      canUndo: fileSteps.canUndo,
      canRedo: fileSteps.canRedo,
    },
    editor,
    setEditor,
    shown: fit.shown,
    focus: { on: focusMode.on, onToggle: focusMode.toggle },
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
      files: showFiles,
      switchApp: openSwitcher,
      search: () => setSearch((x) => !x),
      toggle: (s) => toggle(s),
      setTheme,
      run: () => run("file"),
      cell: () => runCellAtCursor(),
      debug: () => run("file", undefined, 1, true),
      controls: () => notch.current?.toggle(),
      interrupt: () => {
        api.interrupt().catch(fail);
      },
      restart: () => {
        api.restart().catch(fail);
      },
      runtimes: () => {
        api.manageRuntimes().catch(fail);
      },
      make: () => setMaking(chosenFiles),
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
      openExample: (id) => {
        void openExample(id);
      }, // an example's window: its own folder
      offerExample: (e) =>
        offerExample({ id: e.id, name: e.name, pkg: e.package!, version: e.version ?? undefined, index: e.index }),
    },
  });
  commands.push(...shot.commands);
  useShortcuts(commands);
  const searchItems: SearchItem[] = [
    ...files(tree.files).map(
      (p): SearchItem => ({
        id: `f:${p}`,
        label: baseName(p),
        detail: folderOf(p),
        group: "Files",
        scope: "Files",
        icon: extOf(p) === "jl" ? "file-code" : "file",
        run: () => open(p, "look"),
      }),
    ),
    ...variables.map(
      (v): SearchItem => ({
        id: `v:${v.name}`,
        label: v.name,
        detail: `${v.type} · ${v.summary.slice(0, 40)}`,
        group: "Variables",
        scope: "Variables",
        icon: "a-variables",
        run: () => {
          setWtab("vars");
          toggle("r", false);
        },
      }),
    ),
    ...figures.map(
      (f): SearchItem => ({
        id: `g:${f.run}:${f.n}`,
        label: `Figure ${f.n}`,
        detail: `${baseName(f.source)} · ${f.time ? new Date(f.time).toTimeString().slice(0, 5) : ""}`,
        group: "Figures",
        scope: "Figures",
        icon: "file-media",
        run: () => {
          setShown({ run: f.run, n: f.n });
          toggle("f", false);
        },
      }),
    ),
    ...commands
      .filter((c) => !c.quiet)
      .map((c): SearchItem => {
        const g = c.group === EXAMPLES_TO_INSTALL ? EXAMPLES_TO_INSTALL_LABEL : c.menu === "help" ? "Help" : "Commands",
          on = typeof c.enabled === "function" ? c.enabled() : (c.enabled ?? true);
        return {
          id: c.id,
          label:
            c.menu === "view" && c.group === "theme"
              ? `Theme: ${c.label}`
              : c.menu === "view" && c.group === "panels"
                ? `${c.checked ? "Hide" : "Show"} ${c.label}`
                : c.label,
          shortcut: c.shortcut,
          group: g,
          scope: g === EXAMPLES_TO_INSTALL_LABEL ? "Commands" : g,
          icon: c.icon ?? "command",
          disabled: !on,
          why: c.why,
          ...(c.meta ? { detail: c.meta } : {}),
          run: c.run,
        };
      }),
  ];
  // Ctrl K's line over the keys for an example of a package you don't have: what Enter does
  const exampleFooter = (sel: SearchItem | undefined) => {
    const e =
      sel?.group === EXAMPLES_TO_INSTALL_LABEL
        ? examples.find((x) => `example:${x.id}` === sel.id && x.source === "index")
        : undefined;
    return e ? exampleLine(e) : undefined;
  };
  // the hubs are read again as anything that shows them opens
  useEffect(() => {
    if (search || dialog === "settings") readHubs();
  }, [search, dialog, readHubs]);

  // Help (F1): Julia's own docs, from the session (the names it can reach, their docstrings); the shortcuts page
  // is the kit's, from the keys Julix answers
  const help = useMemo<HelpProvider>(
    () => ({
      items: (q) => api.helpItems(q).catch(() => []),
      page: (id) =>
        api.helpPage(id).then(
          (r) => ({ title: id, kind: "docstring", html: r.html || "<p>No docstring.</p>" }),
          () => null,
        ),
    }),
    [],
  );

  const isJl = !!current && extOf(current) === "jl";
  const scriptCells = useMemo(() => (isJl ? cells(text) : []), [isJl, text]);
  const shownFig = shown && figures.find((f) => f.run === shown.run && f.n === shown.n);
  // Save (the Figure panel's key): the system's dialog (a whole path typed, in a browser), in the folder opened or,
  // for an example, the documents folder; SVG or PNG as the figure offers; Julix's server writes it
  const saveFigure = async (f: Figure) => {
    try {
      const { formats, why } = await api.figureFormats(f.run, f.n);
      const dir = saveFolder(ws, info?.documents ?? (home ? `${home}/Documents` : ""));
      const suggested = `${dir.replace(/[\\/]+$/, "")}/${figureStem(f.source, f.n)}.${formats[0]}`;
      const write = async (chosen: string) => {
        const t = saveTarget(home && /^~(\/|$)/.test(chosen) ? home + chosen.slice(1) : chosen, formats);
        if ("refused" in t)
          return show(
            toast("julix.msg.figure-format-refused", {
              format: t.refused.toUpperCase(),
              why: why ?? say("julix.msg.figure-formats", { formats: formats.join(" or ").toUpperCase() }).title,
            }),
          );
        const stage =
          f.mime === FIGURE && t.format === "png" && !formats.includes("svg")
            ? document.querySelector<HTMLElement>(".figp .figstage")
            : null;
        const png = stage ? (stagePng(stage) ?? undefined) : undefined;
        const r = await api.saveFigure(f.run, f.n, t.path, png);
        show(toast("julix.msg.figure-saved", { name: baseName(r.path), where: why ?? tilde(r.path, home) }));
      };
      if (sh) {
        const p = await sh.pickSave(suggested, formats, "Save the figure");
        if (p) await write(p);
      } else
        setAsk({
          help: HELP["save-figure"],
          title: "Save the figure",
          label: "Whole path",
          value: tilde(suggested, home),
          ok: "Save",
          run: (p) => {
            write(p).catch(fail);
          },
        });
    } catch (e) {
      fail(e);
    }
  };
  const julia = runs.findLast((r) => r.runtime)?.runtime;
  // in a window too narrow for the bar's keys: icons only (the kit's useBarFit; the menus one Menu key)
  const bar = useBarFit();

  return (
    <DocsScope docs={docsAt()}>
      {/* the kit's own toasts link Learn more to Julix's docs */}
      <div className="win frame">
        <Morph app="julix" label="Julix" before={settle} />
        <header ref={bar} className="bar">
          <span className="lk">
            <AppMark app="julix" size={26} idle={!running} label="Julix" />
            <span className="wm">Julix</span>
          </span>
          <MenuBar commands={commands} menus={MENUS} groupTitles={GROUP_TITLES} />
          {ws && (
            <WorkspaceWell
              workspace={ws}
              home={home}
              recent={recentItems}
              hubs={hubs.map(kitHub)}
              opening={opener.opening}
              onOpenFolder={openFolder}
              onConnect={connect}
              onClose={closeWorkspace}
              onSwitchHub={toHub}
              onNewHub={newHub}
              onUseFolder={openFolder}
              onFiles={showFiles}
              onOpenInMalachite={
                hub && !hub.missing
                  ? () => {
                      void openInApp(
                        { app: "malachite", label: appLabels.malachite ?? "Malachite" },
                        () => api.hubInMalachite(hub.id),
                        { mode: shared.open, before: settle, path: "" },
                      ).then(() => {
                        if (shared.open === "window")
                          show(toast("julix.msg.hub-opens-in-malachite", { hub: hub.name }));
                      }, fail);
                    }
                  : undefined
              }
            />
          )}
          <span className="bend">
            <JuliaRuntimes running={running} starting={session === "starting"} version={peekVersion} />
            <Notifications {...notes} />
            <PanelsKey
              panels={PANELS.map((p) => ({ id: p.side, label: p.name, keys: p.keys, shown: fit.shown(p.side) }))}
              layout={LAYOUT}
              onToggle={toggle}
            />
            <WindowKeys />
          </span>
        </header>

        {info && !ws && (
          <main className="ws start">
            <div className="mid bay">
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
                    if (f?.path) {
                      if (f.type || /\.\w+$/.test(f.name)) openAbs(f.path);
                      else
                        switchTo({ name: baseName(f.path), path: f.path }, () =>
                          api.workIn({ kind: "folder", path: f.path! }),
                        );
                    } else setDialog(f && /\.\w+$/.test(f.name) ? "file" : "folder");
                  }}
                />
              </section>
            </div>
          </main>
        )}
        {ws && (
          <main className="ws">
            <Panel
              help={HELP.files}
              name="Files"
              count={`${files(tree.files).length}`}
              side="left"
              {...fit.panel("l")}
              icon="folder"
              width={FILES_W}
              className="filesp"
              tools={
                ro ? undefined : (
                  <>
                    <Key
                      size="sm"
                      kind="quiet"
                      round
                      icon="new-file"
                      label="New script (Ctrl N)"
                      onClick={() => newScript("")}
                    />
                    <Key
                      size="sm"
                      kind="quiet"
                      round
                      icon="new-folder"
                      label="New folder"
                      onClick={() => newFolder("")}
                    />
                    <FilesMoreKey
                      items={[
                        ...fileStepMenu(fileSteps),
                        "-",
                        trashMenuItem(trashList?.list.length ?? 0, () => setDialog("trash")),
                      ]}
                    />
                  </>
                )
              }
            >
              <FileTree
                entries={rows(tree.files)}
                active={current ?? undefined}
                actions={treeActions}
                menu={menuFor}
                ariaLabel="Files"
                onSelect={(c) => setChosenFiles(c.filter((e) => e.kind === "file").map((e) => e.path))}
                labels={{
                  newFile: "New script",
                  empty: "No files yet: make a script (Ctrl N), or open an example (Ctrl K).",
                }}
              />
              <div className="sfoot" title={ws.root}>
                {ws.kind === "hub" ? (
                  <>
                    <HubMark size={14} />
                    <code>history kept by Malachite</code>
                  </>
                ) : (
                  <>
                    <FolderGlyph />
                    <code>{tilde(ws.root, home)}</code>
                  </>
                )}
              </div>
            </Panel>

            <div className="mid bay">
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
                  cache={example.cache}
                  onCopy={copyExample}
                />
              )}
              <Split
                className={`top${laid.f ? " fig-hidden" : ""}`}
                sized="end"
                size={laid.f ? SLIM_WIDTH : figW}
                defaultSize={figWidth()}
                min={320}
                otherMin={SCRIPT_MIN}
                onSize={setFigW}
                onHidden={() => toggle("f", true)}
                label="Figure width"
              >
                <section className="panel ed" aria-label="Script" data-help={HELP.script} data-focus>
                  <EditorTabs
                    label="Open scripts"
                    current={current}
                    onShow={(p) => open(p, "look")}
                    onClose={close}
                    menu={tabItems}
                    onKeep={keep}
                    tabs={strip.map((p) => ({
                      id: p,
                      icon: busy?.path === p ? <Spinner size={12} label="Running" /> : undefined,
                      dirty: p === current && draft !== null,
                      pinned: pinned.has(p),
                      preview: p === preview,
                    }))}
                    onUnpin={(p) => setPinned((s) => new Set([...s].filter((x) => x !== p)))}
                  >
                    {isJl && (
                      <Key
                        size="sm"
                        kind="quiet"
                        icon="play"
                        onClick={runCellAtCursor}
                        title="Run the cell at the cursor (Ctrl Enter)"
                      >
                        Run cell
                      </Key>
                    )}
                  </EditorTabs>
                  {bpAt && (
                    <div
                      className="file-menu own gmenu"
                      style={{ left: Math.min(bpAt.x, innerWidth - 290), top: Math.min(bpAt.y, innerHeight - 200) }}
                    >
                      <Menu
                        label={`${baseName(bpAt.path)}:${bpAt.line}: breakpoint`}
                        items={bpItems(bpAt)}
                        onClose={() => setBpAt(null)}
                      />
                    </div>
                  )}
                  <div className="body">
                    {!current && (
                      <div className="empty-state">
                        <div className="welcome">
                          <AppMark app="julix" size={72} idle label="" />
                          <p>Open a script, or make one. The examples open from Ctrl K: Open example.</p>
                          {!ro && (
                            <span>
                              <Key kind="primary" icon="new-file" onClick={() => newScript("")}>
                                New script
                              </Key>
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    {doc &&
                      doc.path === current &&
                      (mediaOf(doc.path) === "image" ? (
                        <p className="empty-state">An image: Julix edits scripts and text.</p>
                      ) : (
                        <Code
                          key={doc.path}
                          states={docStates}
                          path={doc.path}
                          text={textNow()}
                          onChange={edited}
                          onPos={(p: EditorPos) => cursor.set({ line: p.line, col: p.col })}
                          busy={busy?.path === doc.path ? busy : undefined}
                          settings={editor}
                          breakpoints={bps[doc.path]}
                          onBreakpoint={(l) => toggleBreakpoint(doc.path, l)}
                          onBreakpointMenu={(line, x, y) => setBpAt({ path: doc.path, line, x, y })}
                          stopAt={paused?.source === doc.path ? paused.line : undefined}
                          results={results[doc.path]}
                          variables={variables}
                          onFigure={(run, n) => {
                            setShown({ run, n });
                            toggle("f", false);
                          }}
                          appTheme={appTheme}
                          session={session === "running" ? juliaSession : undefined}
                          readOnly={ro}
                          run={{
                            cell: (c, l) => run("cell", c, l),
                            line: (c, l) => run("line", c, l),
                            file: () => run("file"),
                            save: () => draftRef.current !== null && current && save(current, draftRef.current),
                          }}
                        />
                      ))}
                  </div>
                  {doc && isJl && (
                    <div className="efoot">
                      <Where cursor={cursor} cells={scriptCells} />
                      <span className="efoot-keys">
                        <span>
                          <kbd className="kbd">Ctrl Enter</kbd> cell
                        </span>
                        <span>
                          <kbd className="kbd">Shift Enter</kbd> line
                        </span>
                        <span>
                          <kbd className="kbd">F5</kbd> file
                        </span>
                      </span>
                    </div>
                  )}
                </section>

                <Panel
                  help={HELP.figure}
                  name={shownFig ? `Figure ${shownFig.n}` : "Figure"}
                  count={shownFig ? baseName(shownFig.source) : undefined}
                  side="right"
                  {...fit.panel("f")}
                  icon="file-media"
                  width={figW}
                  className="figp"
                  tools={
                    shownFig && (
                      <>
                        {shownFig.mime === FIGURE && (
                          <Key
                            size="sm"
                            kind="quiet"
                            onClick={() => setResetSeq((n) => n + 1)}
                            title="Back to the scripted view"
                          >
                            Reset view
                          </Key>
                        )}
                        <Key
                          round
                          size="sm"
                          kind="quiet"
                          icon="desktop-download"
                          label="Save the figure… (SVG or PNG)"
                          onClick={() => saveFigure(shownFig)}
                        />
                      </>
                    )
                  }
                >
                  <div className="fbody">
                    {shownFig ? (
                      <Suspense
                        fallback={
                          <p className="empty-state">
                            <Spinner size={12} /> Drawing the figure…
                          </p>
                        }
                      >
                        <FigurePane
                          f={shownFig}
                          label={`Figure ${shownFig.n} of ${baseName(shownFig.source)}`}
                          resetSeq={resetSeq}
                        />
                      </Suspense>
                    ) : (
                      <p className="empty-state">
                        No figure yet. A JulixPlot figure appears here to pan, zoom and orbit; anything else your code
                        shows as SVG or PNG appears as an image.
                      </p>
                    )}
                  </div>
                </Panel>
              </Split>

              {/* the notch before the console in the tab order (its layer is fixed: where it sits is the bay's edge): the
              console's line keeps Tab for completion */}
              <RunNotch
                session={session}
                detail={detail}
                runs={runs}
                paused={paused}
                debugging={debugging}
                script={isJl ? current : null}
                runtime={julia && `julia ${julia.version}`}
                onRun={() => run("file")}
                onCell={runCellAtCursor}
                onInterrupt={() => {
                  api.interrupt().catch(fail);
                }}
                onRestart={() => {
                  api.restart().catch(fail);
                }}
                onRuntimes={() => {
                  api.manageRuntimes().catch(fail);
                }}
                onDebug={command}
                onLine={showLine}
                handle={notch}
              />
              <Console
                runs={runs}
                running={running}
                state={session}
                hidden={hidden.b}
                onHidden={(h) => toggle("b", h)}
                onRun={runConsole}
                onFigure={(run, n) => {
                  setShown({ run, n });
                  toggle("f", false);
                }}
              />
            </div>

            <Panel
              help={HELP.workspace}
              name="Workspace"
              count={julia ? `julia ${julia.version}` : session === "starting" ? "starting…" : ""}
              side="right"
              {...fit.panel("r")}
              icon="a-variables"
              width={WORKSPACE_W}
            >
              <Workspace
                tab={wtab}
                onTab={setWtab}
                variables={variables}
                figures={figures}
                shown={shown}
                onCopy={copy}
                onError={fail}
                onShow={(f) => {
                  setShown(f);
                  toggle("f", false);
                }}
                paused={!!paused}
                debug={
                  <Debug
                    paused={paused}
                    debugging={debugging}
                    current={isJl ? current : null}
                    breakpoints={bps}
                    onStart={() => run("file", undefined, 1, true)}
                    onCommand={command}
                    onBreakpoints={setBreakpoints}
                    onOpen={(p) => open(p, "look")}
                    onError={fail}
                  />
                }
              />
            </Panel>
          </main>
        )}

        {switcher && (
          <HelpScope id={HELP["app-switcher"]}>
            <AppSwitcher
              items={switcher}
              example={ro}
              labels={appLabels}
              onClose={() => setSwitcher(null)}
              onFile={(p) => {
                setSwitcher(null);
                void openAny(p);
              }}
              onApp={(it) => {
                setSwitcher(null);
                void openInApp(
                  { app: it.app, label: appLabels[it.app] ?? it.app, file: it.file },
                  async () => ({ url: it.url }),
                  { mode: shared.open, before: settle, path: "" },
                ).catch(fail);
              }}
            />
          </HelpScope>
        )}
        {search && (
          <HelpScope id={HELP.search}>
            <Search
              items={searchItems}
              footer={exampleFooter}
              scopes={["All", "Files", "Variables", "Figures", "Commands", "Help"]}
              placeholder={ws ? `Search ${ws.name}, or run a command` : "Run a command"}
              onClose={() => setSearch(false)}
            />
          </HelpScope>
        )}
        {ask && <AskDialog ask={ask} onClose={() => setAsk(null)} />}
        {offer && (
          <HelpScope id={HELP["example-offer"]}>
            <ExampleOffer
              name={offer.name}
              pkg={offer.pkg}
              version={offer.version}
              index={offer.index}
              adds={offer.adds}
              onInstall={() => installAndOpen(offer)}
              onClose={() => setOffer(null)}
            />
          </HelpScope>
        )}
        {making && ws && (
          <HelpScope id={HELP["make-package"]}>
            <MakePackage
              paths={making}
              root={ws.root}
              hub={ws.kind === "hub" && !ro ? ws.name : undefined}
              show={show}
              pickFolder={pickFolder}
              onMade={() => {
                void reload();
              }}
              onClose={() => setMaking(null)}
            />
          </HelpScope>
        )}
        {askFolder && (
          <HelpScope id={HELP["typed-path"]}>
            <TypedPath
              title={askFolder.title}
              onClose={() => {
                askFolder.done(null);
                setAskFolder(null);
              }}
              onOpen={(p) => {
                askFolder.done(p);
                setAskFolder(null);
              }}
            />
          </HelpScope>
        )}
        {dialog === "settings" && (
          <HelpScope id={HELP.settings}>
            <Settings
              app="Julix"
              page={settingsPage}
              onClose={() => setDialog(null)}
              pages={[
                {
                  id: "general",
                  label: "General",
                  icon: "a-settings",
                  body: <GeneralSettings settings={shared} set={set} />,
                },
                {
                  id: "julix",
                  label: "Julix",
                  icon: "mark-julix",
                  body: <JuliaSettings ws={ws} home={home} julia={julia} />,
                },
                {
                  id: "editor",
                  label: "Editor",
                  icon: "file-code",
                  body: <EditorSettingsPane settings={editor} onSettings={setEditor} lintNote="Julia's parser" />,
                },
                ...(ws?.kind === "hub"
                  ? [
                      {
                        id: "hub",
                        label: "Hub",
                        icon: "mark-malachite" as const,
                        body: (
                          <>
                            <SettingsSection title="The hub">
                              <SettingRow label="Name" hint="Julix keeps its scripts, data and figures here">
                                <span className="well">{ws.name}</span>
                                <Key size="sm" onClick={connect}>
                                  Switch hub…
                                </Key>
                              </SettingRow>
                              <SettingRow
                                label="Folder"
                                hint={
                                  hub && hub.place !== "local"
                                    ? "In the cloud: its app on this computer keeps it in sync"
                                    : "On this computer"
                                }
                              >
                                <span className="well path" title={ws.root}>
                                  <span>{`\u200e${hub?.shown ?? tilde(ws.root, home)}`}</span>
                                </span>
                              </SettingRow>
                              <SettingRow
                                label="Close hub"
                                hint="Julix goes back to its Start page; the hub and its files stay"
                              >
                                <Key size="sm" onClick={closeWorkspace}>
                                  Close hub
                                </Key>
                              </SettingRow>
                            </SettingsSection>
                            <p className="settings-note">
                              The hub's own settings (its author, history, what it leaves out) are set in Malachite.
                            </p>
                          </>
                        ),
                      },
                    ]
                  : []),
                {
                  id: "shortcuts",
                  label: "Shortcuts",
                  icon: "keys",
                  body: <ShortcutList commands={[...commands, ...EDITOR_KEYS]} menus={MENUS} />,
                },
              ]}
            />
          </HelpScope>
        )}
        {dialog === "hub" && (
          <HelpScope id={HELP["connect-hub"]}>
            <ConnectHub
              app="Julix"
              hubs={hubs.map(kitHub)}
              opening={opener.opening}
              onClose={() => setDialog(null)}
              onConnect={(id) => {
                setDialog(null);
                if (id !== ws?.hub) toHub(id);
              }}
              onNew={() => {
                setDialog(null);
                newHub();
              }}
            />
          </HelpScope>
        )}
        {dialog === "ask" && (
          <HelpScope id={HELP["open-file"]}>
            <AskOpen
              what="a script"
              types={TYPES}
              hubs={hubs.length}
              onLocal={pickLocal}
              onConnect={connect}
              onClose={() => setDialog(null)}
            />
          </HelpScope>
        )}
        {dialog === "open" && (
          <HelpScope id={HELP["open-from-hub"]}>
            <OpenFile
              what="a script"
              types={TYPES}
              kinds="Scripts"
              hub={pickHub}
              list={async () => rows(tree.files)}
              onClose={() => setDialog(null)}
              describe={(e) => {
                const f = entryAt(tree.files, e.path);
                return (
                  f && (
                    <dl className="facts">
                      {f.mtime && (
                        <>
                          <dt>changed</dt>
                          <dd>{day(f.mtime)}</dd>
                        </>
                      )}
                      {f.size !== undefined && (
                        <>
                          <dt>size</dt>
                          <dd>{formatBytes(f.size)}</dd>
                        </>
                      )}
                    </dl>
                  )
                );
              }}
              onOpen={(p) => {
                setDialog(null);
                open(p);
              }}
            />
          </HelpScope>
        )}
        {dialog === "save" && current && (
          <HelpScope id={HELP["save-to-hub"]}>
            <SaveFile
              what={baseName(current)}
              types={TYPES}
              name={baseName(current).replace(/(\.\w+)?$/, "-v2$1")}
              hub={pickHub}
              list={async () => rows(tree.files)}
              onClose={() => setDialog(null)}
              onSave={(p) => {
                setDialog(null);
                if (p === current) save(current, textNow());
                else
                  api.save(p, textNow()).then(() => {
                    reload();
                    open(p);
                  }, fail);
              }}
            />
          </HelpScope>
        )}
        <HelpScope id={HELP["typed-path"]}>
          {dialog === "folder" && (
            <TypedPath
              title="Open folder"
              onClose={() => setDialog(null)}
              onOpen={(p) => {
                setDialog(null);
                switchTo({ name: baseName(p), path: p }, () => api.workIn({ kind: "folder", path: p }));
              }}
            />
          )}
          {dialog === "copy" && (
            <TypedPath
              title="Copy the example to"
              onClose={() => setDialog(null)}
              onOpen={(p) => {
                setDialog(null);
                copyTo(p);
              }}
            />
          )}
          {dialog === "file" && (
            <TypedPath
              title="Open a local file"
              what="file"
              onClose={() => setDialog(null)}
              onOpen={(p) => {
                setDialog(null);
                openAbs(p);
              }}
            />
          )}
        </HelpScope>
        {closing && current && (
          <HelpScope id={HELP.unsaved}>
            <Unsaved
              name={baseName(current)}
              closing={closing.what}
              onClose={() => setClosing(null)}
              onSave={() => {
                const then = closing.then;
                setClosing(null);
                save(current, textNow()).then((ok) => ok && then());
              }}
              onDiscard={() => {
                const then = closing.then;
                setClosing(null);
                putDraft(null);
                then();
              }}
            />
          </HelpScope>
        )}
        {theirs && (
          <Dialog
            help={HELP["changed-on-disk"]}
            title={`${baseName(theirs.path)} changed on disk`}
            wait
            onClose={() => {
              setTheirs(null);
              held.current = theirs;
            }}
            actions={
              <>
                <Key
                  onClick={() => {
                    putDraft(null);
                    fromDisk(theirs);
                    setTheirs(null);
                  }}
                >
                  Load from disk
                </Key>
                <Key
                  onClick={() => {
                    const t = draftRef.current;
                    setTheirs(null);
                    if (current && t !== null) save(current, t, true);
                  }}
                >
                  Keep mine
                </Key>
                {/* focused, not the kit's first key: it opens as someone types, and Enter or Space must lose nothing */}
                <Key
                  shortcut="Esc"
                  autoFocus
                  onClick={() => {
                    setTheirs(null);
                    held.current = theirs;
                  }}
                >
                  Not now
                </Key>
              </>
            }
          >
            <p>
              It was changed outside Julix while it has unsaved changes here. Load from disk drops yours; Keep mine
              saves yours over it. Not now saves neither: Julix asks again when you save or run.
            </p>
          </Dialog>
        )}
        {dialog === "trash" && ws && (
          <HelpScope id={HELP.trash}>
            <TrashDialog
              where={tilde(ws.root, home)}
              keep={trashList?.keep}
              list={trashList?.list ?? null}
              onClose={() => setDialog(null)}
              onRestore={(t) =>
                api.restore(t.id).then((r) => {
                  reload();
                  restoredHere(r.path);
                  setTrashVersion((n) => n + 1);
                }, fail)
              }
              onDelete={(t) => api.purge(t.id).then(() => setTrashVersion((n) => n + 1), fail)}
              onEmpty={() => api.emptyTrash().then(() => setTrashVersion((n) => n + 1), fail)}
            />
          </HelpScope>
        )}
        {dialog === "help" && (
          <HelpScope id={HELP.help}>
            <HelpWindow app="Julix" provider={help} commands={commands} onClose={() => setDialog(null)} />
          </HelpScope>
        )}
        {dialog === "about" && (
          <HelpScope id={HELP.about}>
            <AboutJulix version={info?.version ?? ""} julia={julia} onClose={() => setDialog(null)} />
          </HelpScope>
        )}
        {shot.element}
        <Toasts toasts={toasts} onDismiss={dismiss} />
        <HelpScope id={HELP["server-gone"]}>
          <ServerGone app="Julix" />
        </HelpScope>
      </div>
    </DocsScope>
  );
}

/** Settings › Julix: the Julia it runs on and the project it uses. Julix has no Julia settings of its own yet: paperboatd
 *  picks the runtime, and the folder is the project. */
function JuliaSettings({ ws, home, julia }: { ws: Place | null; home?: string; julia?: Run["runtime"] }) {
  const [peek, setPeek] = useState<{ version?: string; error?: string }>();
  useEffect(() => {
    api.runtimes().then(
      (p) => setPeek({ version: p.julia?.version }),
      (e) => setPeek({ error: e.message }),
    );
  }, []);
  const version = julia?.version ?? peek?.version;
  return (
    <SettingsSection title="Julia">
      <SettingRow
        label="Runtime"
        hint={
          peek?.error
            ? `paperboatd: ${peek.error}`
            : "Paperboat's Julia runtime: paperboatd starts a session for each folder"
        }
      >
        <span className="well">
          {version ? `Julia ${version}` : peek ? "no Julia runtime" : "asking paperboatd…"}
          {julia?.backend ? ` · ${julia.backend}` : ""}
        </span>
      </SettingRow>
      <SettingRow
        label="Project"
        hint={`${ws ? "The folder is the Julia project: its Project.toml and Manifest.toml" : "Open a folder: it becomes the Julia project"}. ${PACKAGES}`}
      >
        {ws && (
          <span className="well path" title={ws.root}>
            <span>{`\u200e${tilde(ws.root, home)}`}</span>
          </span>
        )}
      </SettingRow>
    </SettingsSection>
  );
}

/** What Julix itself ships; About adds the kit's libraries and the fonts. */
const CREDITS: Credit[] = [
  ["Julia", "the language and its runtime", "MIT", "https://julialang.org"],
  ["JulixPlot.jl", "figures", "MPL-2.0", "https://github.com/paperboatlab/JulixPlot.jl"],
  ["Cairo.jl, Colors.jl", "JulixPlot's drawing and colours", "MIT", "https://github.com/JuliaGraphics"],
  ["three.js", "3-D figures", "MIT", "https://threejs.org"],
];

function AboutJulix({ version, julia, onClose }: { version: string; julia?: Run["runtime"]; onClose: () => void }) {
  const [paperboat, setPaperboat] = useState<string | null>();
  useEffect(() => {
    api.paperboat().then(
      (r) => setPaperboat(r.version),
      () => {},
    );
  }, []);
  return (
    <About
      app="julix"
      role="A Julia workbench"
      version={version}
      paperboat={paperboat}
      repo="paperboatlab/julix"
      credits={CREDITS}
      onClose={onClose}
      info={[
        julia ? `Julia ${julia.version}` : "Julia (starts with the first run)",
        julia?.backend,
        "paperboat-runtime/0",
      ]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}
