// What the tests that drive Julix's server share: the server on a free port with its environment kept inside the
// test's folder, and a JSON call to its API. test/browser.ts adds a browser to it.
import type { Duplex } from "node:stream";
import fs from "node:fs";
import type http from "node:http";
import path from "node:path";
import { rememberStart } from "../server/autostart.ts";
import { Control } from "../server/control.ts";
import type { Examples } from "../server/examples.ts";
import { serve } from "../server/main.ts";
import type { Share } from "../server/share.ts";
import { setEnv } from "./helpers.ts";
import { startService } from "./pbrService.ts";

/** The port a server listens on. */
export const portOf = (server: http.Server) => (server.address() as { port: number }).port;

/** Resolves once `server` listens. */
export const listening = (server: http.Server) => new Promise((r) => server.once("listening", r));

/** A JSON answer: its status and its body (undefined when empty). */
export interface Answer {
  status: number;
  json: any;
}

/** A call to the server at `base` ("http://127.0.0.1:port"): `method` on `route`, `body` sent as JSON. */
export const caller =
  (base: string) =>
  async (method: string, route: string, body?: unknown): Promise<Answer> => {
    const r = await fetch(base.replace(/\/$/, "") + route, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    return { status: r.status, json: text ? JSON.parse(text) : undefined };
  };

export interface ServerOptions {
  /** The test's folder: deleted on close. */
  tmp: string;
  /** PAPERBOAT_HOME: `tmp/home` unless given; false keeps the environment's (the sandbox's, for a real paperboatd). */
  home?: string | false;
  /** XDG_CONFIG_HOME: `tmp/config` unless given; false keeps the environment's. */
  config?: string | false;
  /** PAPERBOAT_BIN, the paperboat CLI the server runs: the environment's unless given. */
  bin?: string;
  /** The paperboatd the server talks to: `tmp/control.sock`, where nothing answers and nothing is started, unless
   *  given; "real" is the environment's own (the sandbox's), started when it isn't running. */
  daemon?: string | "real";
  /** Paperboat's results service answers this server (test/pbrService.ts), on `tmp/run`. */
  results?: boolean;
  /** Any other variable the server reads (undefined: unset), put back on close. */
  env?: Record<string, string | undefined>;
  /** serve's `share` and `known` (the examples), when a test needs its own. */
  share?: Share | null;
  known?: Examples;
  /** serve's `eager`: the folder's session starts as it opens, as the julix command's. */
  eager?: boolean;
  /** A person started Julia in `dir` before, with the package files it holds now: an eager server then starts it as
   *  the folder opens (server/autostart.ts). */
  startedBefore?: boolean;
}

export interface Started {
  server: http.Server;
  /** The page's address, ending in "/". */
  url: string;
  /** A JSON call to this server's API. */
  call: ReturnType<typeof caller>;
  /** Closes the server, puts the environment back and deletes `tmp`. */
  close(): Promise<void>;
}

/** Julix's server on `dir` (null: the Start page), once the folder is open. */
export async function startServer(dir: string | null, o: ServerOptions): Promise<Started> {
  const run = path.join(o.tmp, "run"); // where nothing answers unless `results` says
  const stop = o.results ? await startService(run) : undefined;
  const restore = setEnv({
    ...(o.daemon !== "real" && { PAPERBOAT_RUNTIME_DIR: run }),
    ...(o.home !== false && { PAPERBOAT_HOME: o.home ?? path.join(o.tmp, "home") }),
    ...(o.config !== false && { XDG_CONFIG_HOME: o.config ?? path.join(o.tmp, "config") }),
    ...(o.bin && { PAPERBOAT_BIN: o.bin }),
    ...o.env,
  });
  if (o.startedBefore && dir) rememberStart(fs.realpathSync(dir));
  const control =
    o.daemon === "real" ? new Control() : new Control(o.daemon ?? path.join(o.tmp, "control.sock"), false);
  const { server, ready } = serve(dir, { port: 0, control, share: o.share, known: o.known, eager: o.eager });
  // an event stream's socket is no longer among the connections the server closes
  const upgraded = new Set<Duplex>();
  server.on("upgrade", (_, socket) => upgraded.add(socket));
  await listening(server);
  await ready;
  const url = `http://127.0.0.1:${portOf(server)}/`;
  return {
    server,
    url,
    call: caller(url),
    async close() {
      server.closeAllConnections();
      for (const socket of upgraded) socket.destroy(); // a page's event streams
      await new Promise((r) => server.close(r));
      restore();
      await stop?.();
      fs.rmSync(o.tmp, { recursive: true, force: true });
    },
  };
}
