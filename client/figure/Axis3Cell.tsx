// One 3D axis of a figure, on the stage (the kit's SceneView): orbit, zoom, pan, the view cube, Persp or Iso, the grid,
// a picked point's coordinates, and the reset; each change of view goes out as the axis's ViewAxisState.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatCoord, paperClass, TexText } from "@paperboatlab/ui/plot";
import { SceneView, type SceneCameraState, type ScenePlotPick } from "@paperboatlab/ui/stage";
import type { ViewAxisState } from "./FigureView.tsx";
import {
  axis3CameraFor,
  axis3ToSceneData,
  cameraToAzEl,
  isCameraAtHome,
  sceneYUpToXYZ,
  type SceneAxis3D,
} from "./scene.ts";

/** A CSS colour laid over `under`, as the one opaque hex three.js reads (the dark paper's grid has alpha). */
function opaque(color: string, under: string): string {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", {
    willReadFrequently: true,
  })!;
  g.fillStyle = under;
  g.fillRect(0, 0, 1, 1);
  g.fillStyle = color;
  g.fillRect(0, 0, 1, 1);
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
  return `#${((1 << 24) | (r << 16) | (gr << 8) | b).toString(16).slice(1)}`;
}

export function Axis3Cell({
  ax,
  background,
  globalResetKey,
  onAxisViewChange,
}: {
  ax: SceneAxis3D;
  background: string;
  globalResetKey: number;
  onAxisViewChange: (patches: ViewAxisState[], modified: boolean) => void;
}) {
  const homeCam = useMemo(() => axis3CameraFor(ax), [ax]);
  const initialGrid = ax.xgridvisible || ax.ygridvisible || ax.zgridvisible;
  const [projection, setProjection] = useState<"persp" | "iso">(homeCam.projection);
  const [grid, setGrid] = useState(initialGrid);
  const [localReset, setLocalReset] = useState(0);
  const [picked3d, setPicked3d] = useState<{ scene: [number, number, number]; data: [number, number, number] } | null>(
    null,
  );
  const angleTextRef = useRef<HTMLSpanElement>(null);
  const lastCamRef = useRef<SceneCameraState>({ eye: homeCam.eye, target: homeCam.target });

  useEffect(() => {
    setProjection(homeCam.projection);
    setGrid(initialGrid);
    setPicked3d(null);
    lastCamRef.current = { eye: homeCam.eye, target: homeCam.target };
    if (angleTextRef.current) {
      const deg = (r: number) => `${Math.round((r * 180) / Math.PI)}°`;
      angleTextRef.current.textContent = `az ${deg(ax.azimuth)} · el ${deg(ax.elevation)}`;
    }
  }, [ax.azimuth, ax.elevation, globalResetKey, homeCam, initialGrid, localReset]);

  const bgColor = ax.backgroundcolor !== "transparent" ? ax.backgroundcolor : background;
  const stageBg = bgColor !== "transparent" ? bgColor : "#ffffff";
  // the axis's ink and grid are its paper's (--paper-ink, --paper-grid under .pb-paper-*), as Plot2D's
  const stageRef = useRef<HTMLDivElement>(null);
  const [paper, setPaper] = useState<{ ink: string; grid: string } | null>(null);
  useLayoutEffect(() => {
    const css = getComputedStyle(stageRef.current!);
    setPaper({
      ink: css.getPropertyValue("--paper-ink").trim(),
      grid: opaque(css.getPropertyValue("--paper-grid").trim(), stageBg),
    });
  }, [stageBg]);
  const sceneData = useMemo(() => paper && axis3ToSceneData(ax, grid, paper), [ax, grid, paper]);
  const viewSpec = useMemo(
    () => ({
      mode: "3d" as const,
      camera: { fov: homeCam.fov, eye: homeCam.eye, target: homeCam.target },
    }),
    [homeCam],
  );

  const emitState = useCallback(
    (cam: SceneCameraState, proj: "persp" | "iso", grd: boolean) => {
      const { azimuth, elevation } = cameraToAzEl(cam.eye, cam.target);
      const modified = !isCameraAtHome(cam, homeCam) || proj !== homeCam.projection || grd !== initialGrid;
      onAxisViewChange(
        [
          {
            index: ax.index,
            azimuth,
            elevation,
            perspectiveness: proj === "iso" ? 0 : ax.perspectiveness > 0.05 ? ax.perspectiveness : 0.5,
            xgridvisible: grd,
            ygridvisible: grd,
            zgridvisible: grd,
          },
        ],
        modified,
      );
    },
    [ax.index, ax.perspectiveness, homeCam, initialGrid, onAxisViewChange],
  );

  const handleCameraChange = useCallback(
    (cam: SceneCameraState) => {
      lastCamRef.current = cam;
      if (angleTextRef.current) {
        const { azimuth, elevation } = cameraToAzEl(cam.eye, cam.target);
        const deg = (r: number) => `${Math.round((r * 180) / Math.PI)}°`;
        angleTextRef.current.textContent = `az ${deg(azimuth)} · el ${deg(elevation)}`;
      }
      emitState(cam, projection, grid);
    },
    [emitState, grid, projection],
  );

  const toggleProj = () => {
    const next = projection === "persp" ? "iso" : "persp";
    setProjection(next);
    emitState(lastCamRef.current, next, grid);
  };
  const toggleGrid = () => {
    const next = !grid;
    setGrid(next);
    emitState(lastCamRef.current, projection, next);
  };
  const reset3d = () => {
    setPicked3d(null);
    setLocalReset((n) => n + 1);
    onAxisViewChange(
      [
        {
          index: ax.index,
          azimuth: ax.azimuth,
          elevation: ax.elevation,
          perspectiveness: ax.perspectiveness,
          xgridvisible: initialGrid,
          ygridvisible: initialGrid,
          zgridvisible: initialGrid,
        },
      ],
      false,
    );
  };
  const handlePlotPick = useCallback(
    (pick: ScenePlotPick | null) => {
      if (!pick) {
        setPicked3d(null);
        return;
      }
      setPicked3d({
        scene: pick.point,
        data: sceneYUpToXYZ(pick.point, ax.limits, ax.half),
      });
    },
    [ax.limits, ax.half],
  );

  return (
    <div className="fig-ax3-cell">
      {ax.title ? (
        <div className="fig-ax3-title">
          <TexText text={ax.title} />
        </div>
      ) : null}
      <div ref={stageRef} className={`fig-ax3-stage ${paperClass(stageBg)}`}>
        {sceneData && (
          <div className="scene-wrap">
            <SceneView
              key={`${ax.index}:${globalResetKey}:${localReset}`}
              entities={{}}
              view={viewSpec}
              grid={grid}
              projection={projection}
              cube="compact"
              floorGrid={false}
              axes={false}
              background={stageBg}
              labels={sceneData.labels}
              plots={sceneData.layers}
              pickedPoint={picked3d?.scene ?? null}
              onCameraChange={handleCameraChange}
              onPlotPick={handlePlotPick}
            />
          </div>
        )}
      </div>
      <div className="pb-plot2d-foot fig-ax3-foot">
        <div className="fig-ax3-tools">
          <button
            type="button"
            className={`pb-plot2d-btn${projection === "iso" ? " on" : ""}`}
            onClick={toggleProj}
            title="Toggle perspective / orthographic projection"
          >
            {projection === "iso" ? "Iso" : "Persp"}
          </button>
          <button
            type="button"
            className={`pb-plot2d-btn${grid ? " on" : ""}`}
            onClick={toggleGrid}
            title="Toggle 3D grid lines"
          >
            Grid
          </button>
          <button type="button" className="pb-plot2d-btn" onClick={reset3d} title="Reset 3D camera">
            ⌂
          </button>
        </div>
        <div className={`pb-plot2d-readout${picked3d ? " pinned" : ""}`}>
          {picked3d ? (
            <span className="fig-ax3-pick">
              <i className="pb-plot2d-pin-dot" aria-hidden />
              <span>x={formatCoord(picked3d.data[0])}</span>
              <span>y={formatCoord(picked3d.data[1])}</span>
              <span>z={formatCoord(picked3d.data[2])}</span>
              <button
                type="button"
                className="pb-plot2d-pin-clear"
                title="Clear picked 3D point"
                aria-label="Clear picked 3D point"
                onClick={() => setPicked3d(null)}
              >
                ×
              </button>
            </span>
          ) : null}
          <span className="fig-ax3-angles" ref={angleTextRef} hidden={Boolean(picked3d)} />
          <span className="pb-plot2d-help-tag" aria-label="3D controls help">
            ?
          </span>
        </div>
        <div className="pb-plot2d-help" role="note">
          drag orbit · wheel zoom · right-drag pan · click pick · cube snap
        </div>
      </div>
    </div>
  );
}
