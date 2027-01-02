// The one file workflow: the server switches the workspace (a folder, a hub, none) and the page reloads in it.
// Open folder…, Open file…, a whole path, the examples (open, offer, install, copy), the hubs, the recent list.
import {
  copyExampleTo,
  type Example,
  exampleFromUrl,
  hubsWindow,
  useExampleOffer,
  type useToasts,
  writeStored,
} from "@paperboatlab/ui";
import type { Hub } from "@paperboatlab/ui/hub";
import {
  baseName,
  recentFor,
  recentMenu,
  tilde,
  type Opening,
  type RecentEntry,
  type shell,
  type useOpening,
} from "@paperboatlab/ui/workspace";
import { type RefObject, useCallback, useMemo, useRef, useState } from "react";
import { api, guestMode, type HubInfo, type Workspace } from "./api.ts";
import { kitHub } from "./entries.ts";
import { APP, failed, toast } from "./help.ts";
import { TYPES } from "./OpenDialogs.tsx";
import type { How } from "./state/tabs.ts";
import type { Leaving } from "./useDocument.ts";

type Toasts = ReturnType<typeof useToasts>;

// an example's window (paperboat#75): read before anything rewrites the URL
export const opened = exampleFromUrl(location.search);
/** Before the page reloads in another workspace: it is no longer the example's window. */
export const leaveExample = () => history.replaceState(history.state, "", location.pathname); // history.state: the kit's Back
/** The script's path in the workspace, when a whole path lies inside it. */
export const inside = (root: string, abs: string) => (abs.startsWith(`${root}/`) ? abs.slice(root.length + 1) : null);

/** What switching needs of the window. */
export type WorkspaceOf = {
  ws: Workspace | null;
  home: string | undefined;
  /** The example this window shows, if it is one. */
  example: { id: string; name: string; to?: string } | null;
  examples: Example[];
  setExamples: (e: Example[]) => void;
  hubs: HubInfo[];
  readHubs: () => unknown;
  recent: RecentEntry[];
  setRecent: (r: RecentEntry[]) => void;
  setDialog: (d: "open" | "save" | "ask" | "folder" | "file" | "copy" | null) => void;
  show: Toasts["show"];
  fail: Toasts["fail"];
  /** Unsaved asks first, when the script shown has typing not saved yet. */
  guard: (what: string | undefined, then: () => void) => void;
  /** This page moves the server to another folder: it reloads itself, not on the server's event. */
  switching: RefObject<boolean>;
  systemDialogs: ReturnType<typeof shell>;
  open: (path: string, how?: How) => void;
  /** A folder or hub on its way: Start, the well and Connect to a hub say so. */
  opener: ReturnType<typeof useOpening>;
  /** Something is still running here (said before closing to update, and before the folder is left). */
  working?: () => boolean;
  /** Asks about the run that leaving the folder would end. */
  askLeaving: (l: Leaving) => void;
  /** The page is about to be loaded again: nothing of it is saved any more, and leaving it asks nothing. */
  letGo: () => void;
};

export function useWorkspace(o: WorkspaceOf) {
  const {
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
    working,
    askLeaving,
    letGo,
  } = o;
  // `what`: the folder, file or hub on its way: Start, the well and Connect to a hub say so until the page reloads in it
  const switchTo = (
    what: Omit<Opening, "error" | "detail"> | null,
    go: () => Promise<Workspace | null | { workspace: Workspace; path: string }>,
    ask = true,
  ) => {
    // `answered`: what would be lost has had its question, so the reload below asks nothing of its own. The server has
    // let the folder go by then: a person who kept the page would be left on one that is closed (julix#586)
    const work = async (answered: boolean) => {
      switching.current = true;
      // nothing is typed into what is being left, on a switch that takes a while
      const page = document.getElementById("root");
      if (page) page.inert = true;
      const r = await go().catch((e) => {
        if (page) page.inert = false;
        throw e;
      });
      const w = r && "path" in r ? r.workspace : (r as Workspace | null);
      writeStored("julix.root", w?.root ?? null);
      writeStored("julix.tabs", r && "path" in r ? [r.path] : []);
      writeStored("julix.current", null);
      writeStored("julix.preview", null);
      writeStored("julix.pinned", []);
      leaveExample();
      if (answered) letGo();
      location.reload();
    };
    const run = (answered: boolean) =>
      (what ? opener.open(what, () => work(answered)) : work(answered)).catch((e) => {
        switching.current = false;
        fail(e);
      });
    // a run ends with the folder: asked first, and nothing is touched before the answer
    if (working?.()) askLeaving({ stops: true, files: ask, run: () => void run(true) });
    else if (ask) guard(ws?.kind === "hub" ? "the hub" : "the folder", () => void run(false));
    else void run(true); // nothing to ask: what is typed goes to the new file (Save as)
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
    if (systemDialogs) systemDialogs.pickFile(TYPES, "Open a script").then((p) => p && openAbs(p), fail);
    else setDialog("file");
  };
  // the Launcher's Hubs window (another hub, a new one), where one can draw it: a Paperboat window's
  const connect = hubsWindow(ws?.root);
  // Open file…: in a hub, our picker over it; outside, with Malachite and a Hubs window, ask (a local file, or a hub);
  // else the local file
  const openFile = () => {
    if (ws?.kind === "hub") setDialog("open");
    else if (hubs.length && connect) {
      readHubs();
      setDialog("ask");
    } else pickLocal();
  };
  const openFolder = () => {
    if (systemDialogs)
      systemDialogs
        .pickFolder("Open folder")
        .then(
          (p) => p && switchTo({ name: baseName(p), path: p }, () => api.workIn({ kind: "folder", path: p })),
          fail,
        );
    else setDialog("folder");
  };
  // Open example: where it is, in a new window (paperboat example open). One of a package you don't have, from the
  // indexes or a link, is offered first, and installed and opened from there (the kit's useExampleOffer).
  const { offer, offerExample, openExample } = useExampleOffer({
    examples,
    open: (id) => api.openExample(id, opened ? (opened.to ?? null) : undefined),
    plan: api.examplePlan,
    install: async (o) => setExamples(await api.installExamplePackage(o.pkg)),
    show,
    said: {
      installing: (o) => toast("julix.msg.example-package-installing", { package: o.pkg, example: o.name }),
      installed: (o) =>
        toast("julix.msg.example-package-installed", {
          package: `${o.pkg}${o.version ? ` ${o.version}` : ""}`,
          example: o.name,
        }),
      notInstalled: (o, e) =>
        failed("julix.msg.example-package-failed", e instanceof Error ? e.message : e, { package: o.pkg }),
    },
    failed: fail,
    // one that needs a newer Julix, or Paperboat first: the kit's dialog, whose key updates and reopens where Paperboat can
    app: {
      guest: guestMode,
      open: (needs) => void (needs.paperboat ? api.showUpdate() : api.showApps()).catch(fail),
      ...(guestMode
        ? {}
        : {
            reopen: {
              app: APP,
              plan: (needs) => api.planAppReopen(needs.action, needs.app),
              run: (needs, example) => api.runAppReopen(needs.action, needs.app, example),
              ...(working && { working }),
            },
          }),
    },
  });
  // the example banner's Copy: into the folder it was opened from, else one picked as Open folder… picks;
  // the CLI opens the copy in a new window, and the kit says how it went
  const copyInto = (to: string | undefined) => {
    if (!example) return;
    copyExampleTo({
      name: example.name,
      from: to,
      copy: (to) => api.copyExample(example.id, to).then((r) => tilde(r.path, home)),
      ask: () => setDialog("copy"),
      show,
    });
  };
  const copyTo = (to: string) => copyInto(to);
  const copyExample = () => copyInto(example?.to);
  const toHub = (id: string) =>
    switchTo({ name: hubs.find((h) => h.id === id)?.name ?? "the hub", hub: id }, () =>
      api.workIn({ kind: "hub", id }),
    );
  const closeWorkspace = () => switchTo(null, () => api.workIn({ kind: null }));
  const openRecent = (e: RecentEntry) => {
    if (e.kind === "file") openAbs(e.path);
    else if (e.kind === "hub" && e.hub && hubs.some((h) => h.id === e.hub))
      toHub(e.hub); // by its id: a moved hub is found
    else switchTo({ name: baseName(e.path), path: e.path }, () => api.workIn({ kind: "folder", path: e.path })); // the server knows a hub's folder
  };
  const openRecentRef = useRef(openRecent);
  openRecentRef.current = openRecent;
  // biome-ignore lint/correctness/useExhaustiveDependencies: what it reads besides its list (setters, dispatch, refs) is stable or read when it runs; the list is what rebuilds it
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
  return {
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
  };
}

/** The hubs Malachite knows and the recent list, each with its reader. */
export function useHubsAndRecent() {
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
  return { hubs, readHubs, recent, setRecent, readRecent };
}
