// What the server sends the page: the types of its answers, declared once. The server's modules build these values
// and client/api.ts types its calls with them.
import type { HubPlace } from "@paperboatlab/ui/hub";

/** A file or folder in the workspace's tree. */
export type Entry = {
  path: string;
  name: string;
  kind: "dir" | "file";
  size?: number;
  mtime?: number;
  children?: Entry[];
};

/** An example as a workspace says it: its id and name, and `cache` when it is GitHub's copy in the cache. */
export type ExampleInfo = { id: string; name: string; cache: boolean };

/** What Julix works in: a folder, a hub (`hub`: its id), or nothing (null: the page shows Start). An example opened in
 *  place (server/examples.ts) is `readOnly`, with `example` when it is known which. */
export type Workspace = {
  kind: "folder" | "hub";
  root: string;
  name: string;
  hub?: string;
  readOnly?: true;
  example?: ExampleInfo;
};

/** A hub Malachite knows, as `paperboat hub list` gives it: `path` absolute, `shown` with ~, `missing` when its folder
 *  is gone. */
export type HubInfo = {
  id: string;
  name: string;
  path: string;
  shown: string;
  place: HubPlace;
  missing?: boolean;
  conflicts?: number;
  holds?: string;
};

/** What a run is: a whole file, a cell, a line, or an expression typed in the console. */
export type Kind = "file" | "cell" | "line" | "console";

/** What a run displayed, in order. */
export type Output =
  | { type: "stream"; name: string; text: string }
  | { type: "result"; data: Record<string, string> }
  | { type: "figure"; n: number; mime: string }
  | { type: "error"; error: { type?: string; message: string; traceback?: string } };

/** One run: what ran (`source` a file's path or "console", from `line`), its state and what it displayed. */
export type Run = {
  id: string;
  kind: Kind;
  source: string;
  line: number;
  code: string;
  state: "queued" | "running" | "done" | "failed";
  started?: string;
  ms?: number;
  outputs: Output[];
  runtime?: { name: string; version: string; backend: string };
  debug?: boolean;
};

/** A variable of the session, as the Workspace panel lists it. */
export type Variable = { name: string; type: string; summary: string; size?: number };

/** A numeric variable's values, for its plot in the Workspace panel. */
export type Values =
  | { kind: "scalar"; value: number }
  | { kind: "vector"; values: number[] }
  | { kind: "matrix"; rows: number[][] };

/** A breakpoint in a file (paperboat docs/runtime.md "Debugging"): a line, and Julia code that must be true. */
export type Breakpoint = { line: number; condition?: string; enabled?: boolean };

/** Where a debug run waits: what the runtime said when it stopped (frames innermost first, the top one's locals). */
export type Paused = {
  run: string;
  source: string;
  reason: string;
  line: number;
  frames: { id: number; name: string; line: number }[];
  locals: Variable[];
};

/** A figure a run made: the `n`th of run `run`, kept on disk as `mime`; `thumb`: a small PNG of it is kept too. */
export type Figure = {
  run: string;
  n: number;
  mime: string;
  source: string;
  kind: Kind;
  time: string;
  thumb?: boolean;
};

/** A JulixPlot figure's MIME (paperboat docs/runtime.md "Figures"): JSON the page draws, interactive. */
export const FIGURE = "application/vnd.paperboat.figure+json";

/** A file as Make a package lists it: what takes it (its kind's label), or null (greyed: nothing takes it). */
export type MakeFile = { path: string; takes: string | null; kind: string | null };

/** A make: where it went (`shown`: "Pump study/packages/mytools" in a hub, else the folder). `installed` and `why`
 *  are the page's to fill after the install (null here: Malachite's shape, so the words are the same). */
export type Made = {
  name: string;
  version: string;
  folder: string;
  shown: string;
  installed: number | null;
  why: string | null;
};
