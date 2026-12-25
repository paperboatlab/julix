// Mesh files: which files are ones, and the line of Julia that shows one.

/** A mesh file Julia reads (MeshIO's: a GLB isn't one). It opens as the figure of itself, never as text. */
export const isMesh = (p: string) => /\.(stl|obj|ply)$/i.test(p);

/** The line run in the file's own folder. It takes no name in the session but the two packages': a script's own `mesh`
 *  or `load` stays as it is. JSON's escapes are Julia's, but for `$`. */
export const meshLine = (p: string) =>
  `import FileIO, JulixPlot; JulixPlot.mesh(FileIO.load(${JSON.stringify(p.slice(p.lastIndexOf("/") + 1)).replaceAll("$", "\\$")}))`;
