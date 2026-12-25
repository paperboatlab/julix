// Mesh files: which files are ones, and the line of Julia that shows one.

/** A mesh file Julia reads (MeshIO's: a GLB isn't one). It opens as the figure of itself, never as text. */
export const isMesh = (p: string) => /\.(stl|obj|ply)$/i.test(p);

/** The line run in the file's own folder. It takes no name in the session but the package's: a script's own `mesh` or
 *  `load` stays as it is. JSON's escapes are Julia's, but for `$`. `./`: MeshIO 0.5.5 stops at an OBJ that names its
 *  materials when the path has no folder. */
export const meshLine = (p: string) =>
  `import JulixPlot; JulixPlot.mesh(JulixPlot.load(${JSON.stringify(`./${p.slice(p.lastIndexOf("/") + 1)}`).replaceAll("$", "\\$")}))`;
