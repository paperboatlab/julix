// Save (the Figure panel's key): the system's dialog (a whole path typed, in a browser), in the folder opened or,
// for an example, the documents folder; SVG or PNG as the figure offers; Julix's server writes it.
import type { Ask, useToasts } from "@paperboatlab/ui";
import { baseName, type PickSave, tilde } from "@paperboatlab/ui/workspace";
import { say } from "../../shared/messages.ts";
import { FIGURE } from "../../shared/types.ts";
import { api, type Figure, guestMode, type Workspace } from "../api.ts";
import { HELP, toast } from "../help.ts";
import { type FigureFormat, figureStem, saveFolder, saveTarget, stagePng } from "./save.ts";

type Toasts = ReturnType<typeof useToasts>;

/** The page's own drawing of a JulixPlot figure that saves as PNG only (the session no longer keeps it). */
function pageDrawing(f: Figure, format: FigureFormat, formats: FigureFormat[]) {
  const stage =
    f.mime === FIGURE && format === "png" && !formats.includes("svg")
      ? document.querySelector<HTMLElement>(".figp .figstage")
      : null;
  return stage ? (stagePng(stage) ?? undefined) : undefined;
}

// A shared hub's page downloads a figure (a path of the computer is the host's): in the format picked, where it has two.
async function download(f: Figure, ask: (a: Ask) => void, fail: Toasts["fail"]) {
  const { formats } = await api.figureFormats(f.run, f.n);
  const get = async (format: FigureFormat) => {
    const { data } = await api.figureData(f.run, f.n, format, pageDrawing(f, format, formats));
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: format === "svg" ? "image/svg+xml" : "image/png" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${figureStem(f.source, f.n)}.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (formats.length === 1) return get(formats[0]);
  ask({
    title: "Download the figure",
    help: HELP["save-figure"],
    choices: { label: "Format", options: formats.map((v) => ({ value: v, label: v.toUpperCase() })) },
    ok: "Download",
    run: (_, format) => get(format as FigureFormat).catch(fail),
  });
}

export async function saveFigure(
  f: Figure,
  {
    ws,
    documents,
    home,
    pickSave,
    ask,
    show,
    fail,
  }: {
    ws: Workspace | null;
    /** The documents folder, where an example's figure goes. */
    documents: string | undefined;
    home: string | undefined;
    /** Where to save: the system's dialog, or a typed path (the kit's `usePickSave`). */
    pickSave: (o: PickSave) => Promise<string | null>;
    ask: (a: Ask) => void;
    show: Toasts["show"];
    fail: Toasts["fail"];
  },
) {
  try {
    if (guestMode) return await download(f, ask, fail);
    const { formats, why } = await api.figureFormats(f.run, f.n);
    const dir = saveFolder(ws, documents ?? (home ? `${home}/Documents` : ""));
    const suggested = `${dir.replace(/[\\/]+$/, "")}/${figureStem(f.source, f.n)}.${formats[0]}`;
    const write = async (chosen: string) => {
      const t = saveTarget(chosen, formats);
      if ("refused" in t)
        return show(
          toast("julix.msg.figure-format-refused", {
            format: t.refused.toUpperCase(),
            why: why ?? say("julix.msg.figure-formats", { formats: formats.join(" or ").toUpperCase() }).title,
          }),
        );
      const r = await api.saveFigure(f.run, f.n, t.path, pageDrawing(f, t.format, formats));
      show(toast("julix.msg.figure-saved", { name: baseName(r.path), where: why ?? tilde(r.path, home) }));
    };
    const p = await pickSave({
      name: suggested,
      types: formats,
      title: "Save the figure",
      home,
      help: HELP["save-figure"],
    });
    if (p) await write(p);
  } catch (e) {
    fail(e);
  }
}
