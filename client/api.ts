// The app server's API (server/main.ts), typed for the page.
import type { MakeDry } from "@paperboatlab/ui/packages";
import type { Example, RuntimeSession } from "@paperboatlab/ui";
import { editorFromToml, type Session } from "@paperboatlab/ui/editor";
import type { FileOpReason, FileOps, Stamp, TrashItem } from "@paperboatlab/ui/files";
import { docsUrl } from "./help.ts";
import { pbrClient } from "@paperboatlab/ui/pbr";
import { heard, isAway, OTHER_PLACE, placeHeaders, placeQuery, shows } from "./place.ts";
import type { BoardList } from "@paperboatlab/ui/board/file";
import type { BoardResults } from "../shared/boardFile.ts";
import type { Board, BoardCard, BoardFile, Pinned, PinnedFigure } from "../shared/boards.ts";
import type { Num } from "../shared/numbers.ts";
import type {
  Breakpoint,
  Entry,
  Figure,
  HubInfo,
  Install,
  Kind,
  Made,
  MakeFile,
  Paused,
  Run,
  SeriesEdit,
  ServerEvent,
  SessionState,
  Waits,
  Values,
  Variable,
  Workspace,
} from "../shared/types.ts";
import {
  eventStream,
  browserSettingsIO,
  httpSettingsIO,
  type SettingsIO,
  type AppEntry,
  type RecentStore,
  type AppSession,
} from "@paperboatlab/ui/workspace";
export type {
  Breakpoint,
  Entry,
  Figure,
  HubInfo,
  Kind,
  Made,
  MakeFile,
  Output,
  Paused,
  Run,
  Values,
  Variable,
  Workspace,
} from "../shared/types.ts";
export type DebugCommand = "continue" | "over" | "into" | "out" | "pause" | "stop";
export type Peek = {
  sessions: (RuntimeSession & { running: { source: string; kind: Kind; line: number; since?: string } | null })[];
  julia: { name: string; version: string } | null;
  /** Why Julia can't run now (paperboatd's words: Podman's machine isn't running or isn't made yet), when it can't. */
  why?: string;
};

/** Told apart from the server's other windows where it matters (the lookups of missing packages). */
const THIS_WINDOW = Math.random().toString(36).slice(2);
export const guestMode = typeof document !== "undefined" && document.documentElement.hasAttribute("data-shared");
async function send<T>(method: string, url: string, body?: unknown, raw?: Blob | string): Promise<T> {
  const r = await fetch(url, {
    method,
    // the server takes a writing request only as JSON, one without a body too
    headers: { ...placeHeaders(), ...(method === "GET" || raw ? {} : { "content-type": "application/json" }) },
    body: body ? JSON.stringify(body) : raw,
  });
  return answered<T>(r);
}
/** A response's JSON, or its refusal thrown. */
async function answered<T>(r: Response): Promise<T> {
  const j = await r.json().catch(() => ({ error: r.statusText }));
  // a refusal names its catalogue message (shared/messages.ts): its toast offers Learn more on the docs' page
  if (!r.ok) {
    if (j.id === OTHER_PLACE) heard(j.workspace); // another is open than this page's: nothing was done
    throw Object.assign(new Error(j.error ?? r.statusText), {
      status: r.status,
      reason: REASONS[r.status],
      ...(j.id ? { id: j.id, help: docsUrl(j.id) } : {}),
      ...(j.install ? { install: j.install } : {}),
      ...(j.needs_app ? { needs_app: j.needs_app } : {}),
      ...(j.conflict ? { conflict: { board: j.board ?? null, rev: j.rev ?? null } } : {}),
    });
  }
  return j as T;
}
async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  if (guestMode) throw new Error("This operation needs desktop Julix.");
  return send<T>(method, url, body);
}
// The desktop's own routes, which a share serves too (server/sharedRoutes.ts): the hub's Boards for everybody, the
// Julia session for who may run code there.
function own<T>(method: string, url: string, body?: unknown): Promise<T> {
  return guestMode ? send<T>(method, url.slice(1), body) : call<T>(method, url, body);
}
/** The results files (.pbr) of the folder or hub, read through Paperboat's service (docs/pbr/api.md there). */
export const resultsFiles = pbrClient({
  base: `${guestMode ? "" : "/"}__paperboat/pbr`,
  fetch: (url, init) => fetch(url, { ...init, headers: { ...placeHeaders(), ...(init?.headers as object) } }),
});
const q = encodeURIComponent;
// The files of a shared hub: Malachite does the file work there, by its own rules for what a guest may change. It
// takes the same requests as Julix's own server, but for a new file (an upload) and a new folder.
const inHub = "../malachite";
function work<T>(method: string, url: string, body?: unknown): Promise<T> {
  return guestMode ? send<T>(method, inHub + url, body) : call<T>(method, url, body);
}
/** Where a file of a shared hub is read as it is (Download). */
export const rawFile = (p: string) => `${inHub}/api/raw?path=${q(p)}`;
/** Every path the shared hub's tree lists. */
async function listed() {
  const { tree } = await send<{ tree: Entry[] }>("GET", "tree");
  const paths = new Set<string>();
  const walk = (entries: Entry[]) => {
    for (const e of entries) {
      paths.add(e.path);
      walk(e.children ?? []);
    }
  };
  walk(tree);
  return paths;
}
const upload = (p: string, data: Blob | string) =>
  send<{ path: string; expect?: Stamp }>("POST", `${inHub}/api/upload?path=${q(p)}`, undefined, data);
/** A new file of a shared hub, with a number where its name is taken, as Julix numbers one (`Folder.create`). */
export async function addToHub(p: string, data: Blob | string): Promise<{ path: string; expect?: Stamp }> {
  const taken = await listed();
  const dot = p.lastIndexOf("."),
    at = dot > p.lastIndexOf("/") + 1 ? dot : p.length;
  let free = p;
  for (let n = 2; taken.has(free); n++) free = `${p.slice(0, at)}-${n}${p.slice(at)}`;
  // what is made there meanwhile is never written over: the upload numbers its own then
  return upload(free, data);
}
/** A file dropped on Files, into a new one at `p`: `send` posts it (the kit's sendFile, which says how far it is). */
const addFile = async (p: string, send: (url: string, headers: Record<string, string>) => Promise<Response>) => {
  const url = guestMode ? `${inHub}/api/upload?path=${q(p)}&new=1` : `/api/upload?path=${q(p)}`;
  return answered<{ path: string; expect?: Stamp }>(await send(url, placeHeaders()));
};
/** What a drop makes anew is "taken" only where the name is, and then tried under the next one: any other 409 (another
 *  folder open by now) is said. */
function onlyName(e: unknown): never {
  const x = e as { id?: string; reason?: string };
  if (x.reason === "taken" && x.id !== "julix.msg.exists" && x.id !== "malachite.msg.file-exists") x.reason = "refused";
  throw e;
}
/** An installed example's files in `to`, a folder of the shared hub that isn't there yet. The script it opens with. */
export async function exampleToHub(id: string, to: string): Promise<string | undefined> {
  const files = await send<{ path: string; data: string }[]>("GET", `examples?id=${q(id)}`);
  if ((await listed()).has(to)) throw new Error(`${to} is there already`);
  let script: string | undefined;
  for (const f of files) {
    const bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0));
    const { path } = await upload(`${to}/${f.path}`, new Blob([bytes]));
    if (f.path.endsWith(".jl") && (!script || f.path === "main.jl")) script = path;
  }
  return script;
}
/** A refusal's status as undo in Files reads it (paperboat-ui#205): in the way, gone, not in the trash, not allowed. */
const REASONS: Record<number, FileOpReason> = { 409: "taken", 404: "missing", 410: "trash-gone", 403: "refused" };

export const api = {
  paperboat: () => call<{ version: string | null }>("GET", "/api/paperboat"),
  /** `error`: why the folder's session didn't start (Retry is `startSession`). */
  workspace: async () => {
    const answer = await call<{
      workspace: Workspace | null;
      home: string;
      documents?: string;
      version: string;
      docs?: string;
      session: SessionState;
      /** The step the start is on, while the session is starting. */
      detail?: string;
      /** That step is JulixPlot's install, done once. */
      once?: true;
      error?: string;
      /** What Julia's package manager printed, when it stopped the last start. */
      log?: string;
      /** Julia waits for a first run here. */
      waits?: Waits;
      /** A folder that could not be opened where no request could refuse it (the one Julix started on): the message,
       *  with its catalogue id. Said once. */
      refused?: { error: string; id: string };
    }>("GET", "/api/workspace");
    shows(answer.workspace?.root ?? "");
    return answer;
  },
  /** Work in a folder (a whole path) or a hub (its id); null: Close, back to Start. */
  workIn: (to: { kind: "folder"; path: string } | { kind: "hub"; id: string } | { kind: null }) =>
    call<Workspace | null>("POST", "/api/workspace", to),
  /** A file by its whole path: from outside the workspace, the workspace switches to its folder or hub. */
  openPath: (path: string) => call<{ workspace: Workspace; path: string }>("POST", "/api/open", { path }),
  /** Writes a file by its whole path, then opens it as openPath does; `fresh`: never over a file that is there. */
  saveAs: (path: string, text: string, fresh = false) =>
    call<{ workspace: Workspace; path: string }>("POST", "/api/saveas", { path, text, new: fresh }),
  recent: () => call<RecentStore>("GET", "/api/recent"),
  /** A file of the workspace opened: first in recent.json. */
  opened: (path: string) => call("POST", "/api/recent", { path }),
  clearRecent: () => call("POST", "/api/recent/clear", {}),
  /** The apps, their installation status and the file types each opens (apps.toml `opens`). */
  apps: () => call<AppEntry[]>("GET", "/api/apps"),
  /** Another app's page on this workspace, at this file (`paperboat app open <app> <root> --no-open`). */
  openIn: (app: string, path: string) => call<{ url: string }>("POST", "/api/apps/open", { app, path }),
  /** What runs now (`paperboat session list`): Switch app… keeps this workspace's. */
  sessions: () => call<AppSession[]>("GET", "/api/sessions"),
  /** julix.toml, the editor settings file: its path as shown and its text (null while there is none). */
  /** julix.toml, where the editor settings were kept before settings.json: read once, to move them. */
  config: () => call<{ path: string; text: string | null }>("GET", "/api/config"),
  hubs: () => call<HubInfo[]>("GET", "/api/hubs"),
  /** Manage runtimes…: the Paperboat Launcher on Runtimes › julia. */
  manageRuntimes: () => call("POST", "/api/launcher", {}),
  /** Make a package from these… (julix#114, server/make.ts): `paths` as chosen (taken or not), else the folder's files
   *  something takes (Add files…). */
  makeFiles: (paths?: string[]) => call<MakeFile[]>("POST", "/api/make/files", paths ? { paths } : {}),
  /** The dry run (`package make --dry-run`) as the kit's MakePackage takes it, with `installed`: the package of that
   *  name you have already, else null. `to`: the folder it would go in, none the hub's packages/; `there` says whether
   *  the package's folder is in it already. */
  makeDry: (name: string, files: string[], to?: string) =>
    call<MakeDry>("POST", "/api/make/dry", { name, files, folder: to }),
  makePackage: (o: { name: string; files: string[]; licence: string; where: "hub" | "folder"; folder?: string }) =>
    call<Made>("POST", "/api/make", o),
  /** Install it for me now: how many add-ons it installed. */
  installMade: (folder: string) => call<{ installed: number }>("POST", "/api/make/install", { folder }),
  /** Save as .pbpkg… (`package pack`): into that folder. */
  packPackage: (folder: string, to: string) => call<{ file?: string }>("POST", "/api/make/pack", { folder, to }),
  /** Show in Packages: the Launcher on its Packages page. */
  showPackages: () => call("POST", "/api/launcher", { page: "packages" }),
  /** The Launcher on its Apps page, where an app is installed or updated. */
  showApps: () => call("POST", "/api/launcher", { page: "apps" }),
  /** The Launcher at Paperboat's update, where a newer app wants that first. */
  showUpdate: () => call("POST", "/api/launcher", { page: "update" }),
  /** Paperboat's list (`paperboat list`): what the manifests offer, installed or not; null from an older Paperboat. */
  list: () => call<unknown>("GET", "/api/list"),
  /** Another app's page on this workspace, else on its Start page. */
  appPage: (app: string) => call<{ url: string }>("POST", "/api/apps/page", { app }),
  /** Dry run of updating or installing an app while it is open (`paperboat app update|install <app> --reopen --dry-run`). */
  planAppReopen: (action: "install" | "update", app: string) =>
    call<unknown>("POST", "/api/apps/reopen", { action, app, dry: true }),
  /** Update or install an app while it is open and open the example afterwards (`--reopen --example`). */
  runAppReopen: (action: "install" | "update", app: string, example: string) =>
    call<unknown>("POST", "/api/apps/reopen", { action, app, example }),
  /** The examples for Ctrl K (`paperboat example list`); [] without Paperboat. A shared hub's are the host's
   *  installed ones. */
  examples: () => (guestMode ? send<Example[]>("GET", "examples") : call<Example[]>("GET", "/api/examples")),
  /** Open example: the CLI opens it where it is, in a new window with the example banner; its Copy goes to `to`, else this folder. */
  openExample: (id: string, to?: string | null) =>
    call("POST", "/api/examples/open", to === undefined ? { id } : { id, to }),
  /** What installing a package would add (`package install --dry-run`), for the kit's offers (paperboat#296). */
  examplePlan: (pkg: string) => call<unknown>("POST", "/api/examples/plan", { package: pkg }),
  /** Installs a package; the examples as they are then. */
  installExamplePackage: (pkg: string) => call<Example[]>("POST", "/api/examples/install", { package: pkg }),
  /** The example banner's Copy: into `to`, the copy opened in a new window. */
  copyExample: (id: string, to: string) => call<{ path: string }>("POST", "/api/examples/copy", { id, to }),
  tree: () => call<{ files: Entry[] }>("GET", "/api/tree"),
  /** `hash`: what a save names as its base. */
  file: (p: string) => call<{ path: string; text: string; hash: string }>("GET", `/api/file?path=${q(p)}`),
  /** `base`: the hash of the text it was typed over; refused (409) when the file holds something else now. None: written whatever is there. */
  save: (p: string, text: string, base?: string) =>
    call<{ hash: string }>("PUT", `/api/file?path=${q(p)}`, { text, ...(base ? { base } : {}) }),
  // `expect`: the stamp a step left, so undoing it later is checked against the disk (paperboat-ui#205). A new file
  // of a shared hub has none: its Undo trashes it as it then is
  create: (p: string, text = ""): Promise<{ path: string; expect?: Stamp }> =>
    guestMode ? addToHub(p, text) : call("POST", "/api/new", { path: p, text }),
  mkdir: (p: string) =>
    work<{ path: string; expect: Stamp }>("POST", guestMode ? "/api/folder" : "/api/mkdir", { path: p }),
  addFile: (p: string, send: Parameters<typeof addFile>[1]) => addFile(p, send).catch(onlyName),
  addFolder: (p: string) =>
    work<{ path: string; expect?: Stamp }>("POST", guestMode ? "/api/folder" : "/api/mkdir", {
      path: p,
      new: true,
    }).catch(onlyName),
  move: (from: string, to: string, expect?: Stamp) =>
    work<{ expect: Stamp; changed: boolean }>("POST", "/api/move", { from, to, expect }),
  copy: (from: string, to: string): Promise<{ path: string; expect?: Stamp }> =>
    guestMode
      ? fetch(rawFile(from)).then(async (r) => {
          if (!r.ok) throw new Error(r.statusText);
          return addToHub(to, await r.blob());
        })
      : call("POST", "/api/copy", { from, to }),
  trash: (p: string, expect?: Stamp) =>
    work<{ id: string; path: string; changed: boolean }>("POST", "/api/trash", { path: p, expect }),
  /** The trash, newest first; `keep`: how long it keeps things in ms (null: until emptied). */
  trashed: () =>
    guestMode
      ? send<{ list: TrashItem[]; keep: number | null }>("GET", "trash")
      : call<{ list: TrashItem[]; keep: number | null }>("GET", "/api/trash"),
  /** Back where it was, or to `to`; beside a newcomer as "name (restored)". */
  restore: (id: string, to?: string) => work<{ path: string; expect: Stamp }>("POST", "/api/trash/restore", { id, to }),
  purge: (id: string) => work("POST", "/api/trash/delete", { id }),
  emptyTrash: () => work("POST", "/api/trash/empty", {}),
  reveal: (p: string) => call("POST", "/api/reveal", { path: p }),
  run: (
    kind: Kind,
    args: { path?: string; code?: string; line?: number; debug?: boolean; breakpoints?: Breakpoint[] },
  ) => own<Run>("POST", "/api/run", { kind, ...args }),
  /** A mesh file's figure, or the run that draws it (its end shows it). */
  mesh: (path: string) => own<{ figure?: { run: string; n: number }; run?: Run }>("POST", "/api/mesh", { path }),
  paused: () => own<{ paused: Paused | null }>("GET", "/api/debug"),
  debug: (command: DebugCommand) => own<{ running: boolean }>("POST", "/api/debug", { command }),
  setBreakpoints: (file: string, breakpoints: Breakpoint[]) =>
    own("POST", "/api/debug", { command: "breakpoints", file, breakpoints }),
  frameLocals: (frame: number) => own<{ locals: Variable[] }>("POST", "/api/debug", { command: "locals", frame }),
  evalIn: (frame: number, code: string) =>
    own<{ type: string; summary: string }>("POST", "/api/debug", { command: "eval", frame, code }),
  interrupt: () => own("POST", "/api/interrupt", {}),
  restart: () => own("POST", "/api/restart", {}),
  /** Starts the folder's session (Retry, after one that didn't start); the server starts it as the folder opens. */
  startSession: () => own("POST", "/api/session/start", {}),
  variables: () => own<Variable[]>("GET", "/api/variables"),
  /** A results file of the folder as a variable of the session, as a run of the Console. */
  loadResults: (path: string) => own<Run>("POST", "/api/results/load", { path }),
  runs: () => own<Run[]>("GET", "/api/runs"),
  /** Of the packages a script names, those to offer and their installs on their way (server/needs.ts). One lookup
   *  runs at a time for each script of this window. */
  needs: (names: string[], script: string) =>
    own<{ missing: string[]; unknown?: true; installs: Record<string, Install> }>("POST", "/api/needs", {
      names,
      script,
      window: THIS_WINDOW,
    }),
  /** Installs them on this computer, one after the other; how far each is comes as `install` events. */
  installNeeds: (names: string[]) => own("POST", "/api/needs/install", { names }),
  values: (name: string, full = false, recorded?: string) =>
    own<Values | null>(
      "GET",
      `/api/values?name=${q(name)}${full ? "&full" : ""}${recorded === undefined ? "" : `&recorded=${q(recorded)}`}`,
    ),
  editSeries: (name: string, patch: SeriesEdit) => own("PUT", "/api/series", { name, patch }),
  setValues: (name: string, value: Num | Num[] | Num[][]) => own("PUT", "/api/values", { name, value }),
  helpItems: (query: string) =>
    own<{ id: string; title: string; kind: string; summary: string }[]>("GET", `/api/help?q=${q(query)}`),
  helpPage: (id: string) => own<{ html: string }>("GET", `/api/help/page?id=${q(id)}`),
  /** Screenshot and annotate's Save: base64 files into the folder's screenshots/. */
  saveShots: (files: { path: string; data: string }[]) =>
    call<{ paths: string[] }>("POST", "/api/screenshots", { files }),
  figures: () => own<Figure[]>("GET", "/api/figures"),
  saveThumb: (run: string, n: number, png: string) => own("POST", "/api/figure/thumb", { run, n, png }),
  /** What a figure saves as (SVG, PNG), and why not SVG when it can't. */
  figureFormats: (run: string, n: number) =>
    own<{ formats: ("svg" | "png")[]; why?: string }>("GET", `/api/figure/formats?run=${q(run)}&n=${n}`),
  /** A figure's bytes as `format`, base64, for a shared hub's download (`png` as `saveFigure`'s). */
  figureData: (run: string, n: number, format: "svg" | "png", png?: string) =>
    own<{ data: string }>("POST", "/api/figure/download", { run, n, format, ...(png ? { png } : {}) }),
  /** Writes a figure to a whole path (`png`: the page's drawing, for a JulixPlot figure the session no longer keeps). */
  saveFigure: (run: string, n: number, path: string, png?: string) =>
    call<{ path: string }>("POST", "/api/figure/save", { run, n, path, ...(png ? { png } : {}) }),
  /** Figure `n` of a run, or all of the run's (no `n`), taken away: the token that brings them back (none: there were none). */
  removeFigures: (run: string, n?: number) =>
    own<{ token?: string }>("POST", "/api/figures/remove", { run, ...(n === undefined ? {} : { n }) }),
  /** What `removeFigures` took, back where it was. */
  restoreFigures: (token: string) => own<{ restored: boolean }>("POST", "/api/figures/restore", { token }),
  /** The folder's Boards (`.julix/boards/`, in a hub `.paperboat/julix/boards/`), and the files there that aren't Boards. */
  boards: () => own<BoardList<BoardCard>>("GET", "/api/boards"),
  /** A Board kept in its file (a new file when there is none); the server writes a burst of these once. `rev`: the
   *  revision the change was made on (null: a new Board); refused with `conflict` (the Board now) when it moved on, or
   *  was removed. `fresh`: a Board made here as a new one, kept even where one was removed. */
  putBoard: (file: string, board: Board, rev?: string | null, fresh = false) =>
    own<BoardFile>("PUT", `/api/boards/${q(file)}`, {
      board,
      ...(rev !== undefined ? { rev } : {}),
      ...(fresh ? { fresh } : {}),
    }),
  /** A Board renamed, its file with it: the file it is in now. */
  renameBoard: (file: string, name: string) => own<BoardFile>("POST", `/api/boards/${q(file)}/rename`, { name }),
  removeBoard: (file: string) => own("DELETE", `/api/boards/${q(file)}`),
  /** A pinned card's data, kept beside its Board's file (404 when it has none). */
  pin: (file: string, id: string) => own<Pinned>("GET", `/api/boards/${q(file)}/pins/${q(id)}`),
  /** A card's pinned data kept as it is given. */
  keepPin: (file: string, id: string, pin: Pinned) =>
    own<Pinned>("PUT", `/api/boards/${q(file)}/pins/${q(id)}`, { pin }),
  /** A figure or plot card pinned: figure n of that run copied beside the Board. */
  pinFigure: (file: string, id: string, run: string, n: number) =>
    own<PinnedFigure>("POST", `/api/boards/${q(file)}/pins/${q(id)}/figure`, { run, n }),
  forgetPin: (file: string, id: string) => own("DELETE", `/api/boards/${q(file)}/pins/${q(id)}`),
  /** Save board as…: the Board written as a results file, to a whole path; in a shared hub to a path in the hub. */
  saveBoard: (path: string, results: BoardResults, replace = false) =>
    own<{ path: string }>("POST", "/api/boards/save", { path, results, replace }),
  runtimes: () => call<Peek>("GET", "/api/runtimes"),
  /** Makes Podman's virtual machine (a Mac's; paperboatd's machine.init), on the user's key in the engine's toast. */
  makeMachine: () => call("POST", "/api/machine"),
  figure: (f: { run: string; n: number }) =>
    `${guestMode ? "" : "/"}api/figure?run=${q(f.run)}&n=${f.n}${placeQuery()}`,
  thumb: (f: { run: string; n: number }) =>
    `${guestMode ? "" : "/"}api/figure?run=${q(f.run)}&n=${f.n}&thumb${placeQuery()}`,
};

/** Undo in Files' three operations, each checked on disk by the server. */
export const fileOps: FileOps = { move: api.move, trash: api.trash, restore: api.restore };

/** Server-Sent Events: files, runs, variables, the session; one stream for the page (the kit's eventStream). */
/** The server's events (shared/types.ts `ServerEvent`), as they come: what it returns stops listening. */
const guestHears = new Set<(e: ServerEvent) => void>();
export const events: ReturnType<typeof eventStream> = guestMode
  ? (on) => {
      guestHears.add(on);
      return () => void guestHears.delete(on);
    }
  : eventStream("/events");
// which folder or hub is open, heard before anything else of an event
if (!guestMode) events((e: ServerEvent) => void (e.type === "folder" && heard(e.workspace)));
// Which share the open hub has (useHostLive.ts) is told as the page connects, and the stream is open before the page
// draws: whoever listens later hears it then
let share: ServerEvent | undefined;
if (!guestMode)
  events((e: ServerEvent) => {
    if (e.type === "share") share = e;
  });
/** What is said to every window, whatever folder or hub it is on. */
const EVERY = new Set<ServerEvent["type"]>(["folder", "settings", "runtime", "packages"]);
export const listen: (on: (e: ServerEvent) => void) => () => void = (on) => {
  // the rest is about the folder or hub that is open: a page on another takes none of it
  const hears = (e: ServerEvent) => void ((EVERY.has(e.type) || !isAway()) && on(e));
  const stop = events(hears);
  if (share) hears(share);
  return stop;
};
/** A shared hub's page hears the hub's events from here on, and, where it may run code, the Julia session's, as a
 *  desktop window does: what it returns stops it. `silent`: nothing came for three of the share's beats
 *  (server/shared.ts), so the stream is lost though the browser still holds it open: listen anew. */
export function hearSession(actor: string | undefined, silent: () => void) {
  // the share's first word says its beat; till then, the one it has unless told otherwise
  let beat = 5000;
  let quiet = setTimeout(silent, 3 * beat);
  const stop = eventStream(`api/events?actor=${q(actor ?? "")}`)((e) => {
    if (e.type === "access") beat = e.beat ?? beat;
    clearTimeout(quiet);
    quiet = setTimeout(silent, 3 * beat);
    for (const on of guestHears) on(e);
  });
  return () => {
    clearTimeout(quiet);
    stop();
  };
}
/** A name for what this browser keeps, its own for each shared hub (they are all one origin to the browser). */
export const kept = (key: string) => (guestMode ? `${key}:${location.pathname}` : key);

// The engine's events heard before the engine's toasts listen. The settings open the stream before the app draws
// (main.tsx), and a page that connects while Podman's machine starts is told so at once (julix#308): without this,
// "Starting Podman" came before useEngineNotices was there, and that page never said it.
let early: ServerEvent[] | undefined = [];
const stopEarly = events((e) => {
  if (e.type === "runtime") early?.push(e);
});
/** The server's events for the engine's toasts (useEngineNotices): what the page heard before, then each as it comes. */
export const listenEngine: typeof listen = (on) => {
  const stop = events(on); // first: the stream stays open as the early listener goes
  if (early) {
    const heard = early;
    early = undefined;
    stopEarly();
    for (const e of heard) on(e);
  }
  return stop;
};

/** settings.json (every app's settings, the kit's schema), live: the server pushes it as it changes anywhere. */
export const settingsIO: SettingsIO = guestMode
  ? browserSettingsIO() // a guest's own, kept in their browser: the file is the host's
  : httpSettingsIO({
      listen: events,
      // julix.toml's [editor] and [themes.*], what the user set there: moved into settings.json once
      legacy: () => api.config().then((c) => editorFromToml(c.text)),
      legacyName: "julix.toml", // moved once, then never read again
    });

/** The Julia session as the kit's editor and languages speak to it (paperboat-runtime/0 `lint`, `complete`),
 *  through the server. Pass it only while a session runs: without one the server has no answer. A completion
 *  comes with the statement at the cursor, not the whole script: the kit's editor cuts it (completionText). */

export const session: Session = {
  request: async (op, args) => {
    const r = await own<{ result: unknown }>("POST", "/api/session", { op, args });
    if (r.result === null) throw new Error("no Julia session yet");
    return r.result;
  },
};
