// Malachite's hubs and the Paperboat Launcher's pages.
import { cliFailed, paperboat } from "../hubs.ts";
import type { Ctx, Routes } from "./context.ts";

export const hubRoutes: Routes<Ctx> = {
  "GET /api/hubs": async ({ userHubs }) => await userHubs(),
  // Manage runtimes…: the Launcher on Runtimes › julia (paperboat#69); Show in Packages (julix#114); on Apps, for one
  // that isn't installed or is too old; Paperboat's own update, where that comes first
  "POST /api/launcher": async ({ body }) => {
    const page =
      body.page === "update"
        ? ["--update"]
        : body.page === "packages" || body.page === "apps"
          ? ["--page", body.page]
          : ["--page", "runtimes", "--runtime", "julia"];
    await paperboat(["launcher", ...page]).catch((e) => {
      throw cliFailed(e);
    });
    return {};
  },
};
