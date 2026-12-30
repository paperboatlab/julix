import { connect as joined, FileTextSession, type Reach } from "@paperboatlab/collab/client";
import type { LiveOptions } from "@paperboatlab/collab/session";
import { eventSocket } from "@paperboatlab/ui/workspace";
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
  // The trash entry that has the file, or that it is nowhere: anybody may rename, move, trash or delete it. The session
  // calls it what the host does, so a new name is taken into it.
  let trash: string | undefined,
    lost = false;
  function file(to?: string, entry?: string, gone = false) {
    const now = connection.session.path;
    if ((to ?? now) === now && entry === trash && gone === lost) return;
    if (to) connection.session.moved(to);
    trash = entry;
    lost = gone;
    for (const listener of listeners) listener();
  }
  const reach: Reach = {
    events: (window, actor) => eventSocket(via.url("events", { ...(actor ? { actor } : {}), window })),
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
          if (answer?.trash) file(undefined, answer.trash);
          else if (answer?.lost) file(undefined, undefined, true);
          // renamed or moved since this page last heard: the next join asks for it by that name
          else if (answer?.at) file(answer.at);
          else if (response.ok) file();
          // deleted from the trash, though its notice never came
          else if (response.status === 404 && trash) file(undefined, undefined, true);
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
      // deleted from the trash for good: the session keeps what was typed for a download
      if (event.type === "live-gone") file(undefined, undefined, true);
      if (event.type !== "file") return false;
      file(event.at as string | undefined, event.trash as string | undefined, event.lost as boolean | undefined);
      return true;
    },
  });
  return {
    ...connection,
    /** The path it was made for. */
    opened: path,
    /** The file's path now. */
    get at() {
      return connection.session.path;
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
