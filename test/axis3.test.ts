// client/figure/axis3.ts without a browser: what a 3D axis reports as its view moves (on a real JulixPlot surface,
// test/fixtures/scenes/surface.json), and the angles its foot shows.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import * as THREE from "three";
import { angleText, axis3HomeView, axis3View } from "../client/figure/axis3.ts";
import { axis3CameraFor, type SceneAxis3D, unpackScene } from "../client/figure/scene.ts";

/** The surface figure's 3D axis. */
function surfaceAxis(): SceneAxis3D {
  const json = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "fixtures/scenes/surface.json"), "utf8"));
  const bin = atob(json.buffers ?? "");
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const find = (v: unknown): SceneAxis3D | undefined => {
    if (!v || typeof v !== "object") return undefined;
    if ((v as { kind?: string }).kind === "axis3") return v as SceneAxis3D;
    for (const x of Object.values(v)) {
      const f = find(x);
      if (f) return f;
    }
  };
  const ax = find(unpackScene(json.scene ?? {}, bytes));
  assert.ok(ax, "the surface figure has a 3D axis");
  return ax;
}

test("the foot's angles, in whole degrees", () => {
  assert.equal(angleText(Math.PI / 6, Math.PI / 9), "az 30° · el 20°");
  assert.equal(angleText(-Math.PI / 2, 0), "az -90° · el 0°");
});

test("at home the view is the figure's own and unchanged; Iso, the grid or another camera change it", () => {
  const ax = surfaceAxis(),
    home = axis3CameraFor(ax),
    grid = ax.xgridvisible || ax.ygridvisible || ax.zgridvisible;
  const at = { eye: home.eye, target: home.target };
  const v = axis3View(ax, home, grid, at, home.projection, grid);
  assert.equal(v.modified, false);
  assert.equal(v.patch.index, ax.index);
  // the same angles (the azimuth comes back in (-π, π])
  assert.ok(Math.abs(Math.sin(v.patch.azimuth - ax.azimuth)) < 1e-6 && Math.cos(v.patch.azimuth - ax.azimuth) > 0);
  assert.ok(Math.abs(v.patch.elevation - ax.elevation) < 1e-6);

  const iso = axis3View(ax, home, grid, at, home.projection === "iso" ? "persp" : "iso", grid);
  assert.equal(iso.modified, true);
  assert.equal(axis3View(ax, home, grid, at, "iso", grid).patch.perspectiveness, 0, "Iso: no perspective");
  const persp = axis3View(ax, home, grid, at, "persp", grid).patch.perspectiveness;
  assert.equal(persp, ax.perspectiveness > 0.05 ? ax.perspectiveness : 0.5, "Persp: the figure's own, else 0.5");

  const noGrid = axis3View(ax, home, grid, at, home.projection, !grid);
  assert.equal(noGrid.modified, true);
  assert.deepEqual(
    [noGrid.patch.xgridvisible, noGrid.patch.ygridvisible, noGrid.patch.zgridvisible],
    [!grid, !grid, !grid],
  );

  const moved = {
    eye: [home.eye[0] * 2, home.eye[1] + 3, home.eye[2]] as [number, number, number],
    target: home.target,
  };
  assert.equal(axis3View(ax, home, grid, moved, home.projection, grid).modified, true);
});

test("the reset: the figure's own angles, perspective and grid", () => {
  const ax = surfaceAxis();
  assert.deepEqual(axis3HomeView(ax, true), {
    index: ax.index,
    azimuth: ax.azimuth,
    elevation: ax.elevation,
    perspectiveness: ax.perspectiveness,
    xgridvisible: true,
    ygridvisible: true,
    zgridvisible: true,
  });
});

test("at home the whole box and the numbers on its edges stand in the frame, wide or narrow", () => {
  const surface = surfaceAxis();
  const long: SceneAxis3D = { ...surface, half: [1, 0.2, 0.05] };
  const steep: SceneAxis3D = { ...surface, half: [1, 1, 1], elevation: Math.PI / 2, perspectiveness: 0 };
  for (const ax of [surface, long, { ...long, perspectiveness: 0.5 }, steep])
    for (const aspect of [2, 1, 0.5]) {
      const { eye, fov, projection } = axis3CameraFor(ax, aspect);
      const camera =
        projection === "iso"
          ? new THREE.OrthographicCamera(-aspect, aspect, 1, -1)
          : new THREE.PerspectiveCamera(fov, aspect);
      camera.position.set(...eye);
      camera.lookAt(0, 0, 0);
      // the stage's iso camera is as wide as its perspective one is at the box's middle
      camera.zoom = projection === "iso" ? 1 / (camera.position.length() * Math.tan((fov * Math.PI) / 360)) : 1;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const [hx, hy, hz] = ax.half.map((h) => h + 0.15) as [number, number, number];
      let widest = 0;
      for (const x of [-hx, hx])
        for (const y of [-hz, hz])
          for (const z of [-hy, hy]) {
            const at = new THREE.Vector3(x, y, z).project(camera);
            widest = Math.max(widest, Math.abs(at.x), Math.abs(at.y));
          }
      assert.ok(widest < 1.001, `half ${ax.half}, aspect ${aspect}: a corner at ${widest}`);
      if (aspect < 1) assert.ok(widest > 0.99, `half ${ax.half}, aspect ${aspect}: as near as it can, ${widest}`);
    }
});
