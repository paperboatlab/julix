// The app mark (QA of the top bar, J1): the kit's AppMark finds its frames beside the code it is in (`./marks/…` from
// import.meta.url), and the build copies them to dist/marks/julix. Since the bundle was split (#171), that code can be
// a chunk: wherever it lands, its frames must be beside it, or the bar and the welcome page show a broken image.
// Needs the built page (npm run build); skipped without it.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

const dist = path.join(process.cwd(), "dist");
const built = fs.existsSync(path.join(dist, "index.html"));

test("every bundle file that loads the mark's frames has them beside it", {
  skip: !built && "no dist/ (npm run build)",
}, () => {
  const js = (fs.readdirSync(dist, { recursive: true }) as string[]).filter((f) => f.endsWith(".js"));
  const loaders = js.filter((f) => fs.readFileSync(path.join(dist, f), "utf8").includes("./marks/"));
  assert.ok(loaders.length > 0, "AppMark is in the bundle");
  for (const f of loaders) {
    const frame = path.join(dist, path.dirname(f), "marks/julix/rest.webp");
    assert.ok(fs.existsSync(frame), `${f} loads ${path.relative(dist, frame)}, which isn't there`);
  }
});
