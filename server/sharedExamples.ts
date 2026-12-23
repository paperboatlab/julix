// A shared hub's page copies an installed example into a folder of the hub. Here the list and one example's files are
// read; Malachite writes them, as it does every file of the hub.
import fs from "node:fs";
import path from "node:path";
import { examples } from "./hubs.ts";
import { FolderError } from "./folder.ts";
import { say } from "../shared/messages.ts";

/** What a build or a run leaves, which `paperboat example copy` leaves behind too. */
const LEFT = new Set(["build", "__pycache__"]);
/** More than any example holds. */
const MAX = 50 * 1024 * 1024;

const installed = async () =>
  (await examples()).flatMap((e) => (e.path && e.source !== "index" ? [{ ...e, path: e.path }] : []));

/** The installed examples, without the host's paths. */
export const sharedExamples = async () =>
  (await installed()).map(({ id, name, app, kind, description }) => ({ id, name, app, kind, description, path: null }));

/** An example's files by their paths in it; hidden ones and links stay behind. */
export async function exampleFiles(id: string) {
  const found = (await installed()).find((e) => e.id === id);
  if (!found) throw new FolderError(say("julix.msg.bad-request", { why: "no such example" }), 404);
  const files: { path: string; data: string }[] = [];
  let size = 0;
  const walk = (dir: string, rel: string) => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (d.name.startsWith(".")) continue;
      const at = path.join(dir, d.name),
        name = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory() && !LEFT.has(d.name)) walk(at, name);
      if (!d.isFile()) continue;
      size += fs.statSync(at).size;
      if (size > MAX) throw new FolderError(say("julix.msg.bad-request", { why: "the example is too large" }), 413);
      files.push({ path: name, data: fs.readFileSync(at).toString("base64") });
    }
  };
  walk(found.path, "");
  return files;
}
