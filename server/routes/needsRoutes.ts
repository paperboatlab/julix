// What the open script needs that isn't installed, and installing it (server/needs.ts).
import { say } from "../../shared/messages.ts";
import { FolderError } from "../folder.ts";
import { type Installs, type Missing, missingPackages, OneAtATime, offerable } from "../needs.ts";
import type { FolderCtx, Routes, SessionCtx } from "./context.ts";

const names = (v: unknown) => {
  if (!Array.isArray(v) || !v.every((n) => typeof n === "string"))
    throw new FolderError(say("julix.msg.bad-request", { why: "missing names" }));
  return v as string[];
};

const lookups = new OneAtATime<Missing>();

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Of the names the script uses: those to offer, and the installs of them that are on their way. A shared hub has this
 *  for its guests too; `installs` is the host's own server's. One lookup runs at a time for each `script` and `window`:
 *  two windows on one script may hold different text, and each is answered for its own. */
export const needsRoutes: Routes<SessionCtx & { installs?: Installs }> = {
  "POST /api/needs": async ({ body, folder, session, installs }) => {
    const want = names(body.names);
    const asker = `${folder.root}\0${text(body.script)}\0${text(body.window)}`;
    const found = await lookups.run(asker, () => missingPackages(folder.root, session, want));
    return { ...found, installs: installs?.state(offerable(want)) ?? {} };
  },
};

/** The host's alone, in their desktop window or signed in to the share: it changes this computer. */
export const installRoutes: Routes<Pick<FolderCtx, "body" | "installs">> = {
  "POST /api/needs/install": async ({ body, installs }) => {
    const want = offerable(names(body.names));
    for (const name of want) installs.add(name);
    return { installs: installs.state(want) };
  },
};
