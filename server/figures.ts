// A session's figures: each image a run shows, one file in `.julix/figures/<run>/` with the run's record beside it, a
// JulixPlot figure's preview as the page drew it, and what each saves as. A JulixPlot figure is its scene (the page
// draws it); the session keeps a copy of the newest (KEEP) so JulixPlot can draw it as SVG or PNG for Save.
import fs from "node:fs";
import path from "node:path";
import { say, type MessageId } from "../shared/messages.ts";
import { FIGURE, type Figure, type Run } from "../shared/types.ts";
import { FolderError } from "./folder.ts";
import { julia } from "./julia.ts";

// A JulixPlot figure first (drawn by the page, interactive), then images; one file per figure.
const IMAGES = [FIGURE, "image/svg+xml", "image/png"] as const;
const EXT: Record<string, string> = { [FIGURE]: "json", "image/svg+xml": "svg", "image/png": "png" };
const MIME_OF: Record<string, string> = Object.fromEntries(Object.entries(EXT).map(([m, e]) => [e, m]));

/** How many JulixPlot figures a session keeps to save as SVG (the newest; an older one saves as PNG, as drawn). */
export const KEPT = 20;
/** And at most this many bytes of them, together (`Base.summarysize`): a figure of millions of points is a copy of them
 *  each, and the session's memory is limited (4g). One larger than this isn't kept; the oldest go first. */
export const KEPT_BYTES = 512 * 2 ** 20;

/** What a session keeps of its JulixPlot figures, to save one as SVG (or PNG from JulixPlot itself) later: the runtime
 *  sends a figure as its scene (paperboat docs/runtime.md "Figures"), and JulixPlot draws SVG only from the figure.
 *  A display above the runtime's keeps a copy of each JulixPlot figure shown (`deepcopy`, no render) and passes it on;
 *  `keep(ans)` keeps a run's last value. Each copy has the session's count of figures shown (the server counts the
 *  same) and the figure's id, which its scene carries too: a copy is saved only when both match. The newest
 *  ${KEPT} are kept. In Main, so a `clear()` (a fresh namespace) keeps them. Installed after the warm-up, whose
 *  figures aren't counted. */
export const KEEP = julia("keep", { KEPT, KEPT_BYTES });

/** What `Figures` asks of the session: whether one runs, and a kept figure drawn by JulixPlot (its base64 on stdout,
 *  queued after what runs; empty when the session no longer keeps it). */
export type Drawer = {
  up(): boolean;
  draw(seq: number, id: string, format: "svg" | "png"): Promise<string>;
};

export class Figures {
  /** The JulixPlot figures the session keeps (KEEP), by `run/n`: their count among the figures shown, and their id. */
  private kept = new Map<string, { seq: number; id: string }>();
  /** How many JulixPlot figures the session has shown, as JulixKeep counts them. */
  shown = 0;

  private root: string;
  private session: Drawer;

  /** `root`: the folder's `.julix/figures`. */
  constructor(root: string, session: Drawer) {
    this.root = root;
    this.session = session;
  }

  dir(run?: string) {
    return path.join(this.root, ...(run ? [run] : []));
  }

  /** A new session: it keeps none yet. */
  forget() {
    this.kept.clear();
    this.shown = 0;
  }

  /** A run's `n`th figure, from what it displayed: its file, and (a JulixPlot figure) the copy the session kept of it,
   *  `seq` its count when the session gave it (a run's last value), else the next. Its MIME, or none for no image. */
  save(run: string, n: number, data: Record<string, string>, seq?: number) {
    const mime = IMAGES.find((m) => data[m]);
    if (!mime) return undefined;
    const dir = this.dir(run);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, `${n}.${EXT[mime]}`),
      mime === "image/png" ? Buffer.from(data[mime], "base64") : data[mime],
    );
    // shown (display): JulixKeep counted it too; a run's last value: kept after the run (keep(ans)), its count given
    if (mime === FIGURE) this.remember(`${run}/${n}`, seq ?? ++this.shown, data[mime]);
    return mime;
  }

  /** The run's record beside its figures (the list shows where each came from). */
  record(run: Run) {
    fs.writeFileSync(path.join(this.dir(run.id), "run.json"), JSON.stringify({ ...run, outputs: undefined }));
  }

  /** Every figure kept, newest run first. */
  list(): Figure[] {
    const root = this.dir();
    if (!fs.existsSync(root)) return [];
    const out: Figure[] = [];
    for (const id of fs.readdirSync(root).sort().reverse()) {
      let meta: Run;
      try {
        meta = JSON.parse(fs.readFileSync(path.join(root, id, "run.json"), "utf8"));
      } catch {
        continue;
      } // a run still writing, or damaged
      for (const f of fs.readdirSync(path.join(root, id))) {
        const m = /^(\d+)\.(json|svg|png)$/.exec(f);
        if (m)
          out.push({
            run: id,
            n: Number(m[1]),
            mime: MIME_OF[m[2]],
            source: meta.source,
            kind: meta.kind,
            time: meta.started ?? "",
            thumb: fs.existsSync(path.join(root, id, `${m[1]}.thumb.png`)),
          });
      }
    }
    return out.sort((a, b) => (a.run === b.run ? a.n - b.n : a.run < b.run ? 1 : -1));
  }

  file(run: string, n: number, thumb = false): string {
    if (!/^[\w-]+$/.test(run)) throw new Error("bad run");
    if (thumb) {
      const p = path.join(this.dir(run), `${n}.thumb.png`);
      if (fs.existsSync(p)) return p;
      throw new Error("no preview");
    }
    for (const ext of ["json", "svg", "png"]) {
      const p = path.join(this.dir(run), `${n}.${ext}`);
      if (fs.existsSync(p)) return p;
    }
    throw new FolderError(say("julix.msg.figure-unknown"), 404);
  }

  /** A JulixPlot figure's preview, as the page drew it (the runtime sends a scene, never an image). */
  saveThumb(run: string, n: number, png: string) {
    const bytes = Buffer.from(png, "base64");
    if (!/^[\w-]+$/.test(run) || !Number.isInteger(n) || n < 1) throw new Error("bad figure");
    if (bytes.length > 512 << 10 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a")
      throw new Error("a preview is a small PNG");
    if (!fs.existsSync(path.join(this.dir(run), `${n}.json`)))
      throw new FolderError(say("julix.msg.figure-unknown"), 404);
    fs.writeFileSync(path.join(this.dir(run), `${n}.thumb.png`), bytes);
  }

  /** A JulixPlot figure kept to save (KEEP): its count and its id, which its scene carries; the newest KEPT. */
  private remember(key: string, seq: number, json: string) {
    let id = "";
    try {
      id = String(JSON.parse(json)?.scene?.id ?? "");
    } catch {
      /* not kept */
    }
    if (seq < 1 || !id) return;
    this.kept.set(key, { seq, id });
    for (const k of this.kept.keys()) {
      if (this.kept.size <= KEPT) break;
      this.kept.delete(k);
    } // the oldest first
  }

  /** What a figure saves as: an image figure as it came (its SVG or PNG); a JulixPlot figure as SVG or PNG from
   *  JulixPlot while the session keeps it, else PNG only, as the page drew it (`why` says so in one line). */
  formats(run: string, n: number): { formats: ("svg" | "png")[]; why?: string; whyId?: MessageId } {
    const file = this.file(run, n);
    if (file.endsWith(".svg")) return { formats: ["svg"] };
    if (file.endsWith(".png")) return { formats: ["png"] };
    if (this.kept.has(`${run}/${n}`)) return { formats: ["svg", "png"] };
    const why = this.session.up()
      ? say("julix.msg.figure-svg-not-kept", { kept: KEPT, mb: KEPT_BYTES / 2 ** 20 })
      : say("julix.msg.figure-svg-no-session");
    return { formats: ["png"], why: why.title, whyId: why.id };
  }

  /** A figure's bytes in `format`: an image figure's own file; a kept JulixPlot figure drawn by JulixPlot in the session
   *  (queued after what runs); null when neither (a JulixPlot figure no longer kept: the page sends its PNG). */
  async bytes(run: string, n: number, format: "svg" | "png"): Promise<Buffer | null> {
    const file = this.file(run, n);
    if (file.endsWith(`.${format}`)) return fs.readFileSync(file);
    const k = this.kept.get(`${run}/${n}`);
    if (!file.endsWith(".json") || !k || !this.session.up()) return null;
    const out = await this.session.draw(k.seq, k.id, format);
    if (!out) this.kept.delete(`${run}/${n}`); // the session didn't keep it (too large, or dropped for the budget): PNG only now
    return out ? Buffer.from(out, "base64") : null;
  }

  remove(run: string) {
    if (/^[\w-]+$/.test(run)) fs.rmSync(this.dir(run), { recursive: true, force: true });
  }
}
