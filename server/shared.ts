// Isolated entry point for a host with authenticated, revocable hub sessions.
// Never mount the local workspace API, arbitrary file picker or console here.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocketServer } from "ws";
import type { LiveRoute } from "@paperboatlab/collab/session";
import { serveLive } from "@paperboatlab/collab/serve";
import { LIMIT } from "@paperboatlab/collab/file";
import { inPackages, packageDirs } from "@paperboatlab/collab/hub";
import { eventUpgrade, PBR_ROUTE, pbrRelay, socketOnly } from "@paperboatlab/ui/app-server";
import { failed, file, json, respond, send } from "./responses.ts";
import { others } from "./liveDocument.ts";
import { type Live, openFiles } from "./openFiles.ts";
import { Installs } from "./needs.ts";
import { JuliaSession } from "./session.ts";
import { boardsOf } from "./boards.ts";
import { unplaced } from "./paths.ts";
import { guestRoute, HUB, TOLD } from "./sharedRoutes.ts";
import { exampleFiles, sharedExamples } from "./sharedExamples.ts";
import { say } from "../shared/messages.ts";
import { closeUpgraded } from "./closeUpgraded.ts";
import type { Control } from "./control.ts";
import { cameOrWent, type Folder, FolderError, identity, nodeOf, watchFiles } from "./folder.ts";
import type { Entry, ServerEvent } from "../shared/types.ts";

export type Access = {
  actor?: string;
  session: string;
  name: string;
  color: number;
  execute?: boolean;
  /** As Paperboat says it; one that says none is a guest's. */
  role?: "host" | "guest";
};
/** A hub as its pages list it: its tree, the files of it Julix edits live, and its notes (Malachite's: edited through
 *  it, client/noteLive.ts). */
export type Listing = { tree: Entry[]; live: string[]; notes: string[] };
const NOTE = /\.md$/i;

/** Whether a path a guest names is, or leads to, something hidden in the hub, `.paperboat/` above all: nobody reads
 *  there by hand. A path outside the hub, or a link that leaves it, is refused by the folder itself. */
const kept = (at: string) => at.split("/").some((part) => part.startsWith("."));
function hidden(folder: Folder, file: string) {
  let at = folder.resolve(file);
  try {
    at = fs.realpathSync(at);
  } catch {
    /* nothing there: told by the route */
  }
  return kept(path.relative(folder.root, at).split(path.sep).join("/"));
}

/** What a shared hub holds, for its pages and the other apps'. Read in turns with the typing, one walk at a time
 *  however many ask, and whether a file is text is remembered for as long as its size and time of change stand. */
export function lister(folder: Folder) {
  const texts = new Map<string, { size?: number; mtime?: number; text: boolean }>();
  let walking: Promise<Listing> | undefined,
    after: Promise<Listing> | undefined,
    last: Listing = { tree: [], live: [], notes: [] },
    at = 0;
  // What a rename left behind is found by the renames of open files, else by which file each name has had and the name
  // each file has now (a save gives a file another identity: an open file tells its own as it is let go).
  const had = new Map<string, string>(),
    renames = new Map<string, string>();
  let names = new Map<string, string>();
  /** Whether a file begins like a text: no NUL in its first bytes. */
  async function isText({ path: rel, size, mtime }: Entry) {
    const known = texts.get(rel);
    if (known && known.size === size && known.mtime === mtime) return known.text;
    try {
      const open = await fs.promises.open(path.join(folder.root, rel), "r");
      try {
        const head = Buffer.alloc(8192);
        const { bytesRead } = await open.read(head, 0, head.length, 0);
        const text = !head.subarray(0, bytesRead).includes(0);
        texts.set(rel, { size, mtime, text });
        return text;
      } finally {
        await open.close();
      }
    } catch {
      return false;
    }
  }
  const nestedHub = (dir: string) =>
    fs.promises.access(path.join(folder.root, dir, ".paperboat", "hub.toml")).then(
      () => true,
      () => false,
    );
  /** The files that may be edited by their names and places (server/liveDocument.ts's rules; a walk follows no link). */
  async function named(entries: Entry[], packages: string[]): Promise<Entry[]> {
    const found = entries.map(async (e) => {
      // an example's folder is read-only whole: asked once for it, not for each of its files
      if (e.kind === "dir")
        return folder.isLocked(e.path) || (await nestedHub(e.path)) ? [] : named(e.children ?? [], packages);
      const may =
        (!others(folder, e.path) || NOTE.test(e.path)) &&
        !e.path.includes("\\") &&
        (e.size ?? 0) <= LIMIT &&
        !inPackages(e.path, packages);
      return may ? [e] : [];
    });
    return (await Promise.all(found)).flat();
  }
  async function walk(): Promise<Listing> {
    const now = new Map<string, string>();
    const all = await folder.treeInTurns((rel, stat) => {
      const node = identity(stat);
      had.set(rel, node);
      now.set(node, rel);
    });
    names = now;
    let packages: string[] | undefined;
    try {
      packages = packageDirs(folder.root);
    } catch {
      /* nothing of the hub is edited until its own file can be read */
    }
    const may = packages ? await named(all, packages) : [];
    const opens = new Set<string>();
    for (let i = 0; i < may.length; i += 32) {
      const some = may.slice(i, i + 32);
      const text = await Promise.all(some.map(isText));
      for (const [k, e] of some.entries()) if (text[k]) opens.add(e.path);
    }
    // a script nobody here can open (a package's, one of a hub of its own) is not listed: no app would show it
    const listed = (entries: Entry[]): Entry[] =>
      entries.flatMap((e) => {
        if (e.kind === "dir") return [{ ...e, children: listed(e.children ?? []) }];
        return e.path.endsWith(".jl") && !opens.has(e.path) ? [] : [e];
      });
    const text = may.map((e) => e.path).filter((p) => opens.has(p));
    return { tree: listed(all), live: text.filter((p) => !NOTE.test(p)), notes: text.filter((p) => NOTE.test(p)) };
  }
  function list() {
    walking ??= walk()
      .then((found) => {
        at = Date.now();
        last = found;
        return found;
      })
      .finally(() => {
        walking = undefined;
      });
    return walking;
  }
  /** The hub as it is from now on. A walk already on its way may have passed a name that has changed since: it is let
   *  end, and whoever asks meanwhile gets the one after it. */
  function fresh() {
    if (!walking) return list();
    after ??= walking
      .catch(() => {})
      .then(() => {
        after = undefined;
        return list();
      });
    return after;
  }
  return {
    list,
    fresh,
    /** A file somebody has open went from `from` to `to`. */
    renamed(from: string, to: string) {
      for (const [was, now] of renames) if (now === from) renames.set(was, to);
      renames.set(from, to);
      renames.delete(to);
    },
    /** The file at `path` is `node`, as of now. With none there now (""), which one was last there is still known. */
    saw(path: string, node: string) {
      if (node) had.set(path, node);
    },
    /** Which file was last at `path`, to find it once nothing is there. */
    nodeAt(path: string) {
      const to = renames.get(path);
      return (to && nodeOf(folder.resolve(to))) || had.get(path);
    },
    /** Of `paths`, those that are gone while their files are listed under another name: from where to where. */
    moved(paths: string[]) {
      const here = new Set(names.values());
      return Object.fromEntries(
        paths.flatMap((from) => {
          const to = here.has(from) ? undefined : (renames.get(from) ?? names.get(had.get(from) ?? ""));
          return to ? [[from, to]] : [];
        }),
      );
    },
    /** The hub's scripts as last listed, listed again behind the answer when that was a while ago. */
    scripts() {
      if (Date.now() - at > 3000) void list().catch(() => {});
      return last.live.filter((p) => p.endsWith(".jl"));
    },
  };
}

export function serveShared(
  folder: Folder,
  authorize: (req: http.IncomingMessage) => Access | undefined,
  control?: Control,
  home?: string,
  /** How often each page hears its right again, in ms (the beat). */
  beat = 5000,
) {
  if (folder.readOnly) throw new Error("Read-only workspace");
  // the pages that hear events, as a desktop window does: of the hub's own changes everybody, of the session those
  // who may run code (`ran`: they could when the page began to listen)
  const consoles = new Map<http.ServerResponse, { who: () => Access | undefined; ran: boolean }>();
  /** A person's right to run code, as their page hears it; `first`: what a stream's first says besides. */
  const right = (execute: boolean, first?: { beat: number }) =>
    `data: ${JSON.stringify({ type: "access", execute, ...first })}\n\n`;
  const tell = (e: ServerEvent) => {
    const data = `data: ${JSON.stringify(e)}\n\n`;
    for (const [res, { who }] of consoles) {
      const user = who();
      // how an install goes on the computer is the host's to hear: why one failed may name its folders
      const hears = HUB.has(e.type) || (user?.execute && (e.type !== "install" || user.role === "host"));
      // one ended and not closed yet takes no more: a Board's last write may fail as the share closes
      if (!res.writableEnded && user && hears) res.write(data);
    }
  };
  // the hub's Boards, kept as the desktop keeps them
  const boards = boardsOf(folder, true);
  boards.onWrite = (file, name, error) => tell({ type: "board-write", file, name, error });
  const watched = boards.watch(folder.root, (changed) => tell({ type: "boards", changed }));
  // the tree follows the files, as a desktop window's does (server/main.ts): whoever changed them (a run, another
  // app, git). Only when one comes or goes, as Malachite's pages are told: what somebody types here is saved key by
  // key, and every page would read the whole tree for each.
  const came = cameOrWent(folder.root);
  const following = watchFiles(folder.root, (changed) => {
    if (came(changed)) tell({ type: "files", changed });
  });
  // the hub's one Julia session, for the people who may run code; its figures and run records go to the share's own
  // folder (by its real path, as a figure is served only by that)
  const kernel = control
    ? new JuliaSession(
        folder,
        control,
        (e) => {
          if (TOLD.has(e.type)) tell(e);
          // not which packages: only that what a script misses may have changed
          else if (e.type === "packages") tell({ type: "needs" });
        },
        { guest: true, eager: true, kept: home && path.join(fs.realpathSync(home), "julix") },
      )
    : undefined;
  // what the host installs for a script that names it, on this computer
  const installs = control && new Installs(control, tell);
  const hub = lister(folder);
  // the windows on shared files with their streams and sockets, and each file's one live copy. Everybody signed in may
  // edit; which files are edited is asked as a copy is opened
  const live = serveLive<Access>({
    workspace: folder.root,
    may: () => true,
    open: (at, allowed, emit) => files.open(at, allowed, emit),
    sockets: new WebSocketServer({ noServer: true, maxPayload: 1 << 20 }),
  });
  const files = openFiles(folder, live, hub);
  const local = (req: http.IncomingMessage) => {
    const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    return req.headers.host === host && req.headers.origin === `http://${host}`;
  };
  /** One of the desktop's requests, as its page makes them: the hub's own for everybody in it, the session's only for who
   *  may run code, asked again once the body is in and as a run's turn comes. */
  async function desktop(req: http.IncomingMessage, res: http.ServerResponse, url: URL, access: Access) {
    const who = () => {
      const user = authorize(req);
      return user?.session === access.session ? user : undefined;
    };
    const may = (runs: boolean) => {
      const user = who();
      return !runs || (kernel && user?.execute) ? user : undefined;
    };
    if (req.method === "GET" && url.pathname === "/api/events") {
      if (access.actor && url.searchParams.get("actor") !== access.actor) return send(res, 403, {});
      if (socketOnly(res)) return;
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
      // a stream that ends, as one does whose person's right changes, is opened again after a second
      res.write("retry: 1000\n: connected\n\n");
      const ran = !!may(true);
      // the page learns it each time it listens, and again with every beat (below)
      res.write(right(ran, { beat }));
      consoles.set(res, { who, ran });
      res.on("close", () => consoles.delete(res));
      if (!ran || !kernel) return;
      // warmed as the desktop's is when its folder opens: where it may start by itself, else by the first run
      kernel.start();
      const { state, error, waits, step, once } = kernel;
      const now = { type: "session", state, error, waits, ...(state === "starting" ? { detail: step, once } : {}) };
      res.write(`data: ${JSON.stringify(now)}\n\n`);
      return;
    }
    const found = guestRoute(req.method ?? "", url.pathname);
    // who is signed in now, where the route is theirs to ask
    const entitled = () => {
      const user = found && may(found.runs);
      return user && (!found.host || user.role === "host") ? user : undefined;
    };
    // a page may ask before it has heard that its right to run code went: the refusal then says so
    const refuse = () =>
      found?.runs && who()?.execute === false
        ? failed(res, new FolderError(say("julix.msg.run-not-allowed"), 403))
        : send(res, 403, {});
    if (!found || !entitled()) return refuse();
    try {
      const body = req.method === "GET" ? {} : await json(req);
      const user = entitled();
      if (!user) return refuse();
      const need = (value: unknown, key: string) => {
        if (typeof value === "string") return value;
        throw new FolderError(say("julix.msg.bad-request", { why: `missing ${key}` }));
      };
      const out = await found.handler({
        body,
        url,
        res,
        folder,
        boards,
        params: found.params,
        // none of the hub's own routes reads the session, which a share without paperboatd doesn't have
        session: kernel as JuliaSession,
        // the host's, whose lookup says how theirs go; a share without paperboatd has none, and no route that needs them
        installs: (user.role === "host" ? installs : undefined) as Installs,
        emit: tell,
        q: (key) => {
          const value = need(url.searchParams.get(key), key);
          if (key === "path" && hidden(folder, value))
            throw new FolderError(say("julix.msg.file-not-found", { path: value }), 404);
          return value;
        },
        check: (at) => {
          if (kept(at)) throw new FolderError(say("julix.msg.file-not-found", { path: at }), 404);
        },
        str: (key) => need(body[key], key),
        // a run is theirs for as long as they are in and may run code: one that waits and one that goes
        permit: () => !!may(true),
        by: { by: user.name, actor: access.actor },
      });
      respond(res, out);
    } catch (e) {
      failed(res, e, (text) => unplaced(folder.root, text));
    }
  }
  const handle = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
      if (req.headers.host !== host || (req.method !== "GET" && !local(req))) return send(res, 403, {});
      const access = authorize(req);
      if (!access) {
        // Paperboat asks /access from nobody as it mounts this, and reads here that each person's right is known
        res.setHeader("x-paperboat-rights", "1");
        return send(res, 401, {});
      }
      if (url.pathname.startsWith("/api/")) return await desktop(req, res, url, access);
      // the hub's results files, read through Paperboat's service, for as long as the person is let in
      if (url.pathname.startsWith(PBR_ROUTE)) {
        reading.set(res, () => authorize(req)?.session === access.session);
        res.on("close", () => reading.delete(res));
        return void pbr(req, res);
      }
      if (req.method === "GET" && url.pathname === "/access") {
        const execute = !!kernel && !!access.execute;
        const person = { name: access.name, actor: access.actor, execute, host: access.role === "host" };
        return send(res, 200, { ...person, ...(await hub.list()) });
      }
      if (req.method === "GET" && url.pathname === "/tree") {
        // `tab`: the files a page has open behind the one it shows, to follow them too
        const found = await hub.fresh();
        return send(res, 200, { ...found, moved: hub.moved(url.searchParams.getAll("tab")) });
      }
      // Malachite writes a note, and each write gives its file a new identity: a page that wrote or read a new text tells
      // of it here, so that a move of the note afterwards by another program is still found
      if (req.method === "GET" && url.pathname === "/note") {
        const note = url.searchParams.get("path") ?? "";
        try {
          if (NOTE.test(note) && !hidden(folder, note)) hub.saw(note, nodeOf(folder.resolve(note)));
        } catch (e) {
          return failed(res, e, (text) => unplaced(folder.root, text));
        }
        return send(res, 200, {});
      }
      // the installed examples, and one's files to copy into the hub
      if (req.method === "GET" && url.pathname === "/examples") {
        const id = url.searchParams.get("id");
        return await (id === null ? sharedExamples() : exampleFiles(id)).then(
          (found) => send(res, 200, found),
          (e) => failed(res, e),
        );
      }
      // the trash as Julix lists it; what is done with what is in it goes through Malachite
      if (req.method === "GET" && url.pathname === "/trash")
        return send(res, 200, { list: folder.trashed(), keep: folder.keep() });
      // who is signed in now, while it is who asked
      const mine = () => {
        const user = authorize(req);
        return user?.session === access.session ? user : undefined;
      };
      if (req.method === "GET" && url.pathname === "/events") {
        if (access.actor && url.searchParams.get("actor") !== access.actor) return send(res, 403, {});
        if (socketOnly(res)) return;
        const id = url.searchParams.get("window") ?? "";
        const say = live.events(res, id, mine);
        if (say) res.on("close", files.listening(id, access.session, say));
        return;
      }
      if (req.method === "GET") {
        if (url.pathname === "/") return file(req, res, "/", "shared");
        // the host's docs, for the docs window; no encoded slash, which would lead out of them
        if (url.pathname.startsWith("/docs/") && !/%2f|%5c/i.test(url.pathname)) return file(req, res, url.pathname);
        if (
          !/^\/(?:(?:main|chunk|BoardFigure|Figure|katexHtml)-[\w-]+\.(?:js|css)|fonts\/[\w.-]+\.(?:woff2?|ttf)|marks\/julix\/(?:rest|[0-9]{2})\.webp)$/.test(
            url.pathname,
          )
        )
          return send(res, 404, {});
        return file(req, res, url.pathname);
      }
      if (req.method !== "POST" || !/^\/(join|steps|save|keep|leave|here)$/.test(url.pathname))
        return send(res, 404, {});
      const b = await json(req);
      const route = url.pathname.slice(1) as LiveRoute;
      let window = live.window(b.window, mine);
      if (route === "join" && !("refused" in window)) {
        const elsewhere = await files.locate(b.window, access.session, b.path);
        window = live.window(b.window, mine);
        if (elsewhere && !("refused" in window)) return send(res, 409, { busy: true, ...elsewhere });
      }
      if ("refused" in window) return send(res, window.refused.status, window.refused.body);
      const result = window.post(route, b);
      if (route === "join") {
        // also when it was told to wait: it is on the copy that waits
        const on = live.window(b.window, mine);
        if (!("refused" in on) && on.path && on.path === b.path && on.document)
          files.joined(b.window, access.session, on.path, on.document as Live);
      }
      return send(res, result.status, result.body);
    } catch {
      return send(res, 400, {});
    }
  };
  const server = http.createServer(handle);
  closeUpgraded(server);
  const reading = new Map<http.ServerResponse, () => boolean>();
  const pbr = pbrRelay(server, { folder: folder.root, write: false });
  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (!local(req)) return socket.destroy();
    // each event stream goes over a socket: its request's handler checks it and writes it
    if (["/events", "/api/events", `${PBR_ROUTE}events`].includes(url.pathname))
      return eventUpgrade(req, socket, head, handle);
    if (!req.url?.startsWith("/socket?") || url.pathname !== "/socket") return socket.destroy();
    live.upgrade(req, socket, head, url.searchParams.get("window") ?? "", authorize(req));
  });
  const timer = setInterval(() => {
    for (const [res, { who, ran }] of consoles) {
      const user = who();
      if (!user || (ran && !user.execute)) res.end();
    }
    for (const [res, may] of reading) if (!may()) res.destroy();
    void kernel?.withdraw().catch(() => {});
    void files.sweep();
  }, 1000);
  // a stream that nobody closes is lost all the same where a computer slept or its network changed: a page that misses
  // three beats listens anew (client/api.ts)
  const beats = setInterval(() => {
    for (const [res, { who }] of consoles) {
      const user = who();
      if (user && !res.writableEnded) res.write(right(!!(kernel && user.execute)));
    }
  }, beat);
  server.on("close", () => {
    clearInterval(timer);
    clearInterval(beats);
    live.close();
  });
  server.listen(0, "127.0.0.1");
  return {
    hub,
    server,
    close: () => {
      live.close();
      for (const res of consoles.keys()) res.end();
      for (const res of reading.keys()) res.destroy();
      watched.close();
      following.close();
      boards.close();
      installs?.close();
      kernel?.close();
      server.close();
    },
  };
}
