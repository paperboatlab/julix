// A 3D axis's view, as Axis3Cell reports it: the angles its foot shows, and the axis's ViewAxisState for a camera,
// a projection and the grid (or for its home, the reset). Pure, so test/axis3.test.ts runs it without a browser.
import type { SceneCameraState } from "@paperboatlab/ui/stage";
import type { ViewAxisState } from "./FigureView.tsx";
import { cameraToAzEl, isCameraAtHome, type axis3CameraFor, type SceneAxis3D } from "./scene.ts";

export type Projection = "persp" | "iso";
/** A 3D axis's view: its camera's angles, its perspective, its grid. */
export type View3D = Extract<ViewAxisState, { azimuth: number }>;
/** Where the figure put the camera, and its projection (scene.ts axis3CameraFor). */
export type Axis3Home = ReturnType<typeof axis3CameraFor>;

/** "az 30° · el 20°": the angles in the axis's foot. */
export function angleText(azimuth: number, elevation: number): string {
  const deg = (r: number) => `${Math.round((r * 180) / Math.PI)}°`;
  return `az ${deg(azimuth)} · el ${deg(elevation)}`;
}

/** The axis's view as the camera, the projection and the grid leave it, and whether it differs from its home. Iso is
 *  no perspective; Persp keeps the figure's own, or 0.5 when it drew with (about) none. */
export function axis3View(
  ax: SceneAxis3D,
  home: Axis3Home,
  initialGrid: boolean,
  cam: SceneCameraState,
  proj: Projection,
  grid: boolean,
): { patch: View3D; modified: boolean } {
  const { azimuth, elevation } = cameraToAzEl(cam.eye, cam.target);
  return {
    patch: {
      index: ax.index,
      azimuth,
      elevation,
      perspectiveness: proj === "iso" ? 0 : ax.perspectiveness > 0.05 ? ax.perspectiveness : 0.5,
      xgridvisible: grid,
      ygridvisible: grid,
      zgridvisible: grid,
    },
    modified: !isCameraAtHome(cam, home) || proj !== home.projection || grid !== initialGrid,
  };
}

/** The axis's view at its home (the reset): as the figure drew it. */
export function axis3HomeView(ax: SceneAxis3D, initialGrid: boolean): View3D {
  return {
    index: ax.index,
    azimuth: ax.azimuth,
    elevation: ax.elevation,
    perspectiveness: ax.perspectiveness,
    xgridvisible: initialGrid,
    ygridvisible: initialGrid,
    zgridvisible: initialGrid,
  };
}
