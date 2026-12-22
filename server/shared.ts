// Isolated entry point for a host with authenticated, revocable hub sessions.
// Never mount the local workspace API, arbitrary file picker or console here.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";
import { socketChannel, WebSocketEndpoint, type LiveRoute } from "@paperboatlab/collab/session";
import { TextPresenceRelay } from "@paperboatlab/collab/presence";
import { BOARDS, isBoard } from "../shared/live.ts";
import type { Scope } from "@paperboatlab/collab/core";
import { failed, file, json, send, TYPES } from "./responses.ts";
import { destination, inPackages, LIMIT, liveDocument, OTHERS, packageDirs } from "./liveDocument.ts";
import { type Live, openFiles } from "./openFiles.ts";
import { sharedRuns } from "./sharedRuns.ts";
import { guestRoute } from "./sharedRoutes.ts";
import { ANSWERED } from "./routes/context.ts";
import { say } from "../shared/messages.ts";
import type { Control } from "./control.ts";
import { type Folder, FolderError, identity, nodeOf } from "./folder.ts";
import type { Entry, ServerEvent } from "../shared/types.ts";

export type Access = {
  actor?: string;
  session: string;
  name: string;
  color: number;
  execute?: boolean;
};
type Client = {
  id: string;
  who: () => Access | undefined;
  stream: http.ServerResponse;
  /** The document this window is on: what the window calls it, and the live document, whose file may have moved. */
  path?: string;
  doc?: Live;
  socket?: WebSocket;
  endpoint?: WebSocketEndpoint;
};
type Fields = Record<string, unknown>;

/** A hub as its pages list it: its tree, the files of it Julix edits live, and its Boards. */
export type Listing = { tree: Entry[]; live: string[]; boards: string[] };

/** What a shared hub holds, for its pages and the other apps'. Read in turns with the typing, one walk at a time
 *  however many ask, and whether a file is text is remembered for as long as its size and time of change stand. */
export function lister(folder: Folder) {
  const texts = new Map<string, { size?: number; mtime?: number; text: boolean }>();
  let walking: Promise<Listing> | undefined,
    last: Listing = { tree: [], live: [], boards: [] },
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
  /** The files that may be edited by their names and places (`destination`'s rules; a walk follows no link). */
  async function named(entries: Entry[], packages: string[]): Promise<Entry[]> {
    const found = entries.map(async (e) => {
      // an example's folder is read-only whole: asked once for it, not for each of its files
      if (e.kind === "dir")
        return folder.isLocked(e.path) || (await nestedHub(e.path)) ? [] : named(e.children ?? [], packages);
      const may =
        !OTHERS.test(e.path) && !e.path.includes("\\") && (e.size ?? 0) <= LIMIT && !inPackages(e.path, packages);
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
    let boards: string[] = [];
    try {
      boards = fs
        .readdirSync(path.join(folder.root, BOARDS))
        .map((name) => BOARDS + name)
        .filter((board) => {
          try {
            return !!destination(folder, board);
          } catch {
            return false;
          }
        })
        .sort();
    } catch {
      /* no Board yet */
    }
    return { tree: listed(all), live: may.map((e) => e.path).filter((p) => opens.has(p)), boards };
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
  return {
    list,
    /** A file somebody has open went from `from` to `to`. */
    renamed(from: string, to: string) {
      for (const [was, now] of renames) if (now === from) renames.set(was, to);
      renames.set(from, to);
      renames.delete(to);
    },
    /** The file at `path` is `node`, as of now. */
    saw(path: string, node: string) {
      had.set(path, node);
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
) {
  if (folder.readOnly) throw new Error("Read-only workspace");
  const clients = new Map<string, Client>();
  // the pages that hear the session, as a desktop window does: those of people who may run code
  const consoles = new Map<http.ServerResponse, () => Access | undefined>();
  const tell = (e: ServerEvent) => {
    const data = `data: ${JSON.stringify(e)}\n\n`;
    for (const [res, who] of consoles) if (who()) res.write(data);
  };
  function report(c: Client) {
    const user = c.who();
    c.stream.write(`data: ${JSON.stringify({ type: "runtime", ...(runs && user?.execute && runs.list(user)) })}\n\n`);
  }
  const runs = control
    ? sharedRuns(
        folder,
        control,
        () => {
          for (const c of clients.values()) report(c);
        },
        home,
        tell,
      )
    : undefined;
  const hub = lister(folder);
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 });
  const allowed = (scope: Scope) => {
    const c = clients.get(scope.window);
    return c?.doc?.id === scope.document && c.who()?.session === scope.actor;
  };
  function broadcast(doc: Live, event: Fields, except?: string) {
    for (const c of clients.values()) {
      if (c.id === except || c.doc !== doc || !c.who()) continue;
      const mine = { ...event, path: c.path };
      if (!c.endpoint?.event(mine)) c.stream.write(`data: ${JSON.stringify(mine)}\n\n`);
    }
  }
  const files = openFiles(
    folder,
    (at) => {
      const doc: Live = liveDocument(
        folder,
        at,
        allowed,
        (event, except) => broadcast(doc, event, except),
        crypto.randomUUID(),
      );
      return doc;
    },
    // where its file is now: a window shows the new name, or that it is in the trash or gone
    (doc, from) => {
      if (from !== doc.at()) hub.renamed(from, doc.at());
      const file = { type: "file", at: doc.at(), trash: doc.trashed(), lost: files.lost(doc) };
      for (const c of clients.values()) {
        if (c.doc !== doc || !c.who()) continue;
        c.stream.write(`data: ${JSON.stringify({ ...file, path: c.path })}\n\n`);
      }
    },
    (doc) => broadcast(doc, { type: "live-held", why: "File unavailable. Download your draft." }),
    hub,
  );
  // Lossy socket frames never enter the reliable edit stream.
  const relay = new TextPresenceRelay((scope, event) => {
    for (const c of clients.values()) {
      if (c.id !== scope.window && c.doc?.id === scope.document && c.who())
        c.endpoint?.event({ ...event, path: c.path as string });
    }
  });
  function close(c: Client) {
    if (clients.get(c.id) !== c) return;
    clients.delete(c.id);
    relay.clear(c.id);
    c.socket?.terminate();
    c.stream.end();
  }
  function handle(c: Client, route: LiveRoute, b: Fields) {
    const user = c.who(),
      path = b.path;
    if (!user || typeof path !== "string" || b.window !== c.id) return { status: 403, body: null };
    // nothing of a trashed or a lost file is read or written until it is back
    const held = (why: { trash: string } | { lost: true }) => ({ status: 409, body: { busy: true, ...why } });
    if (route === "join") {
      const found = files.join(c.id, user.session, path, c.path === path ? c.doc : undefined);
      if (!found) return { status: 404, body: null };
      if ("trash" in found) return held(found);
      if (c.doc !== found.doc) relay.clear(c.id);
      c.path = path;
      c.doc = found.doc;
      const trash = found.doc.trashed();
      if (trash) return held({ trash });
      if (files.lost(found.doc)) return held({ lost: true });
    }
    const doc = c.doc;
    if (!doc || c.path !== path) return { status: 409, body: null };
    const scope = { workspace: folder.root, window: c.id, actor: user.session, document: doc.id };
    const answer = doc.handle(scope, route, b);
    if (route === "join" && answer.body && doc.at() !== path) answer.body.at = doc.at();
    if (route === "leave" && answer.status === 200 && answer.body?.saved !== false) {
      relay.clear(c.id);
      c.path = c.doc = undefined;
    }
    return answer;
  }
  const local = (req: http.IncomingMessage) => {
    const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    return req.headers.host === host && req.headers.origin === `http://${host}`;
  };
  /** A request of the hub's Julia session, as the desktop's page makes them: only with the host's permission to run
   *  code, asked again once the body is in and as a run's turn comes. */
  async function julia(req: http.IncomingMessage, res: http.ServerResponse, url: URL, access: Access) {
    const who = () => {
      const user = authorize(req);
      return user?.session === access.session && user.execute ? user : undefined;
    };
    if (!runs || !who()) return send(res, 403, {});
    if (req.method === "GET" && url.pathname === "/api/events") {
      if (access.actor && url.searchParams.get("actor") !== access.actor) return send(res, 403, {});
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
      res.write(": connected\n\n");
      consoles.set(res, who);
      res.on("close", () => consoles.delete(res));
      runs.start();
      const { state, error, waits } = runs.session;
      res.write(`data: ${JSON.stringify({ type: "session", state, error, waits })}\n\n`);
      return;
    }
    const route = guestRoute(`${req.method} ${url.pathname}`);
    if (!route) return send(res, 403, {});
    try {
      const body = req.method === "GET" ? {} : await json(req);
      const user = who();
      if (!user) return send(res, 403, {});
      const need = (value: unknown, key: string) => {
        if (typeof value === "string") return value;
        throw new FolderError(say("julix.msg.bad-request", { why: `missing ${key}` }));
      };
      const out = await route({
        body,
        url,
        res,
        folder,
        session: runs.session,
        emit: tell,
        q: (key) => need(url.searchParams.get(key), key),
        str: (key) => need(body[key], key),
        permit: () => !!who(),
        by: user.name,
      });
      if (out !== ANSWERED) send(res, 200, out);
    } catch (e) {
      failed(res, e);
    }
  }
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
      if (req.headers.host !== host || (req.method !== "GET" && !local(req))) return send(res, 403, {});
      const access = authorize(req);
      if (!access) return send(res, 401, {});
      if (url.pathname.startsWith("/api/")) return await julia(req, res, url, access);
      if (req.method === "GET" && url.pathname === "/access")
        return send(res, 200, { name: access.name, actor: access.actor, ...(await hub.list()) });
      if (req.method === "GET" && url.pathname === "/tree") {
        // `tab`: the files a page has open behind the one it shows, to follow them too
        const found = await hub.list();
        return send(res, 200, { ...found, moved: hub.moved(url.searchParams.getAll("tab")) });
      }
      // the trash as Julix lists it; what is done with what is in it goes through Malachite
      if (req.method === "GET" && url.pathname === "/trash")
        return send(res, 200, { list: folder.trashed(), keep: folder.keep() });
      if (req.method === "GET" && url.pathname === "/events") {
        if (access.actor && url.searchParams.get("actor") !== access.actor) return send(res, 403, {});
        const id = url.searchParams.get("window") ?? "";
        if (!/^[a-f0-9-]{36}$/.test(id)) return send(res, 400, {});
        const old = clients.get(id);
        if (old) {
          if (old.who()?.session !== access.session) return send(res, 403, {});
          close(old);
        }
        const who = () => {
          const user = authorize(req);
          return user?.session === access.session ? user : undefined;
        };
        const c: Client = { id, who, stream: res };
        clients.set(id, c);
        res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
        res.write(": connected\n\n");
        res.on("close", () => close(c));
        // Warm the same folder session that handles Run. An edit-only
        // connection must never acquire a runtime.
        if (access.execute) runs?.start();
        report(c);
        return;
      }
      if (req.method === "GET" && url.pathname === "/figure") {
        const source = runs?.figure(access, url.searchParams.get("run") ?? "", Number(url.searchParams.get("n")));
        if (!source) return send(res, 403, {});
        res.writeHead(200, {
          "content-type": TYPES[path.extname(source)],
          "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        });
        fs.createReadStream(source)
          .on("error", () => res.destroy())
          .pipe(res);
        return;
      }
      if (req.method === "GET") {
        if (url.pathname === "/") return file(req, res, "/", "shared");
        if (
          !/^\/(?:(?:main|chunk|BoardFigure|Figure|katexHtml)-[\w-]+\.(?:js|css)|fonts\/[\w.-]+\.(?:woff2?|ttf)|marks\/julix\/(?:rest|[0-9]{2})\.webp)$/.test(
            url.pathname,
          )
        )
          return send(res, 404, {});
        return file(req, res, url.pathname);
      }
      if (
        req.method !== "POST" ||
        !/^\/(join|steps|save|keep|leave|here|run|segment|variable|cancel|start|values|edit)$/.test(url.pathname)
      )
        return send(res, 404, {});
      const b = await json(req);
      const c = clients.get(b.window);
      if (!c && authorize(req)?.session === access.session) return send(res, 409, { missingWindow: true });
      if (!c || c.who()?.session !== access.session || authorize(req)?.session !== access.session)
        return send(res, 403, {});
      if (url.pathname === "/values" || url.pathname === "/edit") {
        if (!runs || !c.doc || !access.execute) return send(res, 403, {});
        const path = c.doc.at();
        const who = () => (authorize(req)?.session === access.session ? c.who() : undefined);
        const result = await runs.values(who, path, b, url.pathname === "/edit");
        if (!who()?.execute) return send(res, 403, {});
        return send(res, result.status, result);
      }
      if (
        url.pathname === "/segment" ||
        url.pathname === "/run" ||
        url.pathname === "/variable" ||
        url.pathname === "/cancel"
      ) {
        const user = c.who();
        if (!runs || !user?.execute || !c.path) return send(res, 403, {});
        if (url.pathname === "/cancel") return send(res, runs.cancel(user, b.id), {});
        const doc = c.doc;
        if (!doc || b.path !== c.path) return send(res, 409, {});
        return send(res, runs.submit(c.who, doc, b, url.pathname === "/variable", url.pathname === "/segment"), {});
      }
      if (url.pathname === "/start") {
        const user = c.who();
        if (!runs || !user?.execute || !c.path) return send(res, 403, {});
        runs.start(true);
        return send(res, 202, {});
      }
      if (url.pathname === "/join") {
        await files.locate(c.id, access.session, b.path);
        if (clients.get(c.id) !== c) return send(res, 409, { missingWindow: true });
      }
      const result = handle(c, url.pathname.slice(1) as LiveRoute, b);
      return send(res, result.status, result.body);
    } catch {
      return send(res, 400, {});
    }
  });
  server.on("upgrade", (req, socket, head) => {
    if (!req.url?.startsWith("/socket?")) return socket.destroy();
    const url = new URL(req.url, "http://localhost");
    const c = clients.get(url.searchParams.get("window") ?? "");
    const user = authorize(req);
    if (!local(req) || url.pathname !== "/socket" || !user || !c?.path || user.session !== c.who()?.session)
      return socket.destroy();
    sockets.handleUpgrade(req, socket, head, (ws) => {
      c.socket?.terminate();
      c.socket = ws;
      const endpoint = new WebSocketEndpoint(socketChannel(ws as unknown as globalThis.WebSocket), (route, b) =>
        c.socket === ws && route === "steps" ? handle(c, route, b) : { status: 403, body: null },
      );
      c.endpoint = endpoint;
      endpoint.onPresence((body) => {
        const who = c.who(),
          { doc, path } = c;
        if (c.socket !== ws || !doc || !path || isBoard(path) || !who || body.path !== path) return;
        relay.receive(
          doc.order,
          { actor: who.session, document: doc.id, window: c.id, workspace: folder.root },
          who,
          doc.size(),
          { ...body, path: doc.id },
        );
      });
      ws.on("error", () => ws.terminate());
      ws.on("close", () => {
        endpoint.dispose();
        if (c.socket === ws) {
          relay.clear(c.id);
          c.socket = undefined;
          c.endpoint = undefined;
        }
      });
    });
  });
  const timer = setInterval(() => {
    const active = new Set<Live>();
    for (const c of clients.values()) {
      if (!c.who()) {
        c.stream.write('data: {"type":"revoked"}\n\n');
        close(c);
      } else if (c.doc) active.add(c.doc);
    }
    for (const [res, who] of consoles) if (!who()) res.end();
    files.sweep(active);
  }, 1000);
  server.on("close", () => {
    clearInterval(timer);
    sockets.close();
  });
  server.listen(0, "127.0.0.1");
  return {
    hub,
    server,
    close: () => {
      for (const c of clients.values()) close(c);
      for (const res of consoles.keys()) res.end();
      runs?.close();
      server.close();
    },
  };
}
