// Julix's shared variables: the session's variables, live in every running Simplicial station (MATLAB's workspace
// under Simulink's models). What runs is paperboatd's list (paperboat/docs/control.md, "What runs"): Julix keeps a
// WebSocket to each of Simplicial's stations and windows' servers there (paperboat/0) and sends `variables.set` with
// `source: "julix"` after every run. The station shares the list with every page on it, resolves the flow's own
// variables first and Julix's under the names the flow doesn't use, and drops them when this socket closes (Julix
// quits). Nothing is asked of Julia while no station runs.
import fs from "node:fs";
import { Control, socketPath } from "./control.ts";
import type { SharedVariable } from "./session.ts";

const SCAN_MS = 5000;
const LOCAL = /^ws:\/\/(127\.0\.0\.1|\[::1\]|localhost):\d+(\/|$)/;

type Running = { port?: number; state?: string; app?: string; ws_url?: string };

/** The stations and Simplicial servers running now: their WebSocket addresses, from paperboatd's list. None without a
 *  paperboatd, and none is started for the question. A socket another user owns is theirs: never asked. */
export async function stations(socket = socketPath(), uid = process.getuid?.()): Promise<string[]> {
  const control = new Control(socket, false);
  try {
    if (uid !== undefined && fs.statSync(socket).uid !== uid) return [];
    const [hosts, servers] = [
      await control.call<Running[]>("station.list"),
      await control.call<Running[]>("session.list"),
    ];
    const urls = [
      // the engine listens on 127.0.0.1: "localhost" could try ::1 first
      ...hosts.filter((s) => s.state === "running").map((s) => s.ws_url || `ws://127.0.0.1:${s.port}`),
      // a server with no station has its page's variables too (Simplicial's share path)
      ...servers.filter((s) => s.app === "simplicial").map((s) => `ws://127.0.0.1:${s.port}/__paperboat/share`),
    ];
    // only a station on this machine: the list can't send the variables elsewhere
    return [...new Set(urls.filter((u) => LOCAL.test(u)).map((u) => u.replace("//localhost:", "//127.0.0.1:")))];
  } catch {
    return []; // nothing runs, or a paperboatd that keeps no such list
  } finally {
    control.close();
  }
}

export class Share {
  private sockets = new Map<string, WebSocket>();
  private last: SharedVariable[] = [];
  private told = new WeakSet<WebSocket>(); // the stations holding a list from this one
  private read: () => Promise<SharedVariable[]> = async () => [];
  private timer: NodeJS.Timeout;
  private find: () => string[] | Promise<string[]>;
  private closed = false;

  constructor(find: () => string[] | Promise<string[]> = () => stations()) {
    this.find = find;
    this.timer = setInterval(() => void this.scan(), SCAN_MS);
    this.timer.unref();
    void this.scan();
  }

  /** The variables may have changed (a run ended, a session started or ended): `read` gives them as they are. */
  changed(read: () => Promise<SharedVariable[]>) {
    this.read = read;
    if (this.sockets.size) void this.send();
  }

  /** How many stations hear Julix now. */
  get count() {
    return [...this.sockets.values()].filter((w) => w.readyState === WebSocket.OPEN).length;
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    for (const w of this.sockets.values()) w.close();
    this.sockets.clear();
  }

  private async send() {
    const list = await this.read().catch(() => this.last);
    this.last = list;
    const msg = JSON.stringify({ type: "variables.set", source: "julix", variables: list });
    // Every Julix window on the computer connects (a Start page, a fresh session): an empty list goes only to a
    // station this one gave variables, to take them back, so it never clears another window's (julix#44).
    for (const w of this.sockets.values()) {
      if (w.readyState !== WebSocket.OPEN || (!list.length && !this.told.has(w))) continue;
      w.send(msg);
      if (list.length) this.told.add(w);
      else this.told.delete(w);
    }
  }

  private async scan() {
    const found = await this.find();
    if (this.closed) return;
    for (const url of found) {
      if (this.sockets.has(url)) continue;
      let w: WebSocket;
      try {
        w = new WebSocket(url);
      } catch {
        continue;
      }
      this.sockets.set(url, w);
      // a new station gets the variables as they are now (Julia is asked once more: the last run may be newer)
      w.addEventListener("open", () => void this.send());
      w.addEventListener("close", () => {
        if (this.sockets.get(url) === w) this.sockets.delete(url);
      });
      // a failed socket closes itself and fires close; closing it from error failed it again, which fired error
      // again, until the stack ran out and the server died (julix#51)
      // the station's own messages (its hello, catalog, scene) are for pages, not for Julix
    }
  }
}
