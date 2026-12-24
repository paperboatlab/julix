// A web page of the open folder in the browser (Open in browser, GET /page/<path>): its scripts run, and read the other
// files of the folder only in a hub the user trusts, by the list Paperboat keeps ($PAPERBOAT_HOME/trusted-hubs.json, the
// id and the real folder both). The browser part needs the built page and a Chrome (test/browser.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { quietCli, tempDir } from "./helpers.ts";
import { HUB, put } from "./hubFiles.ts";
import { startServer } from "./server.ts";

const FONT = path.join(import.meta.dirname, "../node_modules/@paperboatlab/ui/src/fonts/ibm-plex-mono-400.woff2");
const site = (dir: string) => {
  put(
    dir,
    "out/page.html",
    `<!doctype html><title>Damping</title><link rel="stylesheet" href="style.css">
<h1>Damping</h1><img id="picture" src="dot.svg"><p id="ran"></p><p id="got"></p>
<script>document.querySelector("#ran").textContent = "ran";</script>
<script type="module">
  const no = () => "refused";
  const read = async (f, type) => import(f, type && { with: { type } }).then((m) => String(m.default.peak ?? m.default), no);
  const got = {
    fetch: await fetch("data.json").then(() => "read", no),
    json: await read("./data.json", "json"),
    text: await read("../notes/log.md", "text"),
    script: await read("./more.js"),
    hidden: await read("../.kept.json", "json"),
  };
  document.querySelector("#got").textContent = JSON.stringify(got);
</script>`,
  );
  put(dir, "out/style.css", "@font-face { font-family: Face; src: url(face.woff2); }\nh1 { color: rgb(255, 0, 0) }\n");
  put(
    dir,
    "out/dot.svg",
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>',
  );
  put(dir, "out/data.json", '{ "peak": 0.42 }\n');
  put(dir, "out/more.js", 'export default "more";\n');
  put(dir, "notes/log.md", "a note");
  put(dir, ".kept.json", '{ "peak": "hidden" }');
  fs.copyFileSync(FONT, path.join(dir, "out/face.woff2"));
};
/** The list of trusted hubs in `home`, as Paperboat and Malachite write it. */
const trust = (home: string, hubs: { id: string; path: string }[]) =>
  put(home, "trusted-hubs.json", JSON.stringify({ version: 1, hubs: hubs.map((h) => ({ ...h, at: 1 })), asked: [] }));

test("a page's file is given to its scripts only in a hub on the list of trusted ones", async () => {
  const tmp = tempDir("julix-trust-"),
    home = path.join(tmp, "home");
  const at = (name: string, hub?: string) => {
    const dir = path.join(tmp, name);
    site(dir);
    if (hub !== undefined) put(dir, ".paperboat/hub.toml", hub);
    return dir;
  };
  const lab = at("lab", HUB),
    copy = at("copy", HUB),
    plain = at("plain");
  const { url, call, close } = await startServer(lab, { tmp, home, bin: quietCli(path.join(tmp, "paperboat")) });
  /** Whether an answer lets another origin read it, whatever the request says of itself. */
  const given = async () => {
    const said = [];
    for (const file of ["page.html", "data.json", "more.js", "face.woff2"])
      for (const origin of ["null", new URL(url).origin])
        for (const referer of [`${url}page/out/page.html`, url, "https://elsewhere.example/"]) {
          const r = await fetch(`${url}page/out/${file}`, { headers: { origin, referer } });
          assert.equal(r.status, 200);
          assert.match(r.headers.get("content-security-policy") ?? "", /^sandbox allow-scripts /);
          said.push(r.headers.has("access-control-allow-origin"));
        }
    return said.some(Boolean);
  };
  const open = async (dir: string) =>
    assert.equal((await call("POST", "/api/workspace", { kind: "folder", path: dir })).status, 200, dir);
  try {
    assert.equal(await given(), false, "no list yet");
    trust(home, [
      { id: "h_furuta", path: lab },
      { id: "h_furuta", path: plain },
    ]);
    assert.equal(await given(), true, "on the list");
    await open(copy);
    assert.equal(await given(), false, "a copy claims the same id from another folder");
    await open(plain);
    assert.equal(await given(), false, "a plain folder is no hub, whatever the list says");
    await open(lab);
    put(lab, ".paperboat/hub.toml", "");
    assert.equal(await given(), false, "its file can't be read now");
  } finally {
    await close();
  }
});

for (const mine of [false, true])
  test(`Open in browser in a ${mine ? "trusted hub: the page's scripts run and read its files" : "plain folder: the page's scripts run and read no other file"}`, {
    skip,
    timeout: 60_000,
  }, async () => {
    const tmp = tempDir("julix-webpage-"),
      ws = path.join(tmp, "furuta-lab");
    site(ws);
    if (mine) {
      put(ws, ".paperboat/hub.toml", HUB);
      trust(path.join(tmp, "home"), [{ id: "h_furuta", path: ws }]);
    }
    const a = await startApp(ws, { tmp, bin: quietCli(path.join(tmp, "paperboat")) });
    try {
      const page = await a.page({ viewport: { width: 1400, height: 800 } });
      await page.getByRole("treeitem", { name: /^out\b/ }).click(); // folders start closed
      await page.getByRole("treeitem", { name: /^page\.html\b/ }).click();
      const popup = page.waitForEvent("popup");
      await page.getByRole("note", { name: "A web page" }).getByRole("button", { name: "Open in browser" }).click();
      const opened = await popup;
      await opened.locator("#ran", { hasText: "ran" }).waitFor();
      const got = await opened.locator("#got", { hasText: "{" }).textContent();
      // its style and picture show; a font file beside it only where its files are read
      const shown = await opened.evaluate(async () => ({
        style: getComputedStyle(document.querySelector("h1")!).color,
        picture: document.querySelector<HTMLImageElement>("#picture")!.naturalWidth,
        font: await document.fonts.load("16px Face").then(
          (f) => f.length,
          () => 0,
        ),
      }));
      assert.deepEqual(shown, { style: "rgb(255, 0, 0)", picture: 8, font: mine ? 1 : 0 });
      const no = "refused";
      assert.deepEqual(
        JSON.parse(got!),
        mine
          ? { fetch: no, json: "0.42", text: "a note", script: "more", hidden: no }
          : { fetch: no, json: no, text: no, script: no, hidden: no },
      );
    } finally {
      await a.close();
    }
  });
