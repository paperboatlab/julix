// The Julix app server: `julix [<folder>] [--port N]`. Serves the page (dist/), a JSON API over the
// workspace and its Julia session, and Server-Sent Events for what changes (files, runs, variables, the
// session). It listens on 127.0.0.1 only and answers only requests addressed to it (Host) from its own
// page (Origin), so a web page elsewhere can't drive it.
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Control, ControlError, paperboatVersion } from "./control.ts";
import { Examples, scratchFor, type ExampleInfo } from "./examples.ts";
import { Folder, FolderError, exampleLocked, hashOf, watchTree } from "./folder.ts";
import { say, type MessageId } from "../shared/messages.ts";
import { reveal, serverHello } from "@paperboatlab/ui/app-server";
import type { Stamp } from "@paperboatlab/ui/trash-server";
import {
  copyExample,
  examples,
  holds,
  hubs,
  installedApps,
  installPackage,
  openExample,
  packagePlan,
  paperboat,
} from "./hubs.ts";
import { forget, readConfigFile, recent, remember, settings, watchSettings } from "./store.ts";
import { PackageError } from "./packages.ts";
import { Sessions, type Kind } from "./session.ts";
import { Share } from "./share.ts";
import { LICENCE, NAME, installMade, make, makeDry, makeFiles } from "./make.ts";

export const DEFAULT_PORT = 30473; // Julix's home port (paperboat/apps.toml); other folders get --port from the CLI (30500–30599)
/** Julix's version: package.json's (the release ships it beside server/), so About says what is installed (QA 0.4.0 N1). */
export const VERSION: string = (() => {
  try {
    return JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version ?? "unknown";
  } catch {
    return "unknown";
  }
})();
/** The version of the docs F1 and Learn more open: a release's own (scripts/pack.sh writes `docs` into the
 *  package.json it ships, when the commit is the release's tag), else "next": a checkout or a build of main. */
export const DOCS_VERSION: string = (() => {
  try {
    const v = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).docs;
    return typeof v === "string" && v ? v : "next";
  } catch {
    return "next";
  }
})();
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};
const KINDS = new Set<Kind>(["file", "cell", "line", "console"]);

/** What Julix works in: a folder, a hub (`hub`: its id), or nothing (the page shows Start). An example opened in
 *  place (server/examples.ts) is `readOnly`, with `example` when it is known which. */
export type Workspace = {
  kind: "folder" | "hub";
  root: string;
  name: string;
  hub?: string;
  readOnly?: true;
  example?: ExampleInfo;
};

const within = (root: string, p: string) => p === root || p.startsWith(root + path.sep);
const real = (p: string) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
};
/** The CLI for Make a package (server/make.ts): its refusal in its own words, as a 502. */
const cli = (timeout: number) => (args: string[]) =>
  paperboat(args, timeout).catch((e) => {
    throw cliFailed(e);
  });
/** A paperboat command's refusal, in its own words (hubs, examples, packages, settings, the Launcher), as a 502. */
const cliFailed = (e: unknown) =>
  new FolderError(say("julix.msg.paperboat-failed", { error: String((e as Error)?.message ?? e) }), 502);
/** A refusal's body: the words and the catalogue's id, which the page's Learn more opens. */
const refusal = (s: { id: MessageId; title: string }) => ({ error: s.title, id: s.id });
/** The user's documents folder (XDG's, else ~/Documents): where an example's figure is saved by default. */
export const documents = () => process.env.XDG_DOCUMENTS_DIR || path.join(os.homedir(), "Documents");

/** A path the page typed or the shell gave: absolute, `~` the home folder. */
function absolute(p: string): string {
  if (typeof p !== "string" || !p.trim() || p.includes("\0")) throw new FolderError(say("julix.msg.bad-path"));
  const t = p.trim().replace(/^~(?=$|[\\/])/, os.homedir());
  if (!path.isAbsolute(t)) throw new FolderError(say("julix.msg.whole-path"));
  return path.resolve(t);
}

/** `share`: the session's variables go live to every running Simplicial station (the julix command shares; a test
 *  doesn't, so it never reaches a station the machine is running). `eager`: the folder's Julia session starts, warmed
 *  up, as soon as the folder opens (#43; the julix command's; a test's starts with its first run). An example's starts
 *  as a run would (server/session.ts: nothing is written into it). `known`: where the examples are; the folder is
 *  one when $PAPERBOAT_EXAMPLE says so (`paperboat example open` started this server on it, paperboat#85). */
export function serve(
  dir: string | null,
  port = DEFAULT_PORT,
  control = new Control(),
  share: Share | null = null,
  known = new Examples(examples, { id: process.env.PAPERBOAT_EXAMPLE, folder: dir }),
  eager = false,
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
  let sessions: Sessions | null = null;
  const clients = new Set<http.ServerResponse>();
  // who this server is, first on each /events connection (the kit's ServerHello; ServerGone in the page, QA N1)
  const hello = serverHello();
  const emit = (e: Record<string, unknown>) => {
    const s = `data: ${JSON.stringify(e)}\n\n`;
    for (const c of clients) c.write(s);
    // the variables changed (a run ended, a session started or ended): the stations take them as they are now
    if (e.type === "variables") share?.changed(() => (sessions ? sessions.shared() : Promise.resolve([])));
  };

  // the tree follows the files: whoever changed them (this server, another editor, git)
  let pending = new Set<string>(),
    timer: NodeJS.Timeout | undefined;
  const watch = (root: string) =>
    watchTree(root, (rel) => {
      pending.add(rel);
      clearTimeout(timer);
      timer = setTimeout(() => {
        emit({ type: "files", changed: [...pending] });
        pending = new Set();
      }, 120);
    });
  let watcher: { close(): void } | null = null;

  // the workspace, switched at runtime: a new folder is a new Folder, a new Julia session (the old one is
  // released) and a new watcher; null is no workspace (Start). What opens goes first in recent.json.
  const workIn = (root: string | null, hub?: { id: string; name: string }): Workspace | null => {
    const r = root && fs.realpathSync(root);
    if (r !== (folder?.root ?? null)) {
      sessions?.restart(false);
      watcher?.close();
      clearTimeout(timer);
      pending = new Set();
      folder = r ? new Folder(r, { locked: (p) => known.locked(p), scratch: scratchFor, hub: !!hub }) : null;
      try {
        folder?.clearTrash();
      } catch (e) {
        console.error(`julix: trash: ${(e as Error).message}`);
      } // what it no longer keeps
      sessions = folder && new Sessions(folder, control, emit, { eager });
      watcher = folder && watch(folder.root);
      if (eager) sessions?.start(); // Julia starts now, in the background (#43)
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
    emit({ type: "folder" });
    return ws;
  };
  /** The hubs Malachite knows, less the examples' (an example hub opened in place is no hub of the user's). */
  const userHubs = async () => {
    await known.ready;
    return (await hubs()).filter((h) => !known.locked(h.path));
  };
  /** The known hub whose folder holds `p` (or is it). */
  const hubOf = async (p: string) => (await userHubs()).find((h) => !h.missing && within(real(h.path), p));
  /** A folder: a hub when it is one's folder, else a plain folder. Only a folder that can be a hub's (it holds
   *  `.malachite/`, or an old hub's `hub.toml`) waits for the hub list: the CLI takes seconds to answer. */
  const openFolder = async (p: string) => {
    const abs = real(absolute(p));
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory())
      throw new FolderError(say("julix.msg.no-folder", { path: p }), 404);
    await known.ready; // whether it is an example's (read-only) is known before it opens
    const hubLike = fs.existsSync(path.join(abs, ".malachite")) || fs.existsSync(path.join(abs, "hub.toml"));
    const h = hubLike ? (await userHubs()).find((x) => !x.missing && real(x.path) === abs) : undefined;
    return workIn(abs, h);
  };
  /** A file from anywhere: inside the workspace it just opens; from outside, the workspace switches to its
   *  hub (when a known hub holds it) or its folder. Returns its path in the workspace. */
  const openFile = async (p: string) => {
    const abs = real(absolute(p));
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile())
      throw new FolderError(say("julix.msg.no-file", { path: p }), 404);
    if (!folder || !within(folder.root, abs)) {
      const h = await hubOf(abs);
      workIn(h ? h.path : path.dirname(abs), h);
    }
    if (!known.locked(abs)) remember({ kind: "file", path: abs, hub: ws!.hub });
    return { workspace: ws, path: path.relative(folder!.root, abs).split(path.sep).join("/") };
  };
  // a folder given at the start (paperboat app open julix <folder>): a hub when it is one
  const ready = dir
    ? openFolder(dir).catch((e) => {
        console.error(`julix: ${e.message}`);
        return null;
      })
    : Promise.resolve(null);

  const hosts = () => {
    const p = (server.address() as any)?.port;
    return [`127.0.0.1:${p}`, `localhost:${p}`];
  };

  const DEBUG = new Set(["continue", "over", "into", "out", "pause", "stop", "breakpoints", "locals", "eval"]);
  const breakpoints = (v: unknown) =>
    (Array.isArray(v) ? v : [])
      .filter((b) => b && Number.isInteger(b.line) && b.line > 0)
      .map((b) => ({
        line: b.line as number,
        enabled: b.enabled !== false,
        condition: typeof b.condition === "string" ? b.condition : "",
      }));

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    try {
      if (!hosts().includes(req.headers.host ?? ""))
        return send(res, 421, refusal(say("julix.msg.bad-request", { why: "wrong host" })));
      if (req.method !== "GET" && req.headers.origin && !hosts().some((h) => req.headers.origin === `http://${h}`))
        return send(res, 403, refusal(say("julix.msg.bad-request", { why: "wrong origin" })));
      if (!url.pathname.startsWith("/api/") && url.pathname !== "/events") return file(req, res, url.pathname);
      if (url.pathname === "/events") {
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        });
        res.write(": julix\n\n");
        res.write(hello);
        clients.add(res);
        req.on("close", () => clients.delete(res));
        return;
      }
      const q = (k: string) => {
        const v = url.searchParams.get(k);
        if (v === null) throw new FolderError(say("julix.msg.bad-request", { why: `missing ${k}` }));
        return v;
      };
      const body = req.method === "GET" ? {} : await json(req);
      const str = (k: string) => {
        const v = body[k];
        if (typeof v !== "string") throw new FolderError(say("julix.msg.bad-request", { why: `missing ${k}` }));
        return v;
      };
      switch (
        `${req.method} ${url.pathname}` // what works with no workspace (the Start page)
      ) {
        case "GET /api/workspace": {
          await ready;
          return send(res, 200, {
            workspace: ws,
            home: os.homedir(),
            documents: documents(),
            version: VERSION,
            docs: DOCS_VERSION,
            session: sessions?.state ?? "stopped",
            ...(sessions?.error ? { error: sessions.error } : {}),
          });
        }
        case "POST /api/workspace": {
          // { kind: "folder", path } | { kind: "hub", id } | { kind: null }: Close
          if (body.kind === "folder") return send(res, 200, await openFolder(str("path")));
          if (body.kind !== "hub") return send(res, 200, workIn(null));
          const h = (await userHubs()).find((x) => x.id === str("id"));
          if (!h) throw new FolderError(say("julix.msg.hub-unknown"), 404);
          if (h.missing) throw new FolderError(say("julix.msg.hub-missing", { name: h.name, path: h.shown }), 410);
          return send(res, 200, workIn(h.path, h));
        }
        case "POST /api/open":
          return send(res, 200, await openFile(str("path"))); // a file by its whole path (the shell's, or typed)
        case "POST /api/saveas": {
          // { path, text, new? }: a file written by its whole path, then opened (new: never over one)
          const abs = absolute(str("path"));
          await known.ready;
          if (known.locked(abs)) throw exampleLocked(str("path"));
          if (body.new === true && fs.existsSync(abs))
            throw new FolderError(say("julix.msg.exists", { path: str("path") }), 409);
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          const tmp = `${abs}.${process.pid}.tmp`;
          fs.writeFileSync(tmp, str("text"));
          fs.renameSync(tmp, abs);
          return send(res, 200, await openFile(abs));
        }
        case "GET /api/recent": {
          await known.ready;
          return send(res, 200, { version: 1, recent: recent().filter((e) => !known.locked(e.path)) });
        }
        case "POST /api/recent": {
          // a file of the workspace opened in the editor
          if (!folder) throw new FolderError(say("julix.msg.no-folder-open"), 409);
          const abs = folder.resolve(str("path"));
          if (!folder.readOnly && !known.locked(abs)) remember({ kind: "file", path: abs, hub: ws?.hub });
          return send(res, 200, {});
        }
        case "POST /api/recent/clear": {
          forget();
          return send(res, 200, {});
        }
        case "GET /api/settings":
          return send(res, 200, settings());
        // a patch, the keys that changed: `paperboat settings set` merges it under the lock every app's writes share
        // (another app's keys stay; last writer wins per key); the kit's schema checks the values as the page reads them
        case "PUT /api/settings":
          return send(
            res,
            200,
            await paperboat(["settings", "set"], 10_000, JSON.stringify(body)).catch((e) => {
              throw cliFailed(e);
            }),
          );
        case "GET /api/apps":
          return send(res, 200, await installedApps());
        case "GET /api/sessions":
          return send(res, 200, await paperboat(["session", "list"]).catch(() => [])); // what runs now: Switch app… (paperboat-ui#129)   // with the file types each opens (apps.toml opens)
        case "POST /api/apps/open": {
          // a file another app opens: its page on this workspace, at that file (morph mode)
          if (!folder || !ws) throw new FolderError(say("julix.msg.no-folder-open"), 409);
          const app = str("app"),
            abs = folder.resolve(str("path"));
          if (!(await installedApps()).some((a) => a.name === app))
            throw new FolderError(say("julix.msg.app-not-installed", { app }), 409);
          if (!fs.existsSync(abs) || !fs.statSync(abs).isFile())
            throw new FolderError(say("julix.msg.no-file", { path: str("path") }), 404);
          const s = (await paperboat(["app", "open", app, folder.root, "--no-open"], 60_000).catch((e) => {
            throw cliFailed(e);
          })) as { url: string };
          return send(res, 200, {
            url: `${s.url.replace(/\/?$/, "/")}?open=${encodeURIComponent(path.relative(folder.root, abs).split(path.sep).join("/"))}`,
          });
        }
        case "GET /api/config":
          return send(res, 200, readConfigFile()); // julix.toml: the editor settings as kept before settings.json, read once to move them
        case "GET /api/hubs": {
          // with what each holds, for Connect to a hub
          const list = await userHubs();
          return send(
            res,
            200,
            list.map((h) => (h.missing ? h : { ...h, holds: holds(h.path) })),
          );
        }
        case "POST /api/hubs/new": {
          // New hub…: Malachite makes it (paperboat hub new), Julix works in it
          const name = str("name").trim();
          if (!name || /[\\/"]/.test(name)) throw new FolderError(say("julix.msg.hub-name"));
          const made = (await paperboat(["hub", "new", name]).catch((e) => {
            throw cliFailed(e);
          })) as { id: string; path: string };
          return send(res, 200, workIn(made.path, { id: made.id, name }));
        }
        case "POST /api/hubs/malachite": {
          // Open in Malachite: its page on the hub; the page morphs or opens a window as
          // the setting says (the kit's openInApp), never a window the CLI opens (QA of Morph mode, B3; articula#175)
          const h = (await hubs()).find((x) => x.id === str("id") && !x.missing);
          if (!h) throw new FolderError(say("julix.msg.hub-unknown"), 404);
          const s = (await paperboat(["app", "open", "malachite", h.path, "--no-open"], 60_000).catch((e) => {
            throw cliFailed(e);
          })) as { url: string };
          return send(res, 200, { url: s.url });
        }
        case "POST /api/launcher": {
          // Manage runtimes…: the Launcher on Runtimes › julia (paperboat#69); Show in Packages (julix#114)
          const page = body.page === "packages" ? ["--page", "packages"] : ["--page", "runtimes", "--runtime", "julia"];
          await paperboat(["launcher", ...page]).catch((e) => {
            throw cliFailed(e);
          });
          return send(res, 200, {});
        }
        case "POST /api/make/pack": {
          // Save as .pbpkg… (`package pack`): a made package's folder, into a folder
          const from = madeFolder(str("folder")),
            to = str("to");
          for (const f of [from, to])
            if (!path.isAbsolute(f) || !fs.statSync(f, { throwIfNoEntry: false })?.isDirectory())
              throw new FolderError(say("julix.msg.not-a-folder", { path: f }));
          return send(
            res,
            200,
            await paperboat(["package", "pack", from, "--to", to], 5 * 60_000).catch((e) => {
              throw cliFailed(e);
            }),
          );
        }
        case "GET /api/examples":
          return send(res, 200, await known.all()); // Open example: in Ctrl K (paperboat#72)
        case "POST /api/examples/plan": // the offer to install an example's package (paperboat#296): what it adds
          return send(
            res,
            200,
            await packagePlan(str("package")).catch((e) => {
              throw cliFailed(e);
            }),
          );
        case "POST /api/examples/install": {
          // Install and open: the package, then the list again (its examples, their root)
          await installPackage(str("package")).catch((e) => {
            throw cliFailed(e);
          });
          await known.refresh();
          return send(res, 200, await known.all());
        }
        case "POST /api/examples/open": {
          // in place; its Copy goes to `to` (an example's window passes its own on,
          // null: none), else this workspace's folder, if one is open (paperboat#75)
          // (an example open here is no place for one: its Copy then asks where)
          await known.ready;
          const to = !("to" in body)
            ? ws?.readOnly
              ? undefined
              : ws?.root
            : body.to == null
              ? undefined
              : absolute(str("to"));
          if (to && known.locked(to)) throw exampleLocked(to);
          const r = await openExample(str("id"), to).catch((e: Error & { extra?: { install?: unknown } }) => {
            if (e.extra?.install) return { error: e.message, install: e.extra.install }; // a package's you don't have: the page offers it
            throw cliFailed(e);
          });
          return send(res, r && typeof r === "object" && "install" in r ? 409 : 200, r);
        }
        case "POST /api/examples/copy": {
          // the banner's Copy: into `to`, the copy opened in a new window
          const to = absolute(str("to")); // a whole path, so never an option
          await known.ready;
          if (known.locked(to)) throw exampleLocked(str("to")); // a copy goes outside the examples
          return send(
            res,
            200,
            await copyExample(str("id"), to).catch((e) => {
              throw cliFailed(e);
            }),
          );
        }
        case "GET /api/paperboat":
          return send(res, 200, { version: await paperboatVersion() });
        case "GET /api/runtimes": {
          // the runtimes key: this workspace's session, or only whether Julia is there
          if (sessions) return send(res, 200, await sessions.peek());
          const list = await control.call<{ runtimes: { name: string; version: string; modes: string[] }[] }>(
            "runtimes.list",
          );
          return send(res, 200, {
            sessions: [],
            julia: list.runtimes.find((r) => r.name === "julia" && r.modes.includes("session")) ?? null,
          });
        }
      }
      if (!folder || !sessions) throw new FolderError(say("julix.msg.no-folder-open"), 409);
      switch (`${req.method} ${url.pathname}`) {
        case "GET /api/tree":
          return send(res, 200, { files: folder.tree() });
        case "GET /api/file": {
          const text = folder.read(q("path"));
          return send(res, 200, { path: q("path"), text, hash: hashOf(text) });
        }
        case "PUT /api/file": {
          // `base`: the hash the page's text started from; none (Keep mine, Save as): write it whatever is there
          const text = str("text"),
            base = typeof body.base === "string" ? body.base : undefined;
          folder.write(q("path"), text, base);
          return send(res, 200, { hash: hashOf(text) });
        }
        // a new file, folder or copy says what it left (`expect`), so undoing it can tell whether it changed since
        case "POST /api/new": {
          const p = folder.create(str("path"), typeof body.text === "string" ? body.text : "");
          return send(res, 200, { path: p, expect: folder.stamp(p) });
        }
        case "POST /api/mkdir": {
          folder.mkdir(str("path"));
          return send(res, 200, { path: str("path"), expect: folder.stamp(str("path")) });
        }
        case "POST /api/copy": {
          const p = folder.copyIn(str("from"), str("to"));
          return send(res, 200, { path: p, expect: folder.stamp(p) });
        }
        // undo in Files (paperboat-ui#205): checked on disk, a refusal is 404 (gone), 409 (in the way), 410 (not in the
        // trash any more) or 403, and nothing changes; `expect` is the stamp the step left
        case "POST /api/move":
          return send(res, 200, folder.rename(str("from"), str("to"), body.expect as Stamp | undefined));
        case "POST /api/trash":
          return send(res, 200, folder.trash(str("path"), body.expect as Stamp | undefined));
        case "GET /api/trash":
          return send(res, 200, { list: folder.trashed(), keep: folder.keep() });
        case "POST /api/trash/restore":
          return send(res, 200, folder.restore(str("id"), typeof body.to === "string" ? body.to : undefined));
        case "POST /api/trash/delete": {
          folder.purge(str("id"));
          return send(res, 200, {});
        }
        case "POST /api/trash/empty": {
          folder.purge();
          return send(res, 200, {});
        }
        case "POST /api/reveal": {
          // the folder in the OS file manager (this server runs on the user's machine)
          const abs = folder.resolve(str("path")),
            d = fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
          reveal(d); // the kit's: without the session's tag, so its stop leaves the file manager alone
          return send(res, 200, {});
        }
        case "POST /api/run": {
          const kind = str("kind") as Kind;
          if (!KINDS.has(kind))
            throw new FolderError(say("julix.msg.bad-request", { why: "kind is file, cell, line or console" }));
          const source = kind === "console" ? "console" : str("path");
          if (source !== "console") folder.resolve(source); // a path the page names stays in the folder
          const code = kind === "file" && typeof body.code !== "string" ? folder.read(source) : str("code");
          // a debug run: the file's breakpoints go with it (lines, and conditions: Julia code read where it stops)
          const debug =
            body.debug === true && kind !== "console" ? { breakpoints: breakpoints(body.breakpoints) } : undefined;
          return send(res, 200, sessions.run(kind, source, code, Number(body.line ?? 1) || 1, debug));
        }
        case "GET /api/debug":
          return send(res, 200, { paused: sessions.paused ?? null });
        case "POST /api/debug": {
          const command = str("command");
          if (!DEBUG.has(command))
            throw new FolderError(say("julix.msg.bad-request", { why: `command is one of ${[...DEBUG].join(", ")}` }));
          const args: Record<string, unknown> = {};
          if (command === "breakpoints") {
            args.file = str("file");
            args.breakpoints = breakpoints(body.breakpoints);
          }
          if (command === "locals" || command === "eval") args.frame = Number(body.frame);
          if (command === "eval") args.code = str("code");
          return send(res, 200, await sessions.debug(command, args));
        }
        case "POST /api/interrupt":
          return send(res, 200, await sessions.interrupt());
        case "POST /api/restart":
          return send(res, 200, sessions.restart());
        case "POST /api/session/start":
          return send(res, 200, sessions.start()); // Retry, after a session that didn't start
        case "GET /api/variables":
          return send(res, 200, sessions.variables);
        case "GET /api/runs":
          return send(res, 200, sessions.runs);
        case "POST /api/session": {
          // the editor's and console's lint and completion; nothing else reaches the session this way
          const op = str("op");
          if (op !== "lint" && op !== "complete")
            throw new FolderError(say("julix.msg.bad-request", { why: "op is lint or complete" }));
          return send(res, 200, {
            result: await sessions.ask(op, body.args && typeof body.args === "object" ? body.args : {}),
          });
        }
        case "GET /api/values":
          return send(res, 200, await sessions.values(q("name")));
        case "PUT /api/values": {
          // the variable editor: the same name, new numbers
          const v = body.value;
          const ok = (x: unknown) => typeof x === "number" || x === null; // JSON has no Inf or NaN: null stands for NaN
          if (!(ok(v) || (Array.isArray(v) && v.every((r) => ok(r) || (Array.isArray(r) && r.every(ok))))))
            throw new FolderError(say("julix.msg.bad-request", { why: "value is a number, a list or a list of rows" }));
          await sessions.setValues(
            str("name"),
            JSON.parse(JSON.stringify(v), (_k, x) => (x === null ? NaN : x)),
          );
          return send(res, 200, {});
        }
        case "GET /api/help":
          return send(res, 200, await sessions.helpItems(url.searchParams.get("q") ?? ""));
        case "GET /api/help/page":
          return send(res, 200, { html: await sessions.helpPage(q("id")) });
        case "GET /api/figures":
          return send(res, 200, sessions.figures());
        case "GET /api/figure": {
          const p = sessions.figureFile(q("run"), Number(q("n")), url.searchParams.has("thumb"));
          // a figure is the code's output: shown as an image, never run as a page (an SVG can hold script)
          res.writeHead(200, {
            "content-type": TYPES[path.extname(p)],
            "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
            "x-content-type-options": "nosniff",
            "cache-control": "no-store",
          });
          return fs.createReadStream(p).pipe(res);
        }
        case "GET /api/figure/formats":
          return send(res, 200, sessions.formats(q("run"), Number(q("n"))));
        case "POST /api/figure/save": {
          // { run, n, path, png? }: a figure written by Julix (never by Julia), so an example's saves too
          const abs = absolute(str("path")),
            format = path.extname(abs).slice(1).toLowerCase();
          if (format !== "svg" && format !== "png") throw new FolderError(say("julix.msg.figure-ending"));
          await known.ready;
          if (known.locked(abs)) throw exampleLocked(str("path"));
          const run = str("run"),
            n = Number(body.n),
            offered = sessions.formats(run, n);
          if (!offered.formats.includes(format))
            throw new FolderError(
              offered.why && offered.whyId
                ? { id: offered.whyId, title: offered.why }
                : say("julix.msg.figure-formats", { formats: offered.formats.join(" or ").toUpperCase() }),
              409,
            );
          let bytes = await sessions.figureBytes(run, n, format);
          // a JulixPlot figure no longer kept: the PNG the page drew (its canvases), checked to be one
          if (!bytes && format === "png" && typeof body.png === "string") bytes = Buffer.from(body.png, "base64");
          if (!bytes || (format === "png" && bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")) {
            const f = sessions.formats(run, n);
            throw new FolderError(
              f.why && f.whyId ? { id: f.whyId, title: f.why } : say("julix.msg.figure-not-drawn"),
              409,
            );
          }
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          const tmp = `${abs}.${process.pid}.tmp`;
          fs.writeFileSync(tmp, bytes);
          fs.renameSync(tmp, abs);
          return send(res, 200, { path: abs });
        }
        case "POST /api/screenshots": {
          // { files: [{ path, data }] }: Screenshot and annotate's Save (the kit's useScreenshot), base64 bytes into
          // the folder's screenshots/: its images and the scene beside them, all checked before any is written
          const files = Array.isArray(body.files) ? (body.files as { path?: unknown; data?: unknown }[]) : [];
          if (!files.length) throw new FolderError(say("julix.msg.bad-request", { why: "no files" }));
          const into = folder;
          const checked = files.map((f) => {
            const p = typeof f.path === "string" ? f.path : "",
              kind = /^screenshots\/[^/\\]+\.(webp|png|scene\.toml)$/.exec(p)?.[1];
            if (!kind || typeof f.data !== "string")
              throw new FolderError(say("julix.msg.bad-request", { why: `not a screenshot: ${p}` }));
            const bytes = Buffer.from(f.data, "base64");
            const ok =
              kind === "png"
                ? bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
                : kind === "webp"
                  ? bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP"
                  : !bytes.includes(0);
            if (!ok) throw new FolderError(say("julix.msg.bad-request", { why: `not a ${kind}: ${p}` }));
            into.writable(p); // never into an example
            return { p, bytes };
          });
          for (const f of checked) into.writeBytes(f.p, f.bytes);
          return send(res, 200, { paths: checked.map((f) => f.p) });
        }
        case "POST /api/figure/thumb": {
          sessions.saveThumb(str("run"), Number(body.n), str("png"));
          emit({ type: "figures" });
          return send(res, 200, {});
        }
        case "POST /api/figures/remove": {
          sessions.removeFigures(str("run"));
          return send(res, 200, {});
        }
        // Make a package from these… (julix#114; server/make.ts): the files something takes, the dry run (the kit's MakePackage words it), the make, its install
        case "POST /api/make/files": {
          // the chosen ones (a folder: its files), each inside the folder, else refused; none: the folder's (Add files…)
          const asked: string[] | undefined = Array.isArray(body.paths) ? body.paths.map(String) : undefined;
          const flat = (es: ReturnType<Folder["tree"]>): string[] =>
            es.flatMap((e) => (e.kind === "dir" ? flat(e.children ?? []) : [e.path]));
          const chosen = new Set<string>(),
            list: string[] = [];
          for (const p of asked ?? [""]) {
            const abs = folder.resolve(p);
            if (p && !fs.statSync(abs, { throwIfNoEntry: false })?.isDirectory()) {
              chosen.add(p);
              list.push(p);
            } else {
              const all = flat(folder.tree());
              list.push(...(p ? all.filter((f) => f.startsWith(`${p}/`)) : all));
            }
          }
          return send(res, 200, await makeFiles(cli(60_000), list, chosen));
        }
        case "POST /api/make/dry":
        case "POST /api/make": {
          const name = String(body.name ?? ""),
            files: string[] = Array.isArray(body.files) ? body.files.map(String) : [];
          if (!NAME.test(name)) throw new FolderError(say("julix.msg.package-name", { name }));
          if (!files.length) throw new FolderError(say("julix.msg.no-files-to-make"));
          const abs = files.map((f) => folder!.resolve(f));
          const hub = folder.hub ? folder.root : null;
          if (url.pathname === "/api/make/dry") return send(res, 200, await makeDry(cli(60_000), hub, name, abs));
          const licence = String(body.licence ?? "");
          if (!LICENCE.test(licence)) throw new FolderError(say("julix.msg.not-a-licence", { licence }));
          const inHub = body.where === "hub",
            to = typeof body.folder === "string" ? body.folder : "";
          if (inHub && !hub) throw new FolderError(say("julix.msg.not-in-hub"));
          if (!inHub && (!path.isAbsolute(to) || !fs.statSync(to, { throwIfNoEntry: false })?.isDirectory()))
            throw new FolderError(say("julix.msg.which-folder"));
          const made = await make(cli(5 * 60_000), {
            name,
            files: abs,
            licence,
            ...(inHub ? { hub: { root: folder.root, name: ws!.name } } : { folder: to }),
          });
          madeHere.add(real(made.folder));
          return send(res, 200, made);
        }
        case "POST /api/make/install": {
          // Install it for me now: from the hub when it was made in this one
          const from = madeFolder(str("folder"));
          const hub = folder.hub && within(path.join(real(folder.root), "packages"), from) ? folder.root : null; // --hub takes only the hub's packages/
          return send(res, 200, { installed: await installMade(cli(30 * 60_000), from, hub) });
        }
        default:
          return send(res, 404, refusal(say("julix.msg.bad-request", { why: `no ${req.method} ${url.pathname}` })));
      }
    } catch (e) {
      if (e instanceof FolderError) return send(res, e.status, { error: e.message, id: e.id });
      if (e instanceof ControlError) return send(res, 503, { error: e.message, id: e.id });
      if (e instanceof PackageError) return send(res, 422, { error: e.message, id: e.id });
      console.error(e);
      return send(res, 500, { error: String((e as Error).message ?? e) });
    }
  });

  // settings.json changed (another app, the Launcher, another window): every page takes it at once
  const unwatch = watchSettings(() => emit({ type: "settings", settings: settings() }));
  server.listen(port, "127.0.0.1");
  server.on("close", () => {
    unwatch();
    share?.close();
    watcher?.close();
    sessions ? sessions.close() : control.close();
    for (const c of clients) c.end();
  });
  return { server, ready };
}

function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function json(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let s = "";
    req.setEncoding("utf8");
    req.on("data", (d) => {
      s += d;
      if (s.length > 32 << 20) {
        reject(new FolderError(say("julix.msg.bad-request", { why: "too large" }), 413));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        const v = s ? JSON.parse(s) : {};
        resolve(v && typeof v === "object" ? v : {});
      } catch {
        reject(new FolderError(say("julix.msg.bad-request", { why: "bad JSON" })));
      }
    });
    req.on("error", reject);
  });
}

/** The page's files (dist/). The bundle's are named by their content's hash (scripts/build.ts): the browser keeps
 *  them; index.html and the mark's frames it asks again (an ETag answers 304 when they're the same). */
function file(req: http.IncomingMessage, res: http.ServerResponse, p: string) {
  const rel = p === "/" ? "index.html" : decodeURIComponent(p).replace(/^\/+/, "");
  const abs = path.resolve(DIST, rel);
  let st: fs.Stats | undefined;
  try {
    st = abs.startsWith(DIST + path.sep) ? fs.statSync(abs) : undefined;
  } catch {
    /* no such file */
  }
  if (!st?.isFile()) return send(res, 404, refusal(say("julix.msg.file-not-found", { path: rel })));
  // the page's first frame in the user's theme (a picked light or dark; system: the browser's own), before its script
  if (rel === "index.html") {
    const t = settings().theme,
      html = fs.readFileSync(abs, "utf8");
    res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store" });
    return res.end(t === "light" || t === "dark" ? html.replace(/<html\b/, `<html data-theme="${t}"`) : html);
  }
  const etag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
  const hashed = /-[A-Z0-9]{8}\.\w+(\.map)?$/.test(rel);
  const head = {
    "content-type": TYPES[path.extname(abs)] ?? "application/octet-stream",
    etag,
    "cache-control": hashed
      ? "public, max-age=31536000, immutable"
      : rel === "index.html"
        ? "no-cache"
        : "max-age=3600",
  };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, head);
    return res.end();
  }
  res.writeHead(200, head);
  fs.createReadStream(abs).pipe(res);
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
  const { server } = serve(
    dir,
    port,
    undefined,
    new Share(),
    new Examples(examples, { id: example, folder: dir }),
    true,
  );
  server.on("listening", () => console.log(`Julix${dir ? `: ${path.resolve(dir)}` : ""} on http://127.0.0.1:${port}/`));
  server.on("error", (e) => {
    console.error(`julix: ${e.message}`);
    process.exit(1);
  });
  for (const s of ["SIGINT", "SIGTERM"])
    process.on(s, () => {
      server.close();
      process.exit(0);
    });
}
