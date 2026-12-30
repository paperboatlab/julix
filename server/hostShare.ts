// The host's own window while `paperboat share` shares the open hub. A file has one live copy, at the share, which runs
// a server of its own for the others. So this one finds the share (paperboat-collab's share.ts) and leads its own page
// there: the page's live requests, event stream and WebSocket are passed on as `/api/live/…`. Everything else stays
// here. Before and after, the page saves its script in the file as ever.
import http from "node:http";
import type { Duplex } from "node:stream";
import { findShare, passOn, passUpgrade, type RunningShare } from "@paperboatlab/collab/share";
import { socketOnly } from "@paperboatlab/ui/app-server";
import { runtimeDir } from "./control.ts";

/** How often a share is looked for while a page is open. */
const LOOK_MS = 2000;

export class HostShare {
  private share: RunningShare | undefined;
  private count = 0;
  private looking: Promise<void> | undefined;
  /** The sockets of the share's event streams that are passed on to the page. */
  private readonly streams = new Set<Duplex>();
  private readonly timer: NodeJS.Timeout;
  private readonly root: () => string | undefined;
  private readonly told: (share: number) => void;

  /** `root`: the folder of the open hub. `watching`: a page is open. `told`: a share came (its number) or went (0). */
  constructor(root: () => string | undefined, watching: () => boolean, told: (share: number) => void) {
    this.root = root;
    this.told = told;
    this.timer = setInterval(() => void (watching() && this.look()), LOOK_MS).unref();
  }

  /** The share of the open hub as last seen: 0 for none, another number for each one. */
  get now() {
    return this.share ? this.count : 0;
  }

  look(): Promise<void> {
    this.looking ??= this.find().finally(() => {
      this.looking = undefined;
    });
    return this.looking;
  }
  private async find() {
    const root = this.root();
    let found = root === undefined ? undefined : await findShare(runtimeDir(), root);
    if (!found?.live.julix) found = undefined;
    // A share that ends can't be found any more, and goes on till what was typed there is written: its streams end then
    if (!found && this.streams.size && this.share?.root === root) return;
    if (found?.socket === this.share?.socket) return;
    if (this.share) {
      this.share = undefined;
      for (const res of this.streams) res.destroy();
      this.told(0);
    }
    if (found) {
      this.share = found;
      this.told(++this.count);
    }
  }

  private async running(): Promise<RunningShare | undefined> {
    await (this.share ? this.looking : this.look());
    return this.share;
  }

  /** A page's request `/api/live/…`. */
  async handle(req: http.IncomingMessage, res: http.ServerResponse, url: URL) {
    const what = url.pathname.slice("/api/live/".length),
      id = windowOf(url);
    if (req.method === "POST" && /^(join|steps|save|keep|here|leave)$/.test(what))
      return this.pass(req, res, `/julix/${what}`);
    // where the page is, for the list of who is on the hub in any app: the share itself keeps that
    if (req.method === "POST" && what === "workspace") return this.pass(req, res, "/auth/workspace");
    // the event stream comes over a socket (upgrade): a page whose socket was not opened asks here whether to try again
    if (req.method === "GET" && what === "events" && id)
      return (await this.running()) ? void socketOnly(res) : gone(res);
    res.writeHead(404, { "content-type": "application/json" }).end("{}");
  }

  /** A page's request, answered by the share: `to` is the route there. 503 without one. */
  private async pass(req: http.IncomingMessage, res: http.ServerResponse, to: string) {
    const share = await this.running();
    if (share) passOn(share, to, req, res);
    else gone(res);
  }

  /** The page's sockets for its window: `/api/live/socket`, and its event stream, `/api/live/events`. */
  upgrade(req: http.IncomingMessage, socket: Duplex, head: Buffer, url: URL) {
    const id = windowOf(url);
    if (!this.share || !id) return socket.destroy();
    if (url.pathname === "/api/live/events") return void this.events(this.share, req, socket, head, id);
    if (url.pathname !== "/api/live/socket") return socket.destroy();
    passUpgrade(this.share, `/julix/socket?window=${id}`, req, socket, head);
  }

  /** The share's event stream for the window `id`, under the name the host has there. */
  private async events(share: RunningShare, req: http.IncomingMessage, socket: Duplex, head: Buffer, id: string) {
    socket.on("error", () => {});
    const me = await whoAmI(share);
    if (me === undefined || socket.destroyed) return socket.destroy();
    this.streams.add(socket);
    socket.once("close", () => {
      this.streams.delete(socket);
      void this.look(); // the share has ended, or let this stream alone go
    });
    passUpgrade(share, `/julix/events?window=${id}&actor=${encodeURIComponent(me)}`, req, socket, head);
  }

  stop() {
    clearInterval(this.timer);
    for (const res of this.streams) res.destroy();
  }
}

/** The page's own name for its window, as the share takes one. */
function windowOf(url: URL) {
  const id = url.searchParams.get("window") ?? "";
  return /^[a-f0-9-]{36}$/.test(id) ? id : undefined;
}

function gone(res: http.ServerResponse) {
  if (!res.destroyed) res.writeHead(503, { "cache-control": "no-store", "content-type": "application/json" }).end("{}");
}

/** Who the host is in the share: "host", or their person's id once a link has made them one, so it is asked each time.
 *  A share of a Paperboat without people (0.17.0) has nothing to ask, and calls them "host". */
function whoAmI(share: RunningShare): Promise<string | undefined> {
  return new Promise((done) => {
    http
      .get(
        { socketPath: share.socket, path: "/auth/people", agent: false, signal: AbortSignal.timeout(2000) },
        (res) => {
          let text = "";
          res.setEncoding("utf8");
          res.on("data", (some: string) => {
            text += some;
          });
          res.on("error", () => done(undefined));
          res.on("end", () => {
            if (res.statusCode === 404) return done("host");
            try {
              const { me } = JSON.parse(text) as { me?: unknown };
              done(typeof me === "string" ? me : undefined);
            } catch {
              done(undefined);
            }
          });
        },
      )
      .on("error", () => done(undefined));
  });
}
