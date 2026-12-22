// Malachite's hubs (Connect to a hub, New hub…) and the Paperboat Launcher's pages.
import { say } from "../../shared/messages.ts";
import { FolderError } from "../folder.ts";
import { cliFailed, holds, paperboat } from "../hubs.ts";
import type { Ctx, Routes } from "./context.ts";

export const hubRoutes: Routes<Ctx> = {
  // with what each holds, for Connect to a hub
  "GET /api/hubs": async ({ userHubs }) =>
    (await userHubs()).map((h) => (h.missing ? h : { ...h, holds: holds(h.path) })),
  // New hub…: Malachite makes it (paperboat hub new), Julix works in it
  "POST /api/hubs/new": async ({ str, workIn, known }) => {
    const name = str("name").trim();
    if (!name || /[\\/"]/.test(name)) throw new FolderError(say("julix.msg.hub-name"));
    const made = (await paperboat(["hub", "new", name]).catch((e) => {
      throw cliFailed(e);
    })) as { id: string; path: string };
    await known.ready;
    return workIn(made.path, { id: made.id, name }); // a hub when Malachite made it one: its own .paperboat/hub.toml
  },
  // Manage runtimes…: the Launcher on Runtimes › julia (paperboat#69); Show in Packages (julix#114)
  "POST /api/launcher": async ({ body }) => {
    const page = body.page === "packages" ? ["--page", "packages"] : ["--page", "runtimes", "--runtime", "julia"];
    await paperboat(["launcher", ...page]).catch((e) => {
      throw cliFailed(e);
    });
    return {};
  },
};
