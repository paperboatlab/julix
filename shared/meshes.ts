// Mesh files: which files are ones, and the line of Julia that shows one.

/** A mesh file Julia reads (MeshIO's: a GLB isn't one). It opens as the figure of itself, never as text. */
export const isMesh = (p: string) => /\.(stl|obj|ply)$/i.test(p);

/** The first JulixPlot a mesh's line runs in: `load` came with it. It is the only one of JulixPlot's that Julix calls by
 *  itself and that isn't in every release: `mesh` here, and `render` and `figure_id` for Save (server/julia/keep.jl),
 *  are in 0.1.1. A folder's own environment may pin an older one. */
export const MESH_NEEDS = "0.2.5";

/** The line run in the file's own folder. It takes no name in the session but the package's: a script's own `mesh` or
 *  `load` stays as it is. JSON's escapes are Julia's, but for `$`. `./`: MeshIO 0.5.5 stops at an OBJ that names its
 *  materials when the path has no folder. */
export const meshLine = (p: string) =>
  `import JulixPlot; JulixPlot.mesh(JulixPlot.load(${JSON.stringify(`./${p.slice(p.lastIndexOf("/") + 1)}`).replaceAll("$", "\\$")}))`;
