// The figures a run made: the list, one figure's file (shown as an image, never run as a page), the formats it saves
// as, its Save, its thumbnail, and taking a figure or a run's figures away (and bringing them back).
import fs from "node:fs";
import path from "node:path";
import { writeWhole } from "@paperboatlab/ui/write-server";
import { say } from "../../shared/messages.ts";
import { exampleLocked, FolderError } from "../folder.ts";
import { absolute, throughLink } from "../paths.ts";
import { TYPES } from "../responses.ts";
import { ANSWERED, type FolderCtx, type Routes, type SessionCtx } from "./context.ts";

/** A figure as `format`, as Julix keeps or draws it; `png`: the page's drawing, for a JulixPlot figure no longer kept.
 *  A format the figure doesn't save as, or one that can't be drawn, is refused. */
async function drawn(
  figures: SessionCtx["session"]["figures"],
  run: string,
  n: number,
  format: "svg" | "png",
  png: unknown,
) {
  const offered = figures.formats(run, n);
  if (!offered.formats.includes(format))
    throw new FolderError(
      offered.why && offered.whyId
        ? { id: offered.whyId, title: offered.why }
        : say("julix.msg.figure-formats", { formats: offered.formats.join(" or ").toUpperCase() }),
      409,
    );
  let bytes = await figures.bytes(run, n, format);
  // a JulixPlot figure no longer kept: the PNG the page drew (its canvases), checked to be one
  if (!bytes && format === "png" && typeof png === "string") bytes = Buffer.from(png, "base64");
  if (!bytes || (format === "png" && bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")) {
    const f = figures.formats(run, n);
    throw new FolderError(f.why && f.whyId ? { id: f.whyId, title: f.why } : say("julix.msg.figure-not-drawn"), 409);
  }
  return bytes;
}

export const figureRoutes: Routes<SessionCtx> = {
  "GET /api/figures": async ({ session }) => session.figures.list(),
  "GET /api/figure": async ({ url, q, res, session }) => {
    const p = session.figures.file(q("run"), Number(q("n")), url.searchParams.has("thumb"));
    // a figure is the code's output: shown as an image, never run as a page (an SVG can hold script)
    res.writeHead(200, {
      "content-type": TYPES[path.extname(p)],
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
    });
    fs.createReadStream(p).pipe(res);
    return ANSWERED;
  },
  "GET /api/figure/formats": async ({ q, session }) => session.figures.formats(q("run"), Number(q("n"))),
  // { run, n, format, png? }: the figure's bytes, for a page that downloads it (a shared hub's)
  "POST /api/figure/download": async ({ body, str, session }) => {
    const format = str("format");
    if (format !== "svg" && format !== "png") throw new FolderError(say("julix.msg.figure-ending"));
    return { data: (await drawn(session.figures, str("run"), Number(body.n), format, body.png)).toString("base64") };
  },
  "POST /api/figure/thumb": async ({ body, str, emit, session }) => {
    session.figures.saveThumb(str("run"), Number(body.n), str("png"));
    emit({ type: "figures" });
    return {};
  },
  // { run, n? }: figure n of the run, or all of its (no n); { token } for `restore`, undefined when there was none
  "POST /api/figures/remove": async ({ body, str, emit, session }) => {
    const token = session.figures.remove(str("run"), body.n === undefined ? undefined : [Number(body.n)]);
    if (token) emit({ type: "figures" });
    return { token };
  },
  // { token }: what a remove took, back
  "POST /api/figures/restore": async ({ str, emit, session }) => {
    const restored = session.figures.restore(str("token"));
    if (restored) emit({ type: "figures" });
    return { restored };
  },
};

/** Save as, to a path of the computer. */
export const figureSaveRoutes: Routes<FolderCtx> = {
  // { run, n, path, png? }: a figure written by Julix (never by Julia), so an example's saves too
  "POST /api/figure/save": async ({ body, str, known, folder, session }) => {
    const abs = absolute(str("path")),
      format = path.extname(abs).slice(1).toLowerCase();
    if (format !== "svg" && format !== "png") throw new FolderError(say("julix.msg.figure-ending"));
    await known.ready;
    if (known.locked(abs)) throw exampleLocked(str("path"));
    const bytes = await drawn(session.figures, str("run"), Number(body.n), format, body.png);
    writeWhole(abs, bytes, throughLink(folder.root, abs));
    return { path: abs };
  },
};
