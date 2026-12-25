// The folder's Julia session: runs, a debug run's steps, interrupt and restart, the variables and their values, the
// editor's lint and completion, and Help.
import fs from "node:fs";
import { isMesh, meshLine } from "../../shared/meshes.ts";
import { say } from "../../shared/messages.ts";
import { isNum, type Num } from "../../shared/numbers.ts";
import { isSeriesEdit } from "../../shared/series.ts";
import type { Kind } from "../../shared/types.ts";
import { FolderError } from "../folder.ts";
import type { Routes, SessionCtx } from "./context.ts";

const RUN_KINDS = new Set<Kind>(["file", "cell", "line", "console"]);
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

export const runRoutes: Routes<SessionCtx> = {
  "POST /api/run": async ({ body, str, folder, session, permit, by }) => {
    const kind = str("kind") as Kind;
    if (!RUN_KINDS.has(kind))
      throw new FolderError(say("julix.msg.bad-request", { why: "kind is file, cell, line or console" }));
    const source = kind === "console" ? "console" : str("path");
    if (source !== "console") folder.resolve(source); // a path the page names stays in the folder
    const code = kind === "file" && typeof body.code !== "string" ? folder.read(source) : str("code");
    // a debug run: the file's breakpoints go with it (lines, and conditions: Julia code read where it stops)
    const debug =
      body.debug === true && kind !== "console" ? { breakpoints: breakpoints(body.breakpoints) } : undefined;
    return session.run(kind, source, code, Number(body.line ?? 1) || 1, debug, permit, by);
  },
  // a results file (.pbr) of the folder, loaded as a variable of the session
  "POST /api/results/load": async ({ str, folder, session, permit, by }) => {
    const file = str("path");
    folder.resolve(file);
    if (!/\.pbr$/i.test(file)) throw new FolderError(say("julix.msg.bad-request", { why: "path is a .pbr" }));
    return session.loadResults(file, permit, by);
  },
  // a mesh file opened in Files: its figure (`figure`) while the file is as it was when Julia drew it, else the run that
  // draws it (`run`), the one that is on its way if there is one (a double click)
  "POST /api/mesh": async ({ str, folder, session, permit, by }) => {
    const source = str("path");
    if (!isMesh(source))
      throw new FolderError(say("julix.msg.bad-request", { why: "path is a .stl, .obj or .ply file" }));
    const st = fs.statSync(folder.resolve(source), { throwIfNoEntry: false });
    if (!st?.isFile()) throw new FolderError(say("julix.msg.file-not-found", { path: source }), 404);
    const drawn = session.figures.list().find((f) => f.source === source);
    if (drawn && Date.parse(drawn.time) > Math.max(st.mtimeMs, st.ctimeMs))
      return { figure: { run: drawn.run, n: drawn.n } };
    const going = session.runs.find((r) => r.source === source && (r.state === "queued" || r.state === "running"));
    return { run: going ?? session.run("console", source, meshLine(source), 1, undefined, permit, by) };
  },
  "GET /api/debug": async ({ session }) => ({ paused: session.paused ?? null }),
  "POST /api/debug": async ({ body, str, session }) => {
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
    return await session.debug(command, args);
  },
  "POST /api/interrupt": async ({ session }) => await session.interrupt(),
  "POST /api/restart": async ({ session }) => session.restart(true, true),
  // Retry, after a session that didn't start
  "POST /api/session/start": async ({ session }) => session.start(true),
  "GET /api/variables": async ({ session }) => session.variables,
  "GET /api/runs": async ({ session }) => session.runs,
  // the editor's and console's lint and completion; nothing else reaches the session this way
  "POST /api/session": async ({ body, str, session }) => {
    const op = str("op");
    if (op !== "lint" && op !== "complete")
      throw new FolderError(say("julix.msg.bad-request", { why: "op is lint or complete" }));
    return { result: await session.ask(op, body.args && typeof body.args === "object" ? body.args : {}) };
  },
  "GET /api/values": async ({ q, url, session }) =>
    await session.values(q("name"), url.searchParams.has("full"), url.searchParams.get("recorded") ?? undefined),
  "PUT /api/series": async ({ body, str, session, permit }) => {
    if (!isSeriesEdit(body.patch)) throw new FolderError(say("julix.msg.bad-request", { why: "Invalid series edit" }));
    await session.editSeries(str("name"), body.patch, permit);
    return {};
  },
  // the variable editor: the same name, new numbers, each a JSON number or its text where JSON has none ("NaN", "Inf",
  // "-Inf", an integer's digits past 2^53); null, from an older page, is NaN
  "PUT /api/values": async ({ body, str, session, permit }) => {
    const v = body.value;
    const ok = (x: unknown) => isNum(x);
    if (!(ok(v) || (Array.isArray(v) && v.every((r) => ok(r) || (Array.isArray(r) && r.every(ok))))))
      throw new FolderError(say("julix.msg.bad-request", { why: "value is a number, a list or a list of rows" }));
    await session.setValues(str("name"), v as Num | Num[] | Num[][], permit);
    return {};
  },
  "GET /api/help": async ({ url, session }) => await session.helpItems(url.searchParams.get("q") ?? ""),
  "GET /api/help/page": async ({ q, session }) => ({ html: await session.helpPage(q("id")) }),
};
