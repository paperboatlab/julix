// Save (the Figure panel's key): the system's dialog (a whole path typed, in a browser), in the folder opened or,
// for an example, the documents folder; SVG or PNG as the figure offers; Julix's server writes it.
import type { Ask, useToasts } from "@paperboatlab/ui";
import { baseName, tilde, type shell } from "@paperboatlab/ui/workspace";
import { say } from "../../shared/messages.ts";
import { FIGURE } from "../../shared/types.ts";
import { api, type Figure, type Workspace } from "../api.ts";
import { HELP, toast } from "../help.ts";
import { figureStem, saveFolder, saveTarget, stagePng } from "./save.ts";

type Toasts = ReturnType<typeof useToasts>;

export async function saveFigure(
  f: Figure,
  {
    ws,
    documents,
    home,
    systemDialogs,
    setAsk,
    show,
    fail,
  }: {
    ws: Workspace | null;
    /** The documents folder, where an example's figure goes. */
    documents: string | undefined;
    home: string | undefined;
    systemDialogs: ReturnType<typeof shell>;
    setAsk: (a: Ask | null) => void;
    show: Toasts["show"];
    fail: Toasts["fail"];
  },
) {
  try {
    const { formats, why } = await api.figureFormats(f.run, f.n);
    const dir = saveFolder(ws, documents ?? (home ? `${home}/Documents` : ""));
    const suggested = `${dir.replace(/[\\/]+$/, "")}/${figureStem(f.source, f.n)}.${formats[0]}`;
    const write = async (chosen: string) => {
      const t = saveTarget(home && /^~(\/|$)/.test(chosen) ? home + chosen.slice(1) : chosen, formats);
      if ("refused" in t)
        return show(
          toast("julix.msg.figure-format-refused", {
            format: t.refused.toUpperCase(),
            why: why ?? say("julix.msg.figure-formats", { formats: formats.join(" or ").toUpperCase() }).title,
          }),
        );
      const stage =
        f.mime === FIGURE && t.format === "png" && !formats.includes("svg")
          ? document.querySelector<HTMLElement>(".figp .figstage")
          : null;
      const png = stage ? (stagePng(stage) ?? undefined) : undefined;
      const r = await api.saveFigure(f.run, f.n, t.path, png);
      show(toast("julix.msg.figure-saved", { name: baseName(r.path), where: why ?? tilde(r.path, home) }));
    };
    if (systemDialogs) {
      const p = await systemDialogs.pickSave(suggested, formats, "Save the figure");
      if (p) await write(p);
    } else
      setAsk({
        help: HELP["save-figure"],
        title: "Save the figure",
        label: "Whole path",
        value: tilde(suggested, home),
        ok: "Save",
        run: (p) => {
          write(p).catch(fail);
        },
      });
  } catch (e) {
    fail(e);
  }
}
