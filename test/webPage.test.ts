// A web page of the open folder in the browser (Open in browser, GET /page/<path>): its scripts run, and read the files
// beside it only in a hub the user trusts, by the list Paperboat keeps ($PAPERBOAT_HOME/trusted-hubs.json, the id and
// the real folder both).
// The browser part needs the built page and a Chrome (test/browser.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { quietCli, tempDir } from "./helpers.ts";
import { HUB, put } from "./hubFiles.ts";
import { startServer } from "./server.ts";

/** A page with a style beside it, and a script that draws, then says what a data file beside it holds. */
const PAGE = `<!doctype html><title>Damping</title><link rel="stylesheet" href="style.css">
<h1>Damping</h1><canvas id="plot" width="8" height="8"></canvas><p id="peak"></p>
<script type="module">
  const pen = document.querySelector("#plot").getContext("2d");
  pen.fillStyle = "rgb(0, 0, 255)";
  pen.fillRect(0, 0, 8, 8);
  const data = await fetch("data.json").then((r) => r.json(), () => ({ peak: "unknown" }));
  document.querySelector("#peak").textContent = "peak " + data.peak;
</script>
`;
const site = (dir: string) => {
  put(dir, "out/damping.html", PAGE);
  put(dir, "out/style.css", "h1 { color: rgb(255, 0, 0) }\n");
  put(dir, "out/data.json", '{ "peak": 0.42 }\n');
};
/** The list of trusted hubs in `home`, as Paperboat and Malachite write it. */
const trust = (home: string, hubs: { id: string; path: string }[]) =>
  put(home, "trusted-hubs.json", JSON.stringify({ version: 1, hubs: hubs.map((h) => ({ ...h, at: 1 })), asked: [] }));

test("a page's scripts read the folder only in a hub on the list of trusted ones", async () => {
  const tmp = tempDir("julix-trust-");
  const home = path.join(tmp, "home");
  const at = (name: string, hub?: string) => {
    const dir = path.join(tmp, name);
    site(dir);
    if (hub !== undefined) put(dir, ".paperboat/hub.toml", hub);
    return dir;
  };
  const lab = at("lab", HUB),
    copy = at("copy", HUB),
    other = at("other", 'id = "h_other"\nname = "Other"\n'),
    empty = at("empty", ""),
    plain = at("plain");
  const bin = quietCli(path.join(tmp, "paperboat"));
  const { url, call, close } = await startServer(lab, { tmp, home, bin });
  const ask = (at: string, headers: http.OutgoingHttpHeaders) =>
    new Promise<http.IncomingMessage>((ok, no) =>
      http.get(new URL(at, url), { headers }, (r) => ok(r.resume())).on("error", no),
    );
  /** Whether the page, opened in the browser, is let read the data beside it. It runs its scripts either way. */
  const reads = async () => {
    const at = "/page/out/damping.html";
    const { location = at } = (await ask(at, { "sec-fetch-mode": "navigate" })).headers; // where it is sent on to
    const page = await ask(location, {});
    assert.equal(page.statusCode, 200);
    assert.match(String(page.headers["content-security-policy"]), /^sandbox allow-scripts (?!.*allow-same-origin)/);
    const data = await ask(location.replace("damping.html", "data.json"), { origin: "null" }); // the page's own origin
    assert.equal(data.statusCode, 200);
    return data.headers["access-control-allow-origin"] === "null";
  };
  const open = async (dir: string) =>
    assert.equal((await call("POST", "/api/workspace", { kind: "folder", path: dir })).status, 200, dir);
  try {
    assert.equal(await reads(), false, "no list yet");
    trust(home, [
      { id: "h_furuta", path: lab },
      { id: "h_furuta", path: plain },
    ]);
    assert.equal(await reads(), true, "on the list");
    assert.equal((await fetch(`${url}page/.paperboat/hub.toml`)).status, 404, "never a hidden file");

    await open(copy);
    assert.equal(await reads(), false, "a copy claims the same id from another folder");
    await open(other);
    assert.equal(await reads(), false, "a hub that is not on the list");
    await open(plain);
    assert.equal(await reads(), false, "a plain folder is no hub, whatever the list says");
    assert.equal(
      (await call("POST", "/api/workspace", { kind: "folder", path: empty })).status,
      503,
      "its hub.toml can't be read",
    );

    await open(lab);
    assert.equal(await reads(), true);
    trust(home, [{ id: "h_furuta", path: plain }]);
    assert.equal(await reads(), false, "taken off the list while it is open");
    trust(home, [{ id: "h_furuta", path: lab }]);
    put(lab, ".paperboat/hub.toml", 'id = "h_other"\n');
    assert.equal(await reads(), false, "it claims another id now");
    put(lab, ".paperboat/hub.toml", "");
    assert.equal(await reads(), false, "its file can't be read now");
  } finally {
    await close();
  }
});

for (const [where, hub, trusted] of [
  ["a plain folder", false, false],
  ["a hub that isn't trusted", true, false],
  ["a trusted hub", true, true],
] as const)
  test(`Open in browser in ${where}: the page's script draws, and ${trusted ? "reads" : "can't read"} the file beside it`, {
    skip,
    timeout: 90_000,
  }, async () => {
    const tmp = tempDir("julix-webpage-");
    const ws = path.join(tmp, "furuta-lab");
    site(ws);
    if (hub) put(ws, ".paperboat/hub.toml", HUB);
    if (trusted) trust(path.join(tmp, "home"), [{ id: "h_furuta", path: ws }]);
    const a = await startApp(ws, { tmp, bin: quietCli(path.join(tmp, "paperboat")) });
    try {
      const page = await a.page({ viewport: { width: 1400, height: 800 } });
      await page.getByRole("treeitem", { name: /^out\b/ }).click(); // folders start closed
      await page.getByRole("treeitem", { name: /^damping\.html\b/ }).click();
      const popup = page.waitForEvent("popup");
      await page.getByRole("note", { name: "A web page" }).getByRole("button", { name: "Open in browser" }).click();
      const opened = await popup;
      await opened.waitForLoadState("networkidle");
      assert.equal(await opened.locator("h1").evaluate((h) => getComputedStyle(h).color), "rgb(255, 0, 0)");
      await opened.getByText(trusted ? "peak 0.42" : "peak unknown", { exact: true }).waitFor({ timeout: 5000 });
      const drawn = await opened
        .locator("#plot")
        .evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(1, 1, 1, 1).data].join());
      assert.equal(drawn, "0,0,255,255");
      assert.equal(fs.existsSync(path.join(tmp, "home", "trusted-hubs.json")), trusted, "Julix writes no list");
    } finally {
      await a.close();
    }
  });
