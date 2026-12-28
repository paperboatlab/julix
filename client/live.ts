import { connect as joined, FileTextSession, type LiveStream, type Reach } from "@paperboatlab/collab/client";
import type { LiveOptions } from "@paperboatlab/collab/session";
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

/** A script's live text (`connect` in @paperboatlab/collab/client), and where its file is now. */
export function connect(path: string, revoked: () => void, actor?: string, via: Via = BESIDE) {
  const listeners = new Set<() => void>();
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
    for (const listener of listeners) listener();
  }
  const reach: Reach = {
    events: (window, actor) =>
      new EventSource(via.url("events", { ...(actor ? { actor } : {}), window })) as LiveStream,
    async post(route, body, init) {
      const response = await fetch(via.url(route), {
        method: "POST",
        body: JSON.stringify(body),
        headers: { ...via.headers(), "content-type": "application/json" },
        ...init,
      });
      if (route !== "join") return response;
      // the answer to a join says where the file is
      return {
        ok: response.ok,
        status: response.status,
        async json() {
          const answer = await response.json();
          if (answer?.trash) file(at, answer.trash);
          else if (answer?.lost) file(at, undefined, true);
          else if (response.ok) file(answer?.at);
          return answer;
        },
      };
    },
    socket(window) {
      const url = new URL(via.url("socket", { window }), location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      return new WebSocket(url);
    },
  };
  const connection = joined({
    path,
    actor,
    revoked,
    reach,
    open: via.open,
    event(event) {
      if (event.type !== "file") return false;
      file(event.at as string | undefined, event.trash as string | undefined, event.lost as boolean | undefined);
      return true;
    },
  });
  return {
    ...connection,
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
    // Also where the file went, which changes no status.
    subscribe(listener: () => void) {
      listeners.add(listener);
      const off = connection.subscribe(listener);
      return () => {
        listeners.delete(listener);
        off();
      };
    },
  };
}
/** A shared page's live file: a script here, a note through Malachite (noteLive.ts). */
export type Connection = ReturnType<typeof connect> | ReturnType<typeof connectNote>;
