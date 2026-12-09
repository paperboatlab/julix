// The folder's Julia session: runs, a debug run's steps, interrupt and restart, the variables and their values, the
// editor's lint and completion, and Help.
import { say } from "../../shared/messages.ts";
import type { Kind } from "../../shared/types.ts";
import { FolderError } from "../folder.ts";
import type { FolderCtx, Routes } from "./context.ts";

const KINDS = new Set<Kind>(["file", "cell", "line", "console"]);
const DEBUG = new Set(["continue", "over", "into", "out", "pause", "stop", "breakpoints", "locals", "eval"]);

/** A file's breakpoints as the page sent them: lines, and conditions (Julia code read where it stops). */
const breakpoints = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .filter((b) => b && Number.isInteger(b.line) && b.line > 0)
    .map((b) => ({
      line: b.line as number,
      enabled: b.enabled !== false,
      condition: typeof b.condition === "string" ? b.condition : "",
    }));

export const runRoutes: Routes<FolderCtx> = {
  "POST /api/run": async ({ body, str, folder, sessions }) => {
    const kind = str("kind") as Kind;
    if (!KINDS.has(kind))
      throw new FolderError(say("julix.msg.bad-request", { why: "kind is file, cell, line or console" }));
    const source = kind === "console" ? "console" : str("path");
    if (source !== "console") folder.resolve(source); // a path the page names stays in the folder
    const code = kind === "file" && typeof body.code !== "string" ? folder.read(source) : str("code");
    // a debug run: the file's breakpoints go with it (lines, and conditions: Julia code read where it stops)
    const debug =
      body.debug === true && kind !== "console" ? { breakpoints: breakpoints(body.breakpoints) } : undefined;
    return sessions.run(kind, source, code, Number(body.line ?? 1) || 1, debug);
  },
  "GET /api/debug": async ({ sessions }) => ({ paused: sessions.paused ?? null }),
  "POST /api/debug": async ({ body, str, sessions }) => {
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
    return await sessions.debug(command, args);
  },
  "POST /api/interrupt": async ({ sessions }) => await sessions.interrupt(),
  "POST /api/restart": async ({ sessions }) => sessions.restart(),
  // Retry, after a session that didn't start
  "POST /api/session/start": async ({ sessions }) => sessions.start(),
  "GET /api/variables": async ({ sessions }) => sessions.variables,
  "GET /api/runs": async ({ sessions }) => sessions.runs,
  // the editor's and console's lint and completion; nothing else reaches the session this way
  "POST /api/session": async ({ body, str, sessions }) => {
    const op = str("op");
    if (op !== "lint" && op !== "complete")
      throw new FolderError(say("julix.msg.bad-request", { why: "op is lint or complete" }));
    return { result: await sessions.ask(op, body.args && typeof body.args === "object" ? body.args : {}) };
  },
  "GET /api/values": async ({ q, sessions }) => await sessions.values(q("name")),
  // the variable editor: the same name, new numbers
  "PUT /api/values": async ({ body, str, sessions }) => {
    const v = body.value;
    const ok = (x: unknown) => typeof x === "number" || x === null; // JSON has no Inf or NaN: null stands for NaN
    if (!(ok(v) || (Array.isArray(v) && v.every((r) => ok(r) || (Array.isArray(r) && r.every(ok))))))
      throw new FolderError(say("julix.msg.bad-request", { why: "value is a number, a list or a list of rows" }));
    await sessions.setValues(
      str("name"),
      JSON.parse(JSON.stringify(v), (_k, x) => (x === null ? NaN : x)),
    );
    return {};
  },
  "GET /api/help": async ({ url, sessions }) => await sessions.helpItems(url.searchParams.get("q") ?? ""),
  "GET /api/help/page": async ({ q, sessions }) => ({ html: await sessions.helpPage(q("id")) }),
};
