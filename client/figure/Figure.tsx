// One figure in the figure pane: a JulixPlot figure (application/vnd.paperboat.figure+json) drawn interactively by the
// kit's FigureView; any other display (SVG or PNG from Plots.jl, CairoMakie…) as its image.
import { type FigureScene, readFigure } from "@paperboatlab/ui/figure";
import { FigureBoundary, FigureView } from "@paperboatlab/ui/figure/view";
import { useEffect, useRef, useState } from "react";
import { FIGURE } from "../../shared/types.ts";
import { api, type Figure as FigureRef } from "../api.ts";
import { stagePng, whenDrawn } from "./save.ts";

/** The figure as drawn, small: its canvases composed where they sit, on the figure's own paper. */
function preview(stage: HTMLElement): string | null {
  const w = stage.getBoundingClientRect().width;
  return w ? stagePng(stage, Math.min(1, 216 / w), true) : null;
}

export function Figure({
  f,
  label,
  resetSeq,
  onPreviewed,
}: {
  f: FigureRef;
  label: string;
  resetSeq: number;
  /** Its preview is saved, or it can't be drawn or read. */
  onPreviewed?: () => void;
}) {
  const [scene, setScene] = useState<FigureScene | null>(null);
  const [error, setError] = useState("");
  const key = `${f.run}/${f.n}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the figure's identity (its run, number and mime), not on the object that carries it
  useEffect(() => {
    if (f.mime !== FIGURE) return;
    let live = true;
    setScene(null);
    setError("");
    fetch(api.figure(f))
      .then((r) => r.json())
      .then(
        (j) => live && setScene(readFigure(j)),
        (e) => live && setError(String(e.message ?? e)),
      );
    return () => {
      live = false;
    };
  }, [key, f.mime]);
  // once drawn, the figure leaves its preview for the Figures list
  const stage = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the figure's identity (its run and number), not on the object that carries it
  useEffect(() => {
    if (!scene || f.thumb) return;
    // 1.2 s after the scene arrives, and every second after while nothing is drawn yet (a 3D figure's first WebGL frame
    // can come late on a busy machine): a blank picture kept would stay (julix#154)
    let live = true;
    const t = setTimeout(async () => {
      const png = await whenDrawn(
        () => (stage.current && preview(stage.current)) || null,
        { tries: 15, every: 1000 },
        () => live,
      );
      if (!live) return;
      if (png) await api.saveThumb(f.run, f.n, png).catch(() => {});
      onPreviewed?.();
    }, 1200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [scene, key, f.thumb]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per error; the caller's function is new on each of its renders
  useEffect(() => {
    if (error) onPreviewed?.();
  }, [error]);
  // the hooks above run on every render: an image figure and a JulixPlot one share this pane
  if (f.mime !== FIGURE)
    return (
      <div className="screen">
        <img src={api.figure(f)} alt={label} />
      </div>
    );
  if (error) return <p className="empty-state">This figure couldn't be read: {error}</p>;
  return (
    <div className="figstage" ref={stage}>
      <FigureBoundary key={key}>
        <FigureView figureKey={key} scene={scene} label={label} resetSeq={resetSeq} />
      </FigureBoundary>
    </div>
  );
}

/** The previews of the figures the pane never showed (a run's earlier ones): each is drawn out of sight, one at a
 *  time, for the Figures list. */
export function Previews({ figures }: { figures: FigureRef[] }) {
  // the ones tried: one that can't be drawn or kept (a shared hub's viewer) is not tried again
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const id = (f: FigureRef) => `${f.run}/${f.n}`;
  const next = figures.find((f) => f.mime === FIGURE && !f.thumb && !tried.has(id(f)));
  return next ? (
    <div className="figoffscreen" aria-hidden inert>
      <Figure
        key={id(next)}
        f={next}
        label=""
        resetSeq={0}
        onPreviewed={() => setTried((s) => new Set(s).add(id(next)))}
      />
    </div>
  ) : null;
}
