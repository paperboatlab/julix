// Julix's shared variables: the session's variables, live in every running Simplicial station (MATLAB's workspace
// under Simulink's models). A station keeps a record of itself while it runs (`<paperboat's runtime dir>/
// station-<port>.json`, Simplicial's StationManager); Julix keeps a WebSocket to each one (paperboat/0) and sends
// `variables.set` with `source: "julix"` after every run. The station shares the list with every page on it,
// resolves the flow's own variables first and Julix's under the names the flow doesn't use, and drops them when
// this socket closes (Julix quits). Nothing is asked of Julia while no station runs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runtimeDir } from "./control.ts";
import type { SharedVariable } from "./session.ts";

// shortcut: the legacy dir goes the release after Simplicial's next one
const LEGACY = path.join(process.platform === "win32" ? os.tmpdir() : "/tmp", "paperboat-runtime");

/** Where running stations say where they are: paperboat's runtime dir, paperboatd's (simplicial#97), and the beta's
 *  shared /tmp one, which a Simplicial before #97 writes to (and a new one mirrors into for a release). That one only
 *  without a runtime dir of one's own: a test run's Julix must never reach the desktop's Simplicial. And only when
 *  it's this user's: a real dir (not a link) that we own, not other-writable. Group-writable is fine (a beta makes it
 *  0775 under umask 0002): `readOurs` opens each record without following a link and checks its owner on the open
 *  fd, so nobody else can plant one we'd trust. Another user's (whoever ran a beta first) is skipped whole. */
export function records(env = process.env, legacy = LEGACY, uid = process.getuid?.()): string[] {
  const dir = runtimeDir(env);
  return [dir, ...(!env.PAPERBOAT_RUNTIME_DIR && legacy !== dir && ours(legacy, uid) ? [legacy] : [])];
}

function ours(dir: string, uid: number | undefined) {
  try {
    const st = fs.lstatSync(dir);
    return st.isDirectory() && (uid === undefined || (st.uid === uid && (st.mode & 0o002) === 0)); // Windows: the user's temp dir
  } catch {
    return false;
  }
}
const SCAN_MS = 5000;
const LOCAL = /^ws:\/\/(127\.0\.0\.1|\[::1\]|localhost):\d+(\/|$)/;

/** The stations running now: their WebSocket addresses, from this user's records whose process is alive. A record
 *  owned by another user (in the shared /tmp dir), or whose process is another user's, is theirs: never shared with. */
export function stations(dirs = records(), uid = process.getuid?.()): string[] {
  const out: string[] = [];
  for (const dir of dirs) {
    let names: string[];
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const f of names) {
      if (!/^station-\d+\.json$/.test(f)) continue;
      try {
        const r = JSON.parse(readOurs(path.join(dir, f), uid) ?? "") as {
          pid?: number;
          port?: number;
          ws_url?: string;
        };
        if (typeof r.pid !== "number" || !alive(r.pid)) continue;
        // the engine listens on 127.0.0.1: "localhost" could try ::1 first
        const url = typeof r.ws_url === "string" && r.ws_url ? r.ws_url : `ws://127.0.0.1:${r.port}`;
        if (!LOCAL.test(url)) continue; // only a station on this machine: a record can't send the variables elsewhere
        const at = url.replace("//localhost:", "//127.0.0.1:");
        if (!out.includes(at)) out.push(at); // a station's record and its mirror in the /tmp dir
      } catch {
        /* half written, or not ours: the next scan reads it */
      }
    }
  }
  return out;
}

/** A record's text when it is a regular file of this user's, else null: opened without following a link and its
 *  owner read from the open file, so nothing can be swapped in between. */
function readOurs(file: string, uid: number | undefined): string | null {
  // O_NONBLOCK: a FIFO planted there opens at once (and isn't a file) instead of hanging the server
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
  try {
    const st = fs.fstatSync(fd);
    return st.isFile() && (uid === undefined || st.uid === uid) ? fs.readFileSync(fd, "utf8") : null;
  } finally {
    fs.closeSync(fd);
  }
}

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  } // EPERM: another user's process
}

export class Share {
  private sockets = new Map<string, WebSocket>();
  private last: SharedVariable[] = [];
  private told = new WeakSet<WebSocket>(); // the stations holding a list from this one
  private read: () => Promise<SharedVariable[]> = async () => [];
  private timer: NodeJS.Timeout;
  private find: () => string[];

  constructor(find: () => string[] = stations) {
    this.find = find;
    this.timer = setInterval(() => this.scan(), SCAN_MS);
    this.timer.unref();
    this.scan();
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

  private scan() {
    for (const url of this.find()) {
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
