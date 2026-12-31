// A guest the host takes out of a shared hub reads who did it, with a script open or without. Paperboat then refuses
// every request of theirs with who it was, and ends their streams: the server in front of the page (hubFront.ts) does
// that here.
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

for (const script of [false, true])
  test(`a guest taken out ${script ? "with text the hub hasn't saved" : "with no script open"} reads who did it`, {
    skip,
  }, async (t) => {
    const root = tempDir("julix-taken-out-");
    const folder = new Folder(root, { hub: true });
    folder.create(".paperboat/hub.toml", 'schema = 3\nname = "Furuta Lab"\nid = "h_lab"\n');
    folder.create("swing.jl", "x = 1\n");
    const bo: Access = { session: "session-bo", actor: "bo", name: "Bo", color: 1, execute: false };
    const shared = serveShared(folder, () => bo);
    await listening(shared.server);
    const front = await hubFront(portOf(shared.server));
    const browser = await launch();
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
    await page.goto(script ? `${front.url}?open=swing.jl` : front.url);
    if (script) {
      // a file that can't be written: what is typed stays only here
      fs.chmodSync(path.join(root, "swing.jl"), 0o444);
      await page.locator(".cm-content").focus();
      await page.keyboard.type("y");
      await page.getByText(/Write failed/).waitFor();
    } else await page.locator(".filesp").getByText("swing.jl", { exact: true }).waitFor();
    // the page has heard who is here
    await page.getByRole("button", { name: /^Hub: Furuta Lab/ }).waitFor();
    front.takeOut();
    const box = page.getByRole("dialog", { name: "Taken out of this hub" });
    await box.getByText("Ada has taken you out of this hub.").waitFor();
    await box.getByText("To come back, ask for a new invitation.").waitFor();
    assert.equal(await box.getByRole("button", { name: "Download copy" }).count(), script ? 1 : 0);
    assert.equal(await page.getByText(/Access ended/).count(), 0);
    // F1 on it opens the page on a shared hub's access, not the one on Julix stopped
    assert.equal(await box.getAttribute("data-help"), "julix.dialog.access-ended");
    const help = JSON.parse(fs.readFileSync(new URL("../dist/docs/reader/help.json", import.meta.url), "utf8")).help;
    assert.equal(help["julix.dialog.access-ended"], "guides/share/share-a-hub#when-your-access-ends");
    assert.deepEqual(errors, []);
  });
