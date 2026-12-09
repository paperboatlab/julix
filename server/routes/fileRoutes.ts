// The open folder's files: the tree, a file's text and its save, new files and folders, moves, the trash and undo in
// Files, showing a folder in the file manager, and Screenshot and annotate's Save.
import fs from "node:fs";
import path from "node:path";
import { reveal } from "@paperboatlab/ui/app-server";
import type { Stamp } from "@paperboatlab/ui/trash-server";
import { say } from "../../shared/messages.ts";
import { FolderError, hashOf } from "../folder.ts";
import type { FolderCtx, Routes } from "./context.ts";

export const fileRoutes: Routes<FolderCtx> = {
  "GET /api/tree": async ({ folder }) => ({ files: folder.tree() }),
  "GET /api/file": async ({ q, folder }) => {
    const text = folder.read(q("path"));
    return { path: q("path"), text, hash: hashOf(text) };
  },
  // `base`: the hash the page's text started from; none (Keep mine, Save as): write it whatever is there
  "PUT /api/file": async ({ body, q, str, folder }) => {
    const text = str("text"),
      base = typeof body.base === "string" ? body.base : undefined;
    folder.write(q("path"), text, base);
    return { hash: hashOf(text) };
  },
  // a new file, folder or copy says what it left (`expect`), so undoing it can tell whether it changed since
  "POST /api/new": async ({ body, str, folder }) => {
    const p = folder.create(str("path"), typeof body.text === "string" ? body.text : "");
    return { path: p, expect: folder.stamp(p) };
  },
  "POST /api/mkdir": async ({ str, folder }) => {
    folder.mkdir(str("path"));
    return { path: str("path"), expect: folder.stamp(str("path")) };
  },
  "POST /api/copy": async ({ str, folder }) => {
    const p = folder.copyIn(str("from"), str("to"));
    return { path: p, expect: folder.stamp(p) };
  },
  // undo in Files (paperboat-ui#205): checked on disk, a refusal is 404 (gone), 409 (in the way), 410 (not in the
  // trash any more) or 403, and nothing changes; `expect` is the stamp the step left
  "POST /api/move": async ({ body, str, folder }) =>
    folder.rename(str("from"), str("to"), body.expect as Stamp | undefined),
  "POST /api/trash": async ({ body, str, folder }) => folder.trash(str("path"), body.expect as Stamp | undefined),
  "GET /api/trash": async ({ folder }) => ({ list: folder.trashed(), keep: folder.keep() }),
  "POST /api/trash/restore": async ({ body, str, folder }) =>
    folder.restore(str("id"), typeof body.to === "string" ? body.to : undefined),
  "POST /api/trash/delete": async ({ str, folder }) => {
    folder.purge(str("id"));
    return {};
  },
  "POST /api/trash/empty": async ({ folder }) => {
    folder.purge();
    return {};
  },
  // the folder in the OS file manager (this server runs on the user's machine)
  "POST /api/reveal": async ({ str, folder }) => {
    const abs = folder.resolve(str("path")),
      d = fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
    reveal(d); // the kit's: without the session's tag, so its stop leaves the file manager alone
    return {};
  },
  // { files: [{ path, data }] }: Screenshot and annotate's Save (the kit's useScreenshot), base64 bytes into the
  // folder's screenshots/: its images and the scene beside them, all checked before any is written
  "POST /api/screenshots": async ({ body, folder }) => {
    const files = Array.isArray(body.files) ? (body.files as { path?: unknown; data?: unknown }[]) : [];
    if (!files.length) throw new FolderError(say("julix.msg.bad-request", { why: "no files" }));
    const checked = files.map((f) => {
      const p = typeof f.path === "string" ? f.path : "",
        kind = /^screenshots\/[^/\\]+\.(webp|png|scene\.toml)$/.exec(p)?.[1];
      if (!kind || typeof f.data !== "string")
        throw new FolderError(say("julix.msg.bad-request", { why: `not a screenshot: ${p}` }));
      const bytes = Buffer.from(f.data, "base64");
      const ok =
        kind === "png"
          ? bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
          : kind === "webp"
            ? bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP"
            : !bytes.includes(0);
      if (!ok) throw new FolderError(say("julix.msg.bad-request", { why: `not a ${kind}: ${p}` }));
      folder.writable(p); // never into an example
      return { p, bytes };
    });
    for (const f of checked) folder.writeBytes(f.p, f.bytes);
    return { paths: checked.map((f) => f.p) };
  },
};
