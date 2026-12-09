// What an API route is given and what it answers. Each file in routes/ is a table of `"METHOD /path"` to a handler;
// `serve` (server/main.ts) checks Host and Origin, reads the body, finds the handler and turns what it returns or
// throws into the response.
import type http from "node:http";
import type { HubInfo, ServerEvent, Workspace } from "../../shared/types.ts";
import type { Control } from "../control.ts";
import type { Examples } from "../examples.ts";
import type { Folder } from "../folder.ts";
import type { JuliaSession } from "../session.ts";

/** A route's request, and the server's state it may read or change. */
export type Ctx = {
  /** The JSON body ({} for a GET). */
  // biome-ignore lint/suspicious/noExplicitAny: the page's JSON, checked by each route as it reads it
  body: any;
  url: URL;
  /** A query parameter the route needs: a 400 without it. */
  q: (key: string) => string;
  /** A string the body must hold: a 400 without it. */
  str: (key: string) => string;
  req: http.IncomingMessage;
  res: http.ServerResponse;
  /** `"METHOD /path"`. */
  route: string;
  /** Sends an event to every page on `/events`. */
  emit: (e: ServerEvent) => void;
  control: Control;
  /** Which folders are examples (read-only). */
  known: Examples;
  /** The folder given at the start, open (or failed to). */
  ready: Promise<unknown>;
  /** What Julix works in now: null is the Start page. */
  workspace: () => Workspace | null;
  folder: () => Folder | null;
  session: () => JuliaSession | null;
  /** Works in `root` (null: none, the Start page), a hub when `hub` is given; the old folder's session ends. */
  workIn: (root: string | null, hub?: { id: string; name: string }) => Workspace | null;
  /** A folder by its whole path: a hub when it is one's folder, else a plain folder. */
  openFolder: (p: string) => Promise<Workspace | null>;
  /** A file by its whole path: from outside the workspace, the workspace switches to its hub or folder first. */
  openFile: (p: string) => Promise<{ workspace: Workspace | null; path: string }>;
  /** The hubs Malachite knows, less the examples'. */
  userHubs: () => Promise<HubInfo[]>;
  /** The folders this server's make wrote, by their real path. */
  madeHere: Set<string>;
  /** `p`, by its real path, if this server's make wrote it; a 400 otherwise. */
  madeFolder: (p: string) => string;
};

/** A route that works in the open folder: the folder, its session and the workspace, there. */
export type FolderCtx = Omit<Ctx, "folder" | "session" | "workspace"> & {
  folder: Folder;
  session: JuliaSession;
  ws: Workspace;
};

/** An answer other than 200 OK with JSON. */
export class Reply {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, body: unknown) {
    this.status = status;
    this.body = body;
  }
}
/** What a route returns when it has written the response itself (a figure's bytes). */
export const ANSWERED = Symbol("answered");

/** A route's handler: what it returns is the JSON body of a 200, a `Reply`, or `ANSWERED`. */
export type Handler<C> = (c: C) => Promise<unknown>;
export type Routes<C> = Record<string, Handler<C>>;
