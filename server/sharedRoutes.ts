// What a person in a shared hub may ask of each of the desktop's routes. "hub": the hub's own, for everybody who may
// edit it. "julia": with the host's permission to run code, for the hub's one session. "host": as "julia", and only the
// host, who signs in to the share of their own computer. "closed": done in the host's desktop window alone, or another
// way there (the hub's files are Malachite's). Every desktop route is listed here:
// test/sharedRoutes.test.ts fails while one isn't.
import { boardRoutes, hubSaveRoutes } from "./routes/boardRoutes.ts";
import { type BoardCtx, Router, type Routes, type SessionCtx } from "./routes/context.ts";
import { figureRoutes } from "./routes/figureRoutes.ts";
import { installRoutes, needsRoutes } from "./routes/needsRoutes.ts";
import { runRoutes } from "./routes/runRoutes.ts";
import type { Installs } from "./needs.ts";
import type { ServerEvent } from "../shared/types.ts";

/** The session's events a guest's page is told: not paperboatd's own, nor what the computer's packages do. */
export const TOLD = new Set<ServerEvent["type"]>(["run", "output", "clc", "variables", "debug", "session", "figures"]);
/** The hub's own events, told to every page in it, whether or not its person may run code. */
export const HUB = new Set<ServerEvent["type"]>(["files", "boards", "board-write"]);

export const GUEST: Record<string, "hub" | "julia" | "host" | "closed"> = {
  // runs, the debugger, the Console, variables and Help
  "POST /api/run": "julia",
  "POST /api/results/load": "julia",
  "POST /api/mesh": "julia",
  "GET /api/debug": "julia",
  "POST /api/debug": "julia",
  "POST /api/interrupt": "julia",
  "POST /api/restart": "julia",
  "POST /api/session/start": "julia",
  "POST /api/session": "julia",
  "GET /api/runs": "julia",
  "GET /api/variables": "julia",
  "GET /api/values": "julia",
  "PUT /api/values": "julia",
  "PUT /api/series": "julia",
  "GET /api/help": "julia",
  "GET /api/help/page": "julia",
  // what a script misses; installing it changes the host's computer
  "POST /api/needs": "julia",
  "POST /api/needs/install": "host",
  // the figures of the session's runs; saving one to a path of the computer is the host's (a guest downloads it)
  "GET /api/figures": "julia",
  "GET /api/figure": "julia",
  "GET /api/figure/formats": "julia",
  "POST /api/figure/download": "julia",
  "POST /api/figure/thumb": "julia",
  "POST /api/figures/remove": "julia",
  "POST /api/figures/restore": "julia",
  "POST /api/figure/save": "closed",

  // the hub's files are read in the live copy and changed through Malachite; reveal shows one on the host's screen
  "GET /api/tree": "closed",
  "GET /api/file": "closed",
  "PUT /api/file": "closed",
  "POST /api/new": "closed",
  "POST /api/mkdir": "closed",
  "POST /api/upload": "closed",
  "POST /api/move": "closed",
  "POST /api/copy": "closed",
  "POST /api/saveas": "closed",
  "GET /api/trash": "closed",
  "POST /api/trash": "closed",
  "POST /api/trash/restore": "closed",
  "POST /api/trash/delete": "closed",
  "POST /api/trash/empty": "closed",
  "POST /api/reveal": "closed",

  // the hub's Boards; pinning a run's figure takes it from the session. A guest saves one in the hub (hubSaveRoutes)
  "GET /api/boards": "hub",
  "PUT /api/boards/:file": "hub",
  "DELETE /api/boards/:file": "hub",
  "POST /api/boards/:file/rename": "hub",
  "GET /api/boards/:file/pins/:id": "hub",
  "PUT /api/boards/:file/pins/:id": "hub",
  "DELETE /api/boards/:file/pins/:id": "hub",
  "POST /api/boards/:file/pins/:id/figure": "julia",
  "POST /api/boards/save": "hub",

  // the computer's: packages made or installed on it, its runtimes, apps, hubs, folders and settings
  "POST /api/make": "closed",
  "POST /api/make/dry": "closed",
  "POST /api/make/files": "closed",
  "POST /api/make/install": "closed",
  "POST /api/make/pack": "closed",
  "GET /api/examples": "closed",
  "POST /api/examples/plan": "closed",
  "POST /api/examples/install": "closed",
  "POST /api/examples/copy": "closed",
  "POST /api/examples/open": "closed",
  "GET /api/workspace": "closed",
  "POST /api/workspace": "closed",
  "POST /api/open": "closed",
  "GET /api/hubs": "closed",
  "GET /api/recent": "closed",
  "POST /api/recent": "closed",
  "POST /api/recent/clear": "closed",
  "GET /api/sessions": "closed",
  "GET /api/apps": "closed",
  "POST /api/apps/open": "closed",
  "POST /api/apps/page": "closed",
  "POST /api/apps/reopen": "closed",
  "GET /api/list": "closed",
  "GET /api/config": "closed",
  "GET /api/settings": "closed",
  "PUT /api/settings": "closed",
  "GET /api/runtimes": "closed",
  "GET /api/paperboat": "closed",
  "POST /api/launcher": "closed",
  "POST /api/machine": "closed",
  "POST /api/screenshots": "closed",
};

type GuestCtx = SessionCtx & BoardCtx & { installs: Installs };
const routes: Routes<GuestCtx> = {
  ...runRoutes,
  ...needsRoutes,
  ...installRoutes,
  ...figureRoutes,
  ...boardRoutes,
  ...hubSaveRoutes,
};
const of = (need: "hub" | "julia" | "host") =>
  new Router(Object.fromEntries(Object.entries(routes).filter(([name]) => GUEST[name] === need)));
const hubs = of("hub"),
  julias = of("julia"),
  hosts = of("host");
/** The desktop's handler for a request in a share, where the table opens it. `runs`: only for those who may run code;
 *  `host`: only for the host among them. */
export function guestRoute(method: string, pathname: string) {
  const hub = hubs.find(method, pathname);
  if (hub) return { ...hub, runs: false, host: false };
  const julia = julias.find(method, pathname);
  if (julia) return { ...julia, runs: true, host: false };
  const host = hosts.find(method, pathname);
  return host && { ...host, runs: true, host: true };
}
