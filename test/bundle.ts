// A page module that imports the kit, loaded in node: bundled with the kit first (the kit ships TypeScript, which node
// doesn't strip under node_modules), every other package left as it is. For fast tests of the page's pure parts.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const ROOT = path.join(import.meta.dirname, "..");

/** `module` (a path from the repository's root, such as "client/state/tabs.ts"), bundled and imported. */
export async function bundled<T>(module: string): Promise<T> {
  const out = path.join(ROOT, "node_modules/.cache/julix-test", `${module.replace(/[/.]/g, "_")}.mjs`);
  await build({
    entryPoints: [path.join(ROOT, module)],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: out,
    plugins: [
      {
        name: "kit-inside",
        setup(b) {
          b.onResolve({ filter: /^[^./]/ }, (a) =>
            a.path.startsWith("@paperboatlab/ui") ? undefined : { external: true },
          );
        },
      },
    ],
    loader: {
      ".css": "empty",
      ".woff2": "empty",
      ".woff": "empty",
      ".ttf": "empty",
      ".webp": "empty",
      ".png": "empty",
    },
    jsx: "automatic",
    logLevel: "silent",
  });
  return (await import(pathToFileURL(out).href)) as T;
}
