// One figure in the figure pane: a JulixPlot figure (application/vnd.paperboat.figure+json) drawn
// interactively by FigureView; any other display (SVG or PNG from Plots.jl, CairoMakie…) as its image.
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { api, type Figure as FigureRef } from "../api.ts";
import { FigureView } from "./FigureView.tsx";
import { stagePng, whenDrawn } from "./save.ts";
import { unpackScene, type FigureScene } from "./scene.ts";

import { FIGURE } from "../../shared/types.ts";

export { FIGURE };

/** The figure file's JSON: `{scene, buffers}` (paperboat docs/runtime.md "Figures"). */
export function readFigure(json: { scene?: Record<string, unknown>; buffers?: string }): FigureScene {
  const bin = json.buffers ? atob(json.buffers) : "";
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return unpackScene(json.scene ?? {}, bytes);
}

/** The figure as drawn, small: its canvases composed where they sit, on the figure's own paper. */
function preview(stage: HTMLElement): string | null {
  const w = stage.getBoundingClientRect().width;
  return w ? stagePng(stage, Math.min(1, 216 / w), true) : null;
}

/** A figure that throws while it is drawn fails here, alone: the page stays. (A 3D axis without WebGL doesn't throw: the
 *  kit's SceneView says so in its place, and the figure's other axes draw.) */
export class FigureBoundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: "" };
  static getDerivedStateFromError(e: unknown) {
    return { error: String((e as Error)?.message ?? e) };
  }
  render() {
    return this.state.error ? (
      <p className="empty-state">This figure couldn't be drawn: {this.state.error}</p>
    ) : (
      this.props.children
    );
  }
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
