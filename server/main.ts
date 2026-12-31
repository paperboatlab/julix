// The Julix app server: `julix [<folder>] [--port N]`. Serves the page (dist/), a JSON API over the
// workspace and its Julia session, and Server-Sent Events for what changes (files, runs, variables, the
// session). It listens on 127.0.0.1 only and answers only the programs of the user it runs as, and of these only
// requests addressed to it (Host) from its own page (Origin), so a web page elsewhere can't drive it.
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type Boards, boardsOf } from "./boards.ts";
import { Control } from "./control.ts";
import { EngineState } from "./engineState.ts";
import { Examples, scratchFor } from "./examples.ts";
import { Folder, FolderError, watchFiles } from "./folder.ts";
import { HostShare } from "./hostShare.ts";
import { say } from "../shared/messages.ts";
import { Installs } from "./needs.ts";
import {
  closeUpgraded,
  eventUpgrade,
  ownUserOnly,
  PAGE_ROUTE,
  PBR_ROUTE,
  pbrRelay,
  serverHello,
  servePage,
  socketOnly,
} from "@paperboatlab/ui/app-server";
import { holdWindows } from "@paperboatlab/ui/window-server";
import { examples, halfHub, hubAbove, hubAt, HubLost, HubUnreadable, hubs, trusted } from "./hubs.ts";
import { bringIntoHub } from "./intoHub.ts";
import { remember, settings, watchSettings } from "./store.ts";
import { JuliaSession } from "./session.ts";
import type { ServerEvent, Workspace } from "../shared/types.ts";
import { WORKSPACE_HEADER, workspaceTag } from "../shared/workspaceTag.ts";
import { Share } from "./share.ts";
import { failed, file, json, refusal, respond, send } from "./responses.ts";
import { absolute, real, within } from "./paths.ts";
import { type Ctx, type FolderCtx, type Handler, Router, type Routes } from "./routes/context.ts";
import { boardRoutes, boardSaveRoutes } from "./routes/boardRoutes.ts";
import { figureRoutes, figureSaveRoutes } from "./routes/figureRoutes.ts";
import { fileRoutes } from "./routes/fileRoutes.ts";
import { exampleRoutes } from "./routes/exampleRoutes.ts";
import { hubRoutes } from "./routes/hubRoutes.ts";
import { makeRoutes, packRoutes } from "./routes/makeRoutes.ts";
import { installRoutes, needsRoutes } from "./routes/needsRoutes.ts";
import { runRoutes } from "./routes/runRoutes.ts";
import { workspaceRoutes } from "./routes/workspaceRoutes.ts";

export const DEFAULT_PORT = 30473; // Julix's home port (paperboat/apps.toml); other folders get --port from the CLI (30500–30599)
export { DOCS_VERSION, VERSION } from "./version.ts";
const WITHOUT_FOLDER = new Map(
  Object.entries<Handler<Ctx>>({ ...workspaceRoutes, ...hubRoutes, ...exampleRoutes, ...packRoutes }),
);
const inFolder: Routes<FolderCtx> = {
  ...fileRoutes,
  ...runRoutes,
  ...needsRoutes,
  ...installRoutes,
  ...figureRoutes,
  ...figureSaveRoutes,
  ...boardRoutes,
  ...boardSaveRoutes,
  ...makeRoutes,
};
const IN_FOLDER = new Router(inFolder);
/** Every route of the API, `"METHOD /path"`: a shared hub's table lists each (server/sharedRoutes.ts). */
export const ROUTES = [...WITHOUT_FOLDER.keys(), ...Object.keys(inFolder)];
/** What any page may ask, whatever folder or hub it is on: nothing here reads or writes the open one. Every other
 *  request that names one (its page's, x-julix-workspace) is refused while another is open. */
const ANY_WORKSPACE = new Set([
  // the workspace itself, and the steps that open another
  "GET /api/workspace",
  "POST /api/workspace",
  "POST /api/open",
  // the user's own, the same whatever is open
  "GET /api/recent",
  "POST /api/recent/clear",
  "GET /api/settings",
  "PUT /api/settings",
  "GET /api/config",
  "GET /api/hubs",
  "GET /api/examples",
  "POST /api/examples/plan",
  "POST /api/examples/install",
  // this computer's: the other apps, what runs, the engine, the Launcher
  "GET /api/apps",
  "POST /api/apps/reopen",
  "GET /api/list",
  "GET /api/sessions",
  "GET /api/runtimes",
  "GET /api/paperboat",
  "POST /api/machine",
  "POST /api/launcher",
]);

/** The bodies that may be larger than any other's, in characters: a Board's results, every sample of its cards. */
const BODIES = new Map([["/api/boards/save", 256 << 20]]);
/** The bodies their route reads as they come: a file dropped on Files. */
const STREAMED = new Set(["/api/upload"]);

/** How a server runs. Each option left out takes its default: Julix's home port, paperboatd's own control socket, no
 *  share, the examples the CLI knows, not eager. */
export type ServeOptions = {
  /** The port it listens on (0: any free one); DEFAULT_PORT unless given. */
  port?: number;
  /** paperboatd's control socket, where the Julia sessions run. */
  control?: Control;
  /** The session's variables go live to every running Simplicial station (the julix command shares; a test doesn't,
   *  so it never reaches a station the machine is running). */
  share?: Share | null;
  /** Where the examples are; the folder is one when $PAPERBOAT_EXAMPLE says so (`paperboat example open` started
   *  this server on it, paperboat#85). */
  known?: Examples;
  /** The folder's Julia session starts, warmed up, as soon as the folder opens (#43; the julix command's; a test's
   *  starts with its first run). An example's starts as a run would (server/session.ts: nothing is written into it). */
  eager?: boolean;
  /** This server's session in paperboatd's list and its windows' count (the kit's holdWindows; the julix command's):
   *  Paperboat ends the server once its last window has closed. */
  windows?: Pick<ReturnType<typeof holdWindows>, "request" | "upgrade" | "close">;
};

/** Julix's server on `dir` (null: the Start page, no folder). */
export function serve(
  dir: string | null,
  {
    port = DEFAULT_PORT,
    control = new Control(),
    share = null,
    known = new Examples(examples, { id: process.env.PAPERBOAT_EXAMPLE, folder: dir }),
    eager = false,
    windows,
  }: ServeOptions = {},
) {
  let ws: Workspace | null = null;
  let folder: Folder | null = null;
  // the folders this server's make wrote, by their real path: Install it for me now and Save as .pbpkg… take only these,
  // so the page installs or packs nothing but what it just made (as Simplicial's, Articula's and Malachite's servers)
  const madeHere = new Set<string>();
  const madeFolder = (p: string) => {
    if (!path.isAbsolute(p) || !madeHere.has(real(p)))
      throw new FolderError(say("julix.msg.not-made-here", { path: p }));
    return real(p);
  };
  let session: JuliaSession | null = null;
  const clients = new Set<http.ServerResponse>();
  // who this server is, first on each /events connection (the kit's ServerHello; ServerGone in the page, QA N1)
  const hello = serverHello();
  // what paperboatd said of the engine that still holds, for a page that connects later (engineState.ts)
  const engine = new EngineState();
  let closes = control.closes;
  const engineNow = () => {
    if (closes !== control.closes) {
      closes = control.closes;
      engine.clear();
    }
    return engine;
  };
  const sse = (e: ServerEvent, id?: number) => `${id ? `id: ${id}\n` : ""}data: ${JSON.stringify(e)}\n\n`;
  const emit = (e: ServerEvent) => {
    const s = sse(e, e.type === "runtime" ? engineNow().note(e.event) : undefined);
    for (const c of clients) c.write(s);
    // the variables changed (a run ended, a session started or ended): the stations take them as they are now
    if (e.type === "variables") share?.changed(() => (session ? session.shared() : Promise.resolve([])));
  };

  control.onEvent = (event) => emit({ type: "runtime", event }); // until a folder's session takes them
  // the open hub while `paperboat share` shares it: its files' live copy is the share's, and so is the page's typing
  const hostShare = new HostShare(
    () => (folder?.hub ? folder.root : undefined),
    () => clients.size > 0,
    (share) => emit({ type: "share", share }),
  );
  // one for the server: what is installed is for every folder, and goes on when another is opened
  const installs = new Installs(control, emit);

  // the tree follows the files: whoever changed them (this server, another editor, git)
  let watcher: { close(): void } | null = null;
  // the folder's Boards (`.julix/boards`, a hub's `.paperboat/julix/boards`, an example's in its scratch folder), and their files' changes
  let boards: Boards | null = null;
  let boardsWatcher: { close(): void } | null = null;

  /** The hub a folder is: by its own `.paperboat/hub.toml` (hubAt) and by nothing else, so that a folder that only has
   *  `.malachite/` is a plain folder. An example's is no hub of the user's. A hub whose file can't be read now is
   *  thrown (HubUnreadable), never taken for a plain folder. `name`: what the person calls the hub, when a list says. */
  const hubIn = (r: string, name?: string) => (known.locked(r) ? undefined : hubAt(r, name));
  /** Whether a folder is a hub now; undefined while its hub.toml can't be read. */
  const isHub = (r: string) => {
    try {
      return !!hubIn(r);
    } catch (e) {
      if (e instanceof HubUnreadable) return undefined;
      throw e;
    }
  };
  /** The folder Julix was started on couldn't be opened as the hub it is and nothing has been opened since: a page that
   *  loads tries it. */
  let unread = false;
  // the workspace, switched at runtime: a new folder is a new Folder, a new Julia session (the old one is
  // released) and a new watcher; null is no workspace (Start). What opens goes first in recent.json.
  // A hub is a folder that has its own `.paperboat/hub.toml`, whatever a hub list says: `listed` (what the list or
  // `hub new` gave) only names it, and a folder without that file is opened as a plain folder, with nothing made in
  // it beyond what a plain folder gets. The same folder made a hub, or no hub any more, since it was opened is a new
  // Folder too: Julix keeps its files somewhere else.
  // A hub whose file can't be read now is never a plain folder: another folder is not opened (the person is told which
  // hub and why), and the folder that is open stays as it is.
  const workIn = (root: string | null, listed?: { id: string; name: string }): Workspace | null => {
    const r = root && fs.realpathSync(root);
    let own: ReturnType<typeof hubIn>;
    try {
      own = r ? hubIn(r, listed?.name) : undefined;
    } catch (e) {
      if (e instanceof HubUnreadable && r && r === folder?.root) return ws;
      throw e;
    }
    const hub = own && (listed ?? own);
    if (unread) {
      unread = false;
      notice = null;
    }
    if (r !== (folder?.root ?? null) || !!hub !== !!folder?.hub) {
      session?.restart(false);
      watcher?.close();
      boardsWatcher?.close();
      boards?.close(); // what it was gathering is written
      folder = r ? new Folder(r, { locked: (p) => known.locked(p), scratch: scratchFor, hub: !!hub }) : null;
      if (folder) bringIntoHub(folder); // the Boards and the rest it kept in `.julix/` before it was a hub
      try {
        folder?.clearTrash();
      } catch (e) {
        console.error(`julix: trash: ${(e as Error).message}`);
      } // what it no longer keeps
      session = folder && new JuliaSession(folder, control, emit, { eager });
      watcher = folder && watchFiles(folder.root, (changed) => emit({ type: "files", changed }));
      boards = folder && boardsOf(folder);
      boardsWatcher = boards && folder ? watchBoards(boards, folder) : null;
      if (eager) session?.start(); // Julia starts now, in the background (#43)
      void hostShare.look();
    }
    const example = folder?.readOnly ? known.at(folder.root) : undefined;
    ws = folder && {
      kind: hub ? "hub" : "folder",
      root: folder.root,
      name: example?.name ?? hub?.name ?? folder.name,
      ...(hub ? { hub: hub.id } : {}),
      ...(folder.readOnly ? { readOnly: true as const } : {}),
      ...(example ? { example } : {}),
    };
    if (ws && !ws.readOnly) remember({ kind: ws.kind, path: ws.root, hub: ws.hub }); // an example in place is in no recent list
    emit({ type: "folder", workspace: folder?.root ?? "" });
    return ws;
  };
  /** A Board's file changed on disk: every page reads the list again. */
  const watchBoards = (b: Boards, f: Folder) => {
    // the folder always there: the folder itself, or an example's scratch folder (made, so it can be watched)
    const mine = within(f.root, f.data);
    if (!mine) fs.mkdirSync(f.data, { recursive: true });
    const floor = mine ? f.root : f.data;
    b.onWrite = (file, name, error) => emit({ type: "board-write", file, name, error });
    return b.watch(floor, (changed) => emit({ type: "boards", changed }));
  };
  /** The hubs Malachite knows, less the examples' (an example hub opened in place is no hub of the user's). */
  const userHubs = async (limit?: number) => {
    await known.ready;
    return (await hubs(limit)).filter((h) => !known.locked(h.path));
  };
  /** Why `dir` is not opened as the plain folder it would be: the hub list has it, as a hub whose hub.toml has not come
   *  or names no id (halfHub). Asked only about a folder that is no hub by its own file, and not for long: a list that
   *  is slow or fails holds nothing up, and the folder opens. */
  const refused = async (dir: string) => {
    if (known.locked(dir) || isHub(dir) !== false) return undefined; // one that can't be read is said by who opens it
    const h = (await userHubs(2_000)).find((h) => real(h.path) === dir);
    return h && halfHub(dir, h);
  };
  /** A folder: a hub when it has its own `.paperboat/hub.toml` (hubAt), else a plain folder; one the hub list has and
   *  which is no hub by that file is not opened (refused), and the one that is open stays as it is. */
  const openFolder = async (p: string) => {
    const abs = real(absolute(p));
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory())
      throw new FolderError(say("julix.msg.no-folder", { path: p }), 404);
    await known.ready; // whether it is an example's (read-only) is known before it opens
    const why = await refused(abs);
    if (!why) return workIn(abs);
    if (abs === folder?.root) return ws;
    throw why;
  };
  /** A file from anywhere: inside the workspace it just opens; from outside, the workspace switches to its
   *  hub (the nearest folder holding it that is a hub by its own hub.toml) or its folder. Returns its path in the
   *  workspace. */
  const openFile = async (p: string) => {
    const abs = real(absolute(p));
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile())
      throw new FolderError(say("julix.msg.no-file", { path: p }), 404);
    if (!folder || !within(folder.root, abs)) {
      await known.ready;
      const why = await refused(path.dirname(abs)); // the file's own folder, as when the folder is opened
      if (why) throw why;
      const h = hubAbove(abs, (d) => known.locked(d));
      workIn(h ? h.path : path.dirname(abs), h);
    }
    if (!known.locked(abs)) remember({ kind: "file", path: abs, hub: ws?.hub });
    return {
      workspace: ws,
      path: path
        .relative(folder?.root ?? path.dirname(abs), abs)
        .split(path.sep)
        .join("/"),
    };
  };
  /** What the person is told the next time a page asks the workspace: a folder that could not be opened where no
   *  request was there to refuse it (the one Julix started on, the one a hand-over goes back to). Once. */
  let notice: { error: string; id: string } | null = null;
  const tell = (e: unknown) => {
    console.error(`julix: ${(e as Error).message}`);
    if (e instanceof FolderError) notice = { error: e.message, id: e.id };
  };
  const takeNotice = () => {
    const said = notice;
    notice = null;
    return said;
  };
  // a folder given at the start (paperboat app open julix <folder>): a hub when it is one
  const ready = dir
    ? openFolder(dir).catch((e) => {
        tell(e);
        unread = e instanceof HubUnreadable || e instanceof HubLost;
        return null;
      })
    : Promise.resolve(null);

  /** A page loads: the start's folder that couldn't be read is tried again (and said again), and a plain folder that
   *  has been made a hub since it was opened is taken as one, once no code runs in it. */
  const lookAgain = async () => {
    if (unread && dir) await openFolder(dir).catch(tell);
    else if (folder && !folder.hub && !session?.busy() && isHub(folder.root)) workIn(folder.root);
  };

  /** Back to the folder this server was started on when the workspace has moved and `open` is a path in it (not a
   *  whole path: the page opens that one where it is), or when it has become a hub (or stopped being one) since it
   *  was opened. A folder that is gone leaves the workspace as it is. */
  const backToStart = async (open: string | null) => {
    await ready;
    if (!dir || !open || /^(\/|~)/.test(open) || path.isAbsolute(open)) return;
    const start = absolute(dir);
    if (!fs.existsSync(start)) return;
    if (folder && real(start) === folder.root) {
      const hub = isHub(folder.root);
      // while its hub.toml can't be read, the window stays as it is
      if (hub === undefined || hub === folder.hub) return;
    }
    await openFolder(start).catch(tell);
  };

  const hosts = () => {
    const p = (server.address() as AddressInfo | null)?.port;
    return [`127.0.0.1:${p}`, `localhost:${p}`];
  };

  /** Whether the request names another folder or hub than the open one (a page's names its own; a picture's address as
   *  ?workspace=). */
  const isElsewhere = (req: http.IncomingMessage, url: URL) => {
    const at = url.searchParams.get("workspace"),
      named = req.headers[WORKSPACE_HEADER] ?? (at === null ? undefined : workspaceTag(at));
    return named !== undefined && named !== workspaceTag(folder?.root ?? "");
  };
  const otherOpen = (res: http.ServerResponse) =>
    send(res, 409, { ...refusal(say("julix.msg.other-hub")), workspace: folder?.root ?? "" });

  const handle = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    // `//` and the like are no address: unanswered, its error would end the server
    const url = URL.parse(req.url ?? "/", "http://x");
    if (!url) return send(res, 400, refusal(say("julix.msg.bad-request", { why: "not an address" })));
    try {
      if (!hosts().includes(req.headers.host ?? ""))
        return send(res, 421, refusal(say("julix.msg.bad-request", { why: "wrong host" })));
      if (req.method !== "GET" && req.headers.origin && !hosts().some((h) => req.headers.origin === `http://${h}`))
        return send(res, 403, refusal(say("julix.msg.bad-request", { why: "wrong origin" })));
      if (windows?.request(req, res)) return;
      // a web page in the folder, for the user's browser (the kit's Open in browser): sandboxed. Its scripts run, and read
      // the folder's files only in a hub the user trusts: any other folder can hold somebody else's page
      if (url.pathname.startsWith(PAGE_ROUTE))
        return servePage(req, res, folder?.root, url.pathname, { scripts: !!folder && trusted(folder.root) });
      // the page opened on a file of the folder this server was started on: `paperboat app open julix <folder>`'s url
      // with ?open=<a path in it> (Malachite's Open in Julix). paperboat gives this server for that folder however
      // long ago it moved elsewhere, so it goes back there first; else the file would open in another folder, outside
      // its hub. The page drops ?open= from its address when it moves, so only another app's hand-off brings it.
      if (url.pathname === "/" && dir) await backToStart(url.searchParams.get("open"));
      // the results files of the open folder, read through Paperboat's service
      if (url.pathname.startsWith(PBR_ROUTE)) return isElsewhere(req, url) ? otherOpen(res) : void pbr(req, res);
      if (!url.pathname.startsWith("/api/") && url.pathname !== "/events") return file(req, res, url.pathname);
      if (url.pathname === "/events") {
        if (socketOnly(res)) return;
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        });
        res.write(": julix\n\n");
        res.write(hello);
        const missed = engineNow().missed(Number(req.headers["last-event-id"]) || undefined);
        if (missed) res.write(sse({ type: "runtime", event: missed.event }, missed.id));
        // and the step a start is on (the first start on a computer takes minutes)
        if (session?.step)
          res.write(sse({ type: "session", state: "starting", detail: session.step, once: session.once }));
        clients.add(res);
        req.on("close", () => clients.delete(res));
        // what is open now, for a page that wasn't listening as it changed (once the folder of the start is open)
        void ready.then(async () => {
          if (!clients.has(res)) return;
          res.write(sse({ type: "folder", workspace: folder?.root ?? "", now: true }));
          await hostShare.look();
          if (clients.has(res)) res.write(sse({ type: "share", share: hostShare.now }));
        });
        return;
      }
      // the page's live requests and event stream, while the open hub is shared: passed on to the share
      if (url.pathname.startsWith("/api/live/"))
        return isElsewhere(req, url) ? otherOpen(res) : await hostShare.handle(req, res, url);
      const q = (k: string) => {
        const v = url.searchParams.get(k);
        if (v === null) throw new FolderError(say("julix.msg.bad-request", { why: `missing ${k}` }));
        return v;
      };
      const body = req.method === "GET" || STREAMED.has(url.pathname) ? {} : await json(req, BODIES.get(url.pathname));
      const str = (k: string) => {
        const v = body[k];
        if (typeof v !== "string") throw new FolderError(say("julix.msg.bad-request", { why: `missing ${k}` }));
        return v;
      };
      const route = `${req.method} ${url.pathname}`;
      const elsewhere = isElsewhere(req, url);
      const c: Ctx = {
        elsewhere,
        body,
        url,
        q,
        str,
        req,
        res,
        route,
        emit,
        control,
        installs,
        known,
        ready,
        takeNotice,
        lookAgain,
        workspace: () => ws,
        folder: () => folder,
        session: () => session,
        boards: () => boards,
        params: {},
        workIn,
        isHub,
        openFolder,
        openFile,
        userHubs,
        madeHere,
        madeFolder,
      };
      // another is open than the page's: nothing is read or written. Looked at here, with the body read and nothing
      // to wait for till the handler has the folder, so a switch can't come between
      if (elsewhere && !ANY_WORKSPACE.has(route)) return otherOpen(res);
      // what works with no workspace (the Start page); the rest needs a folder open
      const free = WITHOUT_FOLDER.get(route);
      if (free) return respond(res, await free(c));
      if (!folder || !session || !ws) throw new FolderError(say("julix.msg.no-folder-open"), 409);
      const inFolder = IN_FOLDER.find(req.method ?? "GET", url.pathname);
      if (inFolder && boards)
        return respond(res, await inFolder.handler({ ...c, params: inFolder.params, folder, session, boards, ws }));
      return send(res, 404, refusal(say("julix.msg.bad-request", { why: `no ${route}` })));
    } catch (e) {
      return failed(res, e);
    }
  };
  const server = http.createServer(handle);
  ownUserOnly(server, "Julix");
  closeUpgraded(server);
  // the sockets: each event stream, and the live ones of a shared hub. A browser lets any page open one: only this
  // server's own page may
  server.on("upgrade", (req, socket, head) => {
    const url = URL.parse(req.url ?? "/", "http://x"),
      host = req.headers.host ?? "";
    if (!url || !hosts().includes(host) || req.headers.origin !== `http://${host}` || isElsewhere(req, url))
      return socket.destroy();
    if (windows?.upgrade(req, socket, head)) return;
    if (url.pathname === "/events" || url.pathname === `${PBR_ROUTE}events`)
      return eventUpgrade(req, socket, head, handle);
    hostShare.upgrade(req, socket, head, url);
  });

  // read only: what Julix writes of a .pbr it writes itself, where the person said (server/boardFile.ts)
  const pbr = pbrRelay(server, { folder: () => folder?.root, write: false });
  // settings.json changed (another app, the Launcher, another window): every page takes it at once
  const unwatch = watchSettings(() => emit({ type: "settings", settings: settings() }));
  server.listen(port, "127.0.0.1");
  server.on("close", () => {
    clients.clear(); // their connections are gone: the news of the session closing goes to nobody
    hostShare.stop();
    unwatch();
    share?.close();
    installs.close();
    watcher?.close();
    boardsWatcher?.close();
    boards?.close();
    session ? session.close() : control.close();
    for (const c of clients) c.end();
    windows?.close();
  });
  return {
    server,
    ready,
    /** Writes what the Boards are gathering, now (the server's process ends). */
    flush: () => boards?.flush(),
    /** The folder open now, or "" on the Start page. */
    folder: () => ws?.root ?? "",
    /** A script or a cell is running, or waits its turn. */
    busy: () => !!session?.busy(),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const args = process.argv.slice(2);
  const pi = args.indexOf("--port");
  const port = pi >= 0 ? Number(args.splice(pi, 2)[1]) : Number(process.env.JULIX_PORT ?? DEFAULT_PORT);
  const dir = args[0] ?? null;
  if (args.includes("--help") || args.includes("-h")) {
    console.log(
      "usage: julix [<folder>] [--port N]\n  Serves Julix on 127.0.0.1, working in the folder (none: the Start page).",
    );
    process.exit(0);
  }
  if (dir) fs.mkdirSync(dir, { recursive: true });
  // the example this server was started for (paperboat docs/apps.md): this server's alone, not passed on to what it starts
  const example = process.env.PAPERBOAT_EXAMPLE;
  delete process.env.PAPERBOAT_EXAMPLE;
  // the package changes Julix makes through paperboat say so in the Launcher's bell (paperboat#258); `app open` sets it
  process.env.PAPERBOAT_FROM ||= "julix";
  // held before anything is started, so what is started ends with the session
  let busy = () => false;
  let folder = () => (dir ? path.resolve(dir) : "");
  const windows = holdWindows({
    app: "julix",
    port,
    // another folder can be opened in the same server
    project: () => folder(),
    running: () => busy(),
    env: process.env,
  });
  const julix = serve(dir, {
    port,
    share: new Share(),
    known: new Examples(examples, { id: example, folder: dir }),
    eager: true,
    windows,
  });
  const { server, flush } = julix;
  busy = julix.busy;
  folder = julix.folder;
  server.on("listening", () => console.log(`Julix${dir ? `: ${path.resolve(dir)}` : ""} on http://127.0.0.1:${port}/`));
  server.on("error", (e) => {
    console.error(`julix: ${e.message}`);
    process.exit(1);
  });
  for (const s of ["SIGINT", "SIGTERM"])
    process.on(s, () => {
      server.close();
      flush();
      process.exit(0);
    });
}
