// What the open script needs that isn't installed, and installing it (server/needs.ts).
import { say } from "../../shared/messages.ts";
import { FolderError } from "../folder.ts";
import { type Installs, missingPackages, offerable } from "../needs.ts";
import type { FolderCtx, Routes, SessionCtx } from "./context.ts";

const names = (v: unknown) => {
  if (!Array.isArray(v) || !v.every((n) => typeof n === "string"))
    throw new FolderError(say("julix.msg.bad-request", { why: "missing names" }));
  return v as string[];
};

/** Of the names the script uses: those to offer, and the installs of them that are on their way. A shared hub has this
 *  for its guests too; `installs` is the host's own server's. */
export const needsRoutes: Routes<SessionCtx & { installs?: Installs }> = {
  "POST /api/needs": async ({ body, folder, session, installs }) => {
    const missing = await missingPackages(folder.root, session, names(body.names));
    return { missing, installs: installs?.state(offerable(body.names)) ?? {} };
  },
};

/** The host's alone: it changes this computer. */
export const installRoutes: Routes<FolderCtx> = {
  "POST /api/needs/install": async ({ body, installs }) => {
    const want = offerable(names(body.names));
    for (const name of want) installs.add(name);
    return { installs: installs.state(want) };
  },
};
