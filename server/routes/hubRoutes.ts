// Malachite's hubs and the Paperboat Launcher's pages.
import { cliFailed, paperboat } from "../hubs.ts";
import type { Ctx, Routes } from "./context.ts";

export const hubRoutes: Routes<Ctx> = {
  "GET /api/hubs": async ({ userHubs }) => await userHubs(),
  // Manage runtimes…: the Launcher on Runtimes › julia (paperboat#69); Show in Packages (julix#114)
  "POST /api/launcher": async ({ body }) => {
    const page = body.page === "packages" ? ["--page", "packages"] : ["--page", "runtimes", "--runtime", "julia"];
    await paperboat(["launcher", ...page]).catch((e) => {
      throw cliFailed(e);
    });
    return {};
  },
};
