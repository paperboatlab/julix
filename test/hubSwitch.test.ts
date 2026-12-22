// A window is on one folder or hub (client/place.ts): when another window opens another, nothing typed or changed in
// this one is written there. Two made-up hubs, alpha and beta, each with a run.jl.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Page, Route } from "playwright-core";
import { mountShared } from "../server/gateway.ts";
import { WORKSPACE_HEADER, workspaceTag } from "../shared/workspaceTag.ts";
import { type App, skip, startApp } from "./browser.ts";
import { quietCli, tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";

/** The two hubs, each with a run.jl of the given text. */
function twoHubs(alpha = "x = 1\n", beta = "x = 1\n") {
  const tmp = tempDir("julix-switch-");
  const hub = (name: string, text: string) => {
    const d = path.join(tmp, name);
    fs.mkdirSync(path.join(d, ".paperboat"), { recursive: true });
    fs.writeFileSync(path.join(d, ".paperboat", "hub.toml"), `id = "h_${name}"\nname = "${name}"\nschema = 3\n`);
    fs.writeFileSync(path.join(d, "run.jl"), text);
    return d;
  };
  return { tmp, A: hub("alpha", alpha), B: hub("beta", beta), bin: quietCli(path.join(tmp, "paperboat")) };
}
const script = (hub: string) => fs.readFileSync(path.join(hub, "run.jl"), "utf8");
/** Every file of a hub with its text. */
const files = (hub: string) =>
  Object.fromEntries(
    (fs.readdirSync(hub, { recursive: true }) as string[])
      .filter((f) => fs.statSync(path.join(hub, f)).isFile())
      .sort()
      .map((f) => [f, fs.readFileSync(path.join(hub, f), "utf8")]),
  );
async function until(ok: () => boolean, why: string, ms = 15_000) {
  for (let t = 0; t < ms && !ok(); t += 50) await new Promise((r) => setTimeout(r, 50));
  assert.ok(ok(), why);
}
/** Another window opens `hub` (null: closes what is open). */
const open = async (app: { call: App["call"] }, hub: string | null) => {
  const r = await app.call("POST", "/api/workspace", hub ? { kind: "folder", path: hub } : { kind: null });
  assert.equal(r.status, 200);
};

test("a request for another folder or hub than the open one is refused, and nothing is written", async () => {
  const { tmp, A, B, bin } = twoHubs();
  const app = await startServer(A, { tmp, bin });
  const at = app.url.replace(/\/$/, "");
  const events = new AbortController();
  const ask = async (method: string, route: string, root: string | null, body?: unknown) => {
    const r = await fetch(at + route, {
      method,
      headers: {
        "content-type": "application/json",
        ...(root === null ? {} : { [WORKSPACE_HEADER]: workspaceTag(root) }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, json: (await r.json()) as { id?: string; workspace?: unknown } };
  };
  try {
    // the events say which is open as they start, and at each switch
    let heard = "";
    const stream = await fetch(`${at}/events`, { signal: events.signal });
    void (async () => {
      for await (const chunk of stream.body as unknown as AsyncIterable<Uint8Array>)
        heard += new TextDecoder().decode(chunk);
    })().catch(() => {});
    const said = (e: object) => until(() => heard.includes(`data: ${JSON.stringify(e)}\n`), JSON.stringify(e));
    await said({ type: "folder", workspace: A, now: true });
    assert.equal((await ask("GET", "/api/file?path=run.jl", A)).status, 200);
    await open(app, B);
    await said({ type: "folder", workspace: B });

    const before = [files(A), files(B)];
    const board = { name: "Plots", columns: 6, cards: [] };
    for (const [method, route, body] of [
      ["GET", "/api/tree"],
      ["GET", "/api/file?path=run.jl"],
      // with no base, as Save as onto a file writes: over whatever is there
      ["PUT", "/api/file?path=run.jl", { text: "typed\n" }],
      ["POST", "/api/new", { path: "new.jl", text: "typed\n" }],
      ["POST", "/api/mkdir", { path: "made" }],
      ["POST", "/api/move", { from: "run.jl", to: "moved.jl" }],
      ["POST", "/api/copy", { from: "run.jl", to: "copy.jl" }],
      ["POST", "/api/trash", { path: "run.jl" }],
      ["POST", "/api/saveas", { path: path.join(B, "run.jl"), text: "typed\n" }],
      ["POST", "/api/screenshots", { files: [{ path: "screenshots/a.png", data: "AAAA" }] }],
      ["PUT", "/api/boards/plots", { board, fresh: true }],
      ["POST", "/api/figure/thumb", { run: "r1", n: 1, png: "AAAA" }],
      ["POST", "/api/figures/remove", { run: "r1" }],
      ["POST", "/api/recent", { path: "run.jl" }],
      ["POST", "/api/run", { kind: "file", path: "run.jl" }],
      ["PUT", "/api/values", { name: "x", value: 2 }],
      ["POST", "/api/examples/copy", { id: "pendulum", to: path.join(tmp, "copy") }],
      // a route nobody listed is checked too
      ["POST", "/api/nothing-yet", {}],
    ] as const) {
      const r = await ask(method, route, A, body);
      assert.deepEqual([r.status, r.json.id, r.json.workspace], [409, "julix.msg.other-hub", B], `${method} ${route}`);
    }
    // a picture's address names it in the query
    assert.equal((await ask("GET", `/api/figure?run=r1&n=1&workspace=${encodeURIComponent(A)}`, null)).status, 409);
    assert.deepEqual([files(A), files(B)], before);

    // what opens one, or is the user's own, is answered whatever it names
    for (const route of ["/api/workspace", "/api/recent", "/api/settings", "/api/apps", "/api/hubs"])
      assert.equal((await ask("GET", route, A)).status, 200, route);
    // the open one's page, and a caller that names none
    assert.equal((await ask("GET", "/api/file?path=run.jl", B)).status, 200);
    assert.equal((await ask("GET", "/api/file?path=run.jl", null)).status, 200);
    // the Start page's
    assert.equal((await ask("GET", "/api/tree", "")).status, 409);
    await open(app, null);
    const closed = await ask("PUT", "/api/file?path=run.jl", A, { text: "typed\n" });
    assert.deepEqual([closed.status, closed.json.workspace], [409, ""]);
    assert.deepEqual([files(A), files(B)], before);
  } finally {
    events.abort();
    await app.close();
  }
});

/** Two hubs, Julix on alpha, and `n` windows of it showing run.jl (one browser's, so they share its storage). */
async function withWindows(
  n: number,
  beta: string,
  run: (app: App, pages: Page[], hubs: { A: string; B: string }) => Promise<void>,
) {
  const { tmp, A, B, bin } = twoHubs("x = 1\n", beta);
  const app = await startApp(A, { tmp, bin });
  try {
    const context = await app.browser.newContext({ viewport: { width: 1400, height: 900 } });
    const pages: Page[] = [];
    for (let i = 0; i < n; i++) {
      const page = await context.newPage();
      await page.goto(`${app.url}?open=run.jl`);
      await page.locator(".cm-content").getByText("x = 1").waitFor();
      // gone with a reload
      await page.evaluate(() => Object.assign(window, { stayed: true }));
      pages.push(page);
    }
    await run(app, pages, { A, B });
  } finally {
    await app.close();
  }
}
async function type(page: Page, text: string) {
  await page.bringToFront();
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type(text);
}
const stayed = (page: Page) => page.evaluate(() => "stayed" in window);
const waiting = (page: Page) => page.getByRole("dialog", { name: "Another hub is open" });
const kept = (page: Page) => page.getByRole("textbox", { name: "What you typed in run.jl" }).inputValue();
const loadedFor = (page: Page, hub: string) => page.waitForFunction((t) => document.title === t, `${hub} · Julix`);

for (const [how, beta] of [
  ["the same text", "x = 1\n"],
  ["another text", "y = 2\n"],
])
  test(
    `typing not saved yet stays in its window when the other hub's file has ${how}, and is saved into its own once that is open again`,
    {
      skip,
      timeout: 120_000,
    },
    () =>
      withWindows(2, beta, async (app, [clean, typing], { A, B }) => {
        await type(typing, "# mine");
        await open(app, B); // before the pause an autosave waits for
        await waiting(typing).waitFor();
        assert.equal(await kept(typing), "x = 1\n# mine");
        // the keys of someone still typing lose nothing
        await typing.keyboard.press("Enter");
        await typing.keyboard.press("Space");
        // the window with everything saved is loaded again for the open hub
        await loadedFor(clean, "beta");
        assert.equal(await stayed(clean), false);
        assert.equal(await waiting(clean).count(), 0);
        await typing.waitForTimeout(2000); // past the autosave
        assert.equal(script(B), beta);
        assert.equal(script(A), "x = 1\n");
        assert.equal(await typing.getByRole("dialog").count(), 1, "no question about the other hub's file");

        await open(app, A);
        await until(() => script(A) === "x = 1\n# mine", `alpha holds the typing: ${script(A)}`);
        await waiting(typing).waitFor({ state: "detached" });
        assert.equal(await stayed(typing), true);
        assert.equal(script(B), beta);
        // and it goes on as before
        await type(typing, " and more");
        await until(() => script(A) === "x = 1\n# mine and more", "saved as it is typed again");
      }),
  );

test("a save on its way as the hub is switched is not written into the other one", { skip, timeout: 120_000 }, () =>
  withWindows(1, "y = 2\n", async (app, [page], { A, B }) => {
    let pass: () => void = () => {};
    const gate = new Promise<void>((r) => {
      pass = r;
    });
    const hold = async (route: Route) => {
      if (route.request().method() === "PUT") await gate;
      await route.continue();
    };
    await page.route("**/api/file?*", hold);
    const sent = page.waitForRequest((r) => r.method() === "PUT");
    await type(page, "# held");
    await sent;
    await open(app, B);
    pass();
    await waiting(page).waitFor();
    assert.equal(await kept(page), "x = 1\n# held");
    assert.equal(script(B), "y = 2\n");
    assert.equal(script(A), "x = 1\n");
    await open(app, A);
    await until(() => script(A) === "x = 1\n# held", "alpha holds it once open again");
    assert.equal(script(B), "y = 2\n");
  }),
);

test(
  "what changed in the window's own file meanwhile is asked about, and Keep mine writes into that file alone",
  {
    skip,
    timeout: 120_000,
  },
  () =>
    withWindows(1, "y = 2\n", async (app, [page], { A, B }) => {
      await type(page, "# mine");
      await open(app, B);
      await waiting(page).waitFor();
      fs.writeFileSync(path.join(A, "run.jl"), "x = 3\n");
      await open(app, A);
      const changed = page.getByRole("dialog", { name: /run\.jl changed on disk/ });
      await changed.waitFor();
      assert.equal(script(A), "x = 3\n");
      await changed.getByRole("button", { name: "Keep mine" }).click();
      await until(() => script(A) === "x = 1\n# mine", "Keep mine writes alpha's");
      assert.equal(script(B), "y = 2\n");
    }),
);

test(
  "a Board change on its way as the hub is switched is kept, and written into its own hub",
  {
    skip,
    timeout: 120_000,
  },
  () =>
    withWindows(1, "y = 2\n", async (app, [page], { A, B }) => {
      let pass: () => void = () => {};
      const gate = new Promise<void>((r) => {
        pass = r;
      });
      await page.route("**/api/boards/*", async (route) => {
        if (route.request().method() === "PUT") await gate;
        await route.continue();
      });
      await page.keyboard.press("Alt+KeyB");
      await page.getByRole("button", { name: "More on this Board" }).click();
      const sent = page.waitForRequest((r) => r.method() === "PUT");
      await page.getByRole("menuitem", { name: "New board" }).click();
      await sent;
      await open(app, B);
      pass();
      await waiting(page).waitFor();
      await page.waitForTimeout(1500);
      assert.equal(fs.existsSync(path.join(B, ".paperboat", "julix")), false, "no Board in the other hub");
      await open(app, A);
      const boards = path.join(A, ".paperboat", "julix", "boards");
      await until(() => fs.existsSync(boards) && fs.readdirSync(boards).length > 0, "the Board is in alpha");
      await waiting(page).waitFor({ state: "detached" });
      assert.equal(fs.existsSync(path.join(B, ".paperboat", "julix")), false);
    }),
);

test("a shared hub's own window waits like any other, and the share stays on its hub", { skip, timeout: 120_000 }, () =>
  withWindows(1, "y = 2\n", async (app, [page], { A, B }) => {
    const guest = { actor: "current", name: "Rae", color: 1, session: crypto.randomUUID() };
    const mount = await mountShared(A, { files: ["run.jl"], execute: false }, () => guest);
    try {
      await type(page, "# owner");
      await open(app, B);
      await waiting(page).waitFor();
      const access = await fetch(`http://127.0.0.1:${mount.port}/access`);
      assert.equal(access.status, 200);
      await page.waitForTimeout(1500);
      assert.equal(script(B), "y = 2\n");
      await open(app, A);
      await until(() => script(A) === "x = 1\n# owner", "alpha holds it once open again");
    } finally {
      mount.close();
    }
  }),
);
