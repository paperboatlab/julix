// Save board as…: a Board written as a results file (.pbr) by Paperboat's results service (paperboat docs/pbr/api.md
// 2.3). The page says what is in it (client/board/boardResults.ts), a person says where: a folder of the computer, which
// the service is given for this one file, or in a shared hub a place in the hub.
import fs from "node:fs";
import path from "node:path";
import { hubPath, packageDirs } from "@paperboatlab/collab/hub";
import { type PbrAsk, withPbrFolder } from "@paperboatlab/ui/app-server";
import { checkWritable } from "@paperboatlab/ui/write-server";
import type { BoardResults } from "../shared/boardFile.ts";
import { say } from "../shared/messages.ts";
import { type Folder, FolderError } from "./folder.ts";
import { real, staysIn, within } from "./paths.ts";

/** What of the service's refusals is thrown on as it is: a request the page got wrong. */
type Refused = Error & { status?: number; reason?: string };

/** Writes the file at `file` of the folder `dir`, which is open to the service only meanwhile; nothing of it stays when
 *  it can't be finished, and a file already there is as it was. `readonlyPaths`: what of the folder is never written. */
async function write(dir: string, file: string, results: BoardResults, readonlyPaths?: string[]) {
  const { manifest, sources, tables, signals, parameters, events, log, parts } = results;
  const all = async (ask: PbrAsk) => {
    // a Paperboat before 0.17 takes no source from elsewhere
    const { features = [] } = await ask<{ features?: string[] }>("GET", "hello");
    if (!features.includes("runs")) throw new FolderError(say("julix.msg.results-service"), 502);
    const { id } = await ask<{ id: string }>("POST", "write", { body: { kind: "results", path: file, manifest } });
    const to = (route: string) => `write/${id}/${route}`;
    try {
      for (const s of sources)
        await ask("POST", to("source"), {
          query: { path: s.path, role: "script" },
          body: s.text,
          type: "text/plain",
        }).catch((e: Refused) => {
          // a name no file in a .pbr can have (the released service calls it `invalid`): that script is left out
          if (e.reason !== "path" && e.reason !== "invalid") throw e;
        });
      for (const { table, signals, columns, rows } of tables) {
        await ask("POST", to("results/table"), { body: { table, signals, columns } });
        for (const piece of rows)
          await ask("POST", to("results/rows"), { query: { table: String(table.id) }, body: piece });
      }
      for (const [kind, records] of Object.entries({ parameters, events, log }))
        if (records.length) await ask("POST", to(`results/${kind}`), { body: { rows: records } });
      for (const p of parts)
        await ask("PUT", to("part"), {
          query: { part: p.part, type: "application/json", role: "extension" },
          body: p.text,
          type: "application/json",
        });
      // the signals in the order the Board shows them, whatever table each is in
      await ask("POST", to("finish"), { body: signals.length ? { manifest: { results: { signal: signals } } } : {} });
    } catch (e) {
      await ask("DELETE", `write/${id}`).catch(() => {});
      throw e;
    }
  };
  try {
    await withPbrFolder({ dir, readonlyPaths }, all);
  } catch (e) {
    if (e instanceof FolderError) throw e;
    const { status, message } = e as Refused;
    // it isn't there: not found, not started, or gone meanwhile
    if (status === undefined || status === 503) throw new FolderError(say("julix.msg.results-service"), 502);
    throw notSaved(message, status);
  }
}

const notSaved = (why: string, status?: number) =>
  new FolderError(say("julix.msg.file-not-written", { error: `Couldn't save the Board: ${why}` }), status);

/** Where a file saved at `abs` is: a link there stays a link and its file is saved. */
function placeOf(abs: string) {
  try {
    return fs.realpathSync(abs);
  } catch {
    let dir = path.dirname(abs);
    while (!fs.existsSync(dir)) dir = path.dirname(dir);
    return path.join(real(dir), path.relative(dir, abs));
  }
}

/** Writes the file at the whole path `abs`; one through the open folder `root` stays in it. */
export async function writeBoardAt(root: string, abs: string, results: BoardResults) {
  staysIn(root, abs);
  const at = placeOf(abs);
  checkWritable(at);
  if (within(root, at)) return write(root, path.relative(root, at).split(path.sep).join("/"), results);
  fs.mkdirSync(path.dirname(at), { recursive: true });
  return write(path.dirname(at), path.basename(at), results);
}

/** Writes the file at `file` of a shared hub, its path in it: not a hidden one, none in a hub of its own, in the hub's
 *  packages or in an example. */
export async function writeBoardIn(folder: Folder, file: string, results: BoardResults) {
  let packages: string[];
  try {
    packages = packageDirs(folder.root);
    hubPath(folder.root, file, packages);
  } catch (e) {
    throw notSaved((e as Error).message, 403);
  }
  folder.writable(file);
  return write(folder.root, file, results, [".paperboat", ...packages]);
}

/** `value` as what the page says of a Board's file; the service checks what is in it. */
export function boardResultsOf(value: unknown): BoardResults {
  const b = value as BoardResults | null;
  const lists = b && [b.sources, b.tables, b.signals, b.parameters, b.events, b.log, b.parts];
  const table = (v: unknown) => typeof v === "object" && v !== null && !Array.isArray(v);
  if (!lists || !table(b.manifest) || !lists.every((l) => Array.isArray(l) && l.every(table)))
    throw new FolderError(say("julix.msg.bad-request", { why: "not a Board's results" }));
  return b;
}
