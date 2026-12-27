import { SessionSocket, type Ask, type LiveOptions } from "@paperboatlab/collab/session";
import { FileTextSession } from "@paperboatlab/collab/client";
import type { connectNote } from "./noteLive.ts";

/** Where a page's live requests go. A guest's are beside its page, in the share; the host's go to its own server, which
 *  passes them on (useHostLive.ts). */
export type Via = {
  url(route: string, query?: Record<string, string>): string;
  headers(): Record<string, string>;
  open(options: LiveOptions): FileTextSession;
};
const BESIDE: Via = {
  url: (route, query) => (query ? `${route}?${new URLSearchParams(query)}` : route),
  headers: () => ({}),
  open: (options) => new FileTextSession(options),
};

export function connect(path: string, revoked: () => void, actor?: string, via: Via = BESIDE) {
  let closed = false;
  const id = crypto.randomUUID();
  const events = via.url("events", { ...(actor ? { actor } : {}), window: id });
  let stream = new EventSource(events);
  const online = () => stream.readyState === EventSource.OPEN;
  let detached = false;
  const recovery = new Set<string>();
  const listeners = new Set<() => void>();
  function refresh() {
    for (const listener of listeners) listener();
  }
  // Where the file is now, the trash entry that has it, or that it is nowhere: anybody may rename, move, trash or
  // delete it. The session goes on calling it by the name it joined with.
  let at = path,
    trash: string | undefined,
    lost = false;
  function file(to = path, entry?: string, gone = false) {
    if (to === at && entry === trash && gone === lost) return;
    at = to;
    trash = entry;
    lost = gone;
    refresh();
  }
  // Recovery writes are serial: what a write holds is kept until it lands.
  function remember(text: string | null | undefined) {
    if (text != null && !recovery.has(text)) {
      recovery.add(text);
      refresh();
    }
  }
  const fallback: Ask = async (route, body, keepalive) => {
    if (closed) throw new Error("Session closed");
    if (route === "keep" && typeof body.text === "string") remember(body.text);
    const response = await fetch(via.url(route), {
      method: "POST",
      body: JSON.stringify(body),
      headers: { ...via.headers(), "content-type": "application/json" },
      keepalive,
      signal: AbortSignal.timeout(15000),
    });
    if (!closed && (response.status === 401 || response.status === 403)) revoked();
    const answer = await response.json();
    if (route === "join" && answer?.trash) file(at, answer.trash);
    else if (route === "join" && answer?.lost) file(at, undefined, true);
    else if (route === "join" && response.ok) file(answer?.at);
    if (!closed && response.status === 409 && answer?.missingWindow) {
      disconnect();
      reconnect();
      throw new Error("Rejoining window");
    }
    if (response.ok) {
      if (route === "join") detached = false;
      if (route === "leave") detached = answer?.saved !== false;
      if (
        !closed &&
        route === "keep" &&
        response.status === 200 &&
        answer?.kept === true &&
        typeof body.text === "string" &&
        recovery.delete(body.text)
      )
        refresh();
    }
    return { status: response.status, body: answer };
  };
  const socket = new SessionSocket({
    online,
    fallback,
    connect: () => {
      const url = new URL(via.url("socket", { window: id }), location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      return new WebSocket(url);
    },
    onEvent: (e) => session.event(e),
    recover: () => session.again(),
  });
  const options: LiveOptions = { path, window: id, ask: socket.ask, connected: online, text: "", unkept: remember };
  const session = via.open(options);
  const message = (e: MessageEvent) => {
    const event = JSON.parse(e.data);
    if (event.type === "revoked") return revoked();
    if (event.type === "file") return file(event.at, event.trash, event.lost);
    session.event(event);
  };
  function listen() {
    stream.onmessage = message;
    stream.onerror = () => {
      session.away();
      socket.close();
      if (stream.readyState === EventSource.CLOSED) revoked();
    };
    stream.onopen = () => session.again();
  }
  listen();
  function disconnect() {
    session.away();
    stream.close();
    socket.close();
  }
  function reconnect() {
    if (!closed && stream.readyState === EventSource.CLOSED && navigator.onLine) {
      stream = new EventSource(events);
      listen();
    }
  }
  window.addEventListener("offline", disconnect);
  window.addEventListener("online", reconnect);
  const retry = setInterval(() => {
    if (online() && session.status().away) session.again();
  }, 1500);
  return {
    session,
    socket,
    id,
    recovery,
    /** The file's path now. */
    get at() {
      return at;
    },
    /** This page moved it: it needn't wait to be told. */
    follow: (to: string) => file(to),
    /** The trash entry that has the file, while it is in the trash. */
    get trashed() {
      return trash;
    },
    /** The file is neither in the hub nor in its trash. */
    get lost() {
      return lost;
    },
    // A snapshot can appear or be confirmed without changing the live status.
    subscribe(listener: () => void) {
      listeners.add(listener);
      const off = session.subscribe(listener);
      return () => {
        listeners.delete(listener);
        off();
      };
    },
    async depart() {
      await session.part();
      const status = session.status();
      if (
        detached &&
        !closed &&
        !status.away &&
        !status.off &&
        !status.gone &&
        !session.pending &&
        status.head === "saved"
      ) {
        await session.close();
        return !closed;
      }
      if (!closed) session.show();
      return false;
    },
    close() {
      if (closed) return;
      closed = true;
      clearInterval(retry);
      window.removeEventListener("offline", disconnect);
      window.removeEventListener("online", reconnect);
      stream.close();
      socket.close();
      void session.close(true);
    },
  };
}
/** A shared page's live file: a script here, a note through Malachite (noteLive.ts). */
export type Connection = ReturnType<typeof connect> | ReturnType<typeof connectNote>;
