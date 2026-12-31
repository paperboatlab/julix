// A shared hub's page from another computer on the network: plain http at an address that isn't this computer's, where
// the browser keeps from the page what it keeps there (crypto.randomUUID, the clipboard). A script opens there, takes
// what is typed and follows the host's file. Needs the built page (npm run build) and a Chrome.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Folder } from "../server/folder.ts";
import { type Access, serveShared } from "../server/shared.ts";
import { launch, skip } from "./browser.ts";
import { tempDir } from "./helpers.ts";
import { hubFront } from "./hubFront.ts";
import { listening, portOf } from "./server.ts";

const NAME = "hub.test";

test("a shared hub's page over plain http at another address starts, and a script opened there takes what is typed", {
  skip: skip || (process.platform !== "linux" && "only Linux has 127.0.0.2 without being asked for it"),
}, async (t) => {
  const root = tempDir("julix-plain-http-");
  const folder = new Folder(root, { hub: true });
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  folder.create("swing.jl", "x = 1\n");
  const ada: Access = { session: "session-ada", actor: "ada", name: "Ada", color: 1, execute: false };
  const shared = serveShared(folder, () => ada);
  await listening(shared.server);
  const front = await hubFront(portOf(shared.server), "127.0.0.2");
  const browser = await launch({ args: [`--host-resolver-rules=MAP ${NAME} 127.0.0.2`] });
  t.after(async () => {
    await browser.close();
    front.close();
    shared.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(10_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${front.url.replace("127.0.0.2", NAME)}?open=swing.jl`);
  await page.getByRole("button", { name: /^Hub: Furuta Lab/ }).waitFor();
  assert.equal(await page.evaluate(() => isSecureContext), false, "as over plain http");
  await page.locator(".cm-line").getByText("x = 1").waitFor();
  await page.locator(".cm-content").focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("y = 2\n");
  for (let i = 0; folder.read("swing.jl") !== "x = 1\ny = 2\n"; i++) {
    assert.ok(i < 200, `the host's file: ${JSON.stringify(folder.read("swing.jl"))}, the page: ${errors.join("; ")}`);
    await new Promise((r) => setTimeout(r, 50));
  }
  // and what changes on the host's disk comes back to the page
  fs.writeFileSync(path.join(root, "swing.jl"), "x = 1\ny = 2\nz = 3\n");
  await page.locator(".cm-line").getByText("z = 3").waitFor();
  assert.deepEqual(errors, []);
});
