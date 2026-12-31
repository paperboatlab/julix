// A shared hub's page shows the hub's files as they change, as a desktop window does, whoever changes them: a run,
// another app, somebody in the folder; also what changed while the page's event stream was down.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Duplex } from "node:stream";
import { test } from "node:test";
import { Folder } from "../server/folder.ts";
import { type Access, serveShared } from "../server/shared.ts";
import { launch, skip } from "./browser.ts";
import { tempDir } from "./helpers.ts";
import { listening, portOf } from "./server.ts";

test("a shared hub's Files follows the folder, also after the page's stream was down", { skip }, async (t) => {
  const root = tempDir("julix-shared-files-");
  const folder = new Folder(root, { hub: true });
  folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
  folder.create("swing.jl", "x = 1\n");
  folder.create("data/angle.csv", "t,a\n");
  folder.create("results/first.csv", "t,a\n");
  const bo: Access = { session: "session-bo", actor: "bo", name: "Bo", color: 1, execute: false };
  const shared = serveShared(folder, () => bo);
  const streams: Duplex[] = [];
  shared.server.prependListener("upgrade", (req, socket) => {
    if (req.url?.startsWith("/api/events")) streams.push(socket);
  });
  await listening(shared.server);
  const browser = await launch();
  t.after(async () => {
    await browser.close();
    shared.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${portOf(shared.server)}/?open=swing.jl`);
  await page.locator(".cm-content").waitFor();
  const row = (name: string) => page.locator(".filesp").getByText(name, { exact: true });
  const gone = (name: string) => row(name).waitFor({ state: "detached" });
  const write = (rel: string) => fs.writeFileSync(path.join(root, rel), "t,a\n0,1\n");
  await row("data").click();
  await row("angle.csv").waitFor();

  write("out.csv");
  await row("out.csv").waitFor();
  write("data/speed.csv"); // in a folder that is open
  await row("speed.csv").waitFor();
  write("results/second.csv"); // in one that is closed
  await row("results").click();
  await row("second.csv").waitFor();
  fs.renameSync(path.join(root, "out.csv"), path.join(root, "kept.csv"));
  await row("kept.csv").waitFor();
  await gone("out.csv");
  fs.rmSync(path.join(root, "data/speed.csv"));
  await gone("speed.csv");

  // what changes while no stream is open is told by no event: the page reads the files as it listens again
  assert.ok(streams.length);
  await context.setOffline(true);
  for (const socket of streams.splice(0)) socket.destroy();
  write("late.csv");
  await new Promise((done) => setTimeout(done, 500));
  assert.equal(await row("late.csv").count(), 0);
  await context.setOffline(false);
  await row("late.csv").waitFor();
  assert.deepEqual(errors, []);
});
