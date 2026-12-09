// Make a package from these… (julix#114; server/make.ts): Save as .pbpkg… on a package this server made.
import fs from "node:fs";
import path from "node:path";
import { say } from "../../shared/messages.ts";
import { FolderError } from "../folder.ts";
import { cliFailed, paperboat } from "../hubs.ts";
import type { Ctx, Routes } from "./context.ts";

/** What needs no folder open: the made package names its own. */
export const packRoutes: Routes<Ctx> = {
  // Save as .pbpkg… (`package pack`): a made package's folder, into a folder
  "POST /api/make/pack": async ({ str, madeFolder }) => {
    const from = madeFolder(str("folder")),
      to = str("to");
    for (const f of [from, to])
      if (!path.isAbsolute(f) || !fs.statSync(f, { throwIfNoEntry: false })?.isDirectory())
        throw new FolderError(say("julix.msg.not-a-folder", { path: f }));
    return await paperboat(["package", "pack", from, "--to", to], 5 * 60_000).catch((e) => {
      throw cliFailed(e);
    });
  },
};
