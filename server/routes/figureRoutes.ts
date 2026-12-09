// The figures a run made: the list, one figure's file (shown as an image, never run as a page), the formats it saves
// as, its Save, its thumbnail, and forgetting a run's figures.
import fs from "node:fs";
import path from "node:path";
import { say } from "../../shared/messages.ts";
import { exampleLocked, FolderError } from "../folder.ts";
import { absolute } from "../paths.ts";
import { TYPES } from "../responses.ts";
import { ANSWERED, type FolderCtx, type Routes } from "./context.ts";

export const figureRoutes: Routes<FolderCtx> = {
  "GET /api/figures": async ({ sessions }) => sessions.figures.list(),
  "GET /api/figure": async ({ url, q, res, sessions }) => {
    const p = sessions.figures.file(q("run"), Number(q("n")), url.searchParams.has("thumb"));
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
  "GET /api/figure/formats": async ({ q, sessions }) => sessions.figures.formats(q("run"), Number(q("n"))),
  // { run, n, path, png? }: a figure written by Julix (never by Julia), so an example's saves too
  "POST /api/figure/save": async ({ body, str, known, sessions }) => {
    const abs = absolute(str("path")),
      format = path.extname(abs).slice(1).toLowerCase();
    if (format !== "svg" && format !== "png") throw new FolderError(say("julix.msg.figure-ending"));
    await known.ready;
    if (known.locked(abs)) throw exampleLocked(str("path"));
    const run = str("run"),
      n = Number(body.n),
      offered = sessions.figures.formats(run, n);
    if (!offered.formats.includes(format))
      throw new FolderError(
        offered.why && offered.whyId
          ? { id: offered.whyId, title: offered.why }
          : say("julix.msg.figure-formats", { formats: offered.formats.join(" or ").toUpperCase() }),
        409,
      );
    let bytes = await sessions.figures.bytes(run, n, format);
    // a JulixPlot figure no longer kept: the PNG the page drew (its canvases), checked to be one
    if (!bytes && format === "png" && typeof body.png === "string") bytes = Buffer.from(body.png, "base64");
    if (!bytes || (format === "png" && bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")) {
      const f = sessions.figures.formats(run, n);
      throw new FolderError(f.why && f.whyId ? { id: f.whyId, title: f.why } : say("julix.msg.figure-not-drawn"), 409);
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    const tmp = `${abs}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, bytes);
    fs.renameSync(tmp, abs);
    return { path: abs };
  },
  "POST /api/figure/thumb": async ({ body, str, emit, sessions }) => {
    sessions.figures.saveThumb(str("run"), Number(body.n), str("png"));
    emit({ type: "figures" });
    return {};
  },
  "POST /api/figures/remove": async ({ str, sessions }) => {
    sessions.figures.remove(str("run"));
    return {};
  },
};
