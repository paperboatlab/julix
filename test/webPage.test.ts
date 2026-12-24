// A web page of the open folder in the browser (Open in browser, GET /page/<path>): its scripts run, and read the files
// beside it, only in a hub the user trusts, by the list Paperboat keeps ($PAPERBOAT_HOME/trusted-hubs.json, the id and
// the real folder both). From any other folder or hub the page shows with its styles and pictures and runs nothing.
// The browser part needs the built page and a Chrome (test/browser.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { quietCli, tempDir } from "./helpers.ts";
import { HUB, put } from "./hubFiles.ts";
import { startServer } from "./server.ts";

/** A page with a table's worth of text, a style beside it, and a script that draws from a data file. */
const PAGE = `<!doctype html><title>Damping</title><link rel="stylesheet" href="style.css">
<h1>Damping</h1><div id="plot"></div>
<script type="module">
  const { peak } = await (await fetch("data.json")).json();
  document.querySelector("#plot").textContent = "peak " + peak;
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

test("a page's scripts run only in a hub on the list of trusted ones", async () => {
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
  const policy = async (p = "out/damping.html") => {
    const r = await fetch(`${url}page/${p}`);
    assert.equal(r.status, 200, p);
    return r.headers.get("content-security-policy") ?? "";
  };
  const runs = async () => /allow-scripts/.test(await policy());
  const open = async (dir: string) =>
    assert.equal((await call("POST", "/api/workspace", { kind: "folder", path: dir })).status, 200, dir);
  try {
    assert.equal(await runs(), false, "no list yet");
    assert.match(await policy(), /default-src 'none'/);
    trust(home, [
      { id: "h_furuta", path: lab },
      { id: "h_furuta", path: plain },
    ]);
    assert.equal(await runs(), true, "on the list");
    assert.equal((await fetch(`${url}page/.paperboat/hub.toml`)).status, 404, "never a hidden file");

    await open(copy);
    assert.equal(await runs(), false, "a copy claims the same id from another folder");
    await open(other);
    assert.equal(await runs(), false, "a hub that is not on the list");
    await open(plain);
    assert.equal(await runs(), false, "a plain folder is no hub, whatever the list says");
    assert.equal(
      (await call("POST", "/api/workspace", { kind: "folder", path: empty })).status,
      503,
      "its hub.toml can't be read",
    );

    await open(lab);
    assert.equal(await runs(), true);
    trust(home, [{ id: "h_furuta", path: plain }]);
    assert.equal(await runs(), false, "taken off the list while it is open");
    trust(home, [{ id: "h_furuta", path: lab }]);
    put(lab, ".paperboat/hub.toml", 'id = "h_other"\n');
    assert.equal(await runs(), false, "it claims another id now");
    put(lab, ".paperboat/hub.toml", "");
    assert.equal(await runs(), false, "its file can't be read now");
  } finally {
    await close();
  }
});

for (const trusted of [false, true])
  test(`Open in browser ${trusted ? "in a trusted hub: the page's script draws from the file beside it" : "in a plain folder: the page shows with its style, and runs nothing"}`, {
    skip,
    timeout: 90_000,
  }, async () => {
    const tmp = tempDir("julix-webpage-");
    const ws = path.join(tmp, "furuta-lab");
    site(ws);
    if (trusted) {
      put(ws, ".paperboat/hub.toml", HUB);
      trust(path.join(tmp, "home"), [{ id: "h_furuta", path: ws }]);
    }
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
      if (trusted) await opened.getByText("peak 0.42").waitFor({ timeout: 5000 });
      else assert.equal(await opened.locator("#plot").textContent(), "");
      assert.equal(fs.existsSync(path.join(tmp, "home", "trusted-hubs.json")), trusted, "Julix writes no list");
    } finally {
      await a.close();
    }
  });
