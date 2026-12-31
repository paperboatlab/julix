// Files and folders dropped from outside onto the Files tree (the kit's `drops`): the server writes each as a new file or
// folder, never over one that is there, nothing of Git's or of what Paperboat keeps, and nothing in an example; in the
// page a drop from this computer lands in the folder under it, and Undo takes it away.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { skip, startApp } from "./browser.ts";
import { quietCli, tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";

async function rig(env: Record<string, string> = {}) {
  const tmp = tempDir("julix-drop-"),
    ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat");
  fs.mkdirSync(ws);
  quietCli(cli);
  const app = await startServer(ws, { tmp, bin: cli, env });
  const add = async (p: string, text = "bytes", headers: Record<string, string> = {}) => {
    const r = await fetch(`${app.url}api/upload?path=${encodeURIComponent(p)}`, {
      method: "POST",
      headers,
      body: text,
    });
    return { status: r.status, ...((await r.json()) as { path?: string; expect?: unknown; id?: string }) };
  };
  return {
    ws,
    add,
    folder: (p: string) => app.call("POST", "/api/mkdir", { path: p, new: true }),
    mkdir: (p: string) => app.call("POST", "/api/mkdir", { path: p }),
    has: (rel: string) => fs.existsSync(path.join(ws, rel)),
    close: () => app.close(),
  };
}

test("a dropped file is a new one of any kind, never written over one that is there", async () => {
  const r = await rig();
  try {
    const made = await r.add("meshes/motor.stl", "solid");
    assert.deepEqual([made.status, made.path], [200, "meshes/motor.stl"]);
    assert.ok(made.expect, "the stamp Undo is checked by");
    const again = await r.add("meshes/motor.stl", "other");
    assert.deepEqual([again.status, again.id], [409, "julix.msg.exists"]);
    assert.equal(fs.readFileSync(path.join(r.ws, "meshes/motor.stl"), "utf8"), "solid");
    assert.deepEqual(fs.readdirSync(path.join(r.ws, "meshes")), ["motor.stl"], "nothing beside it");
    // the body of a file that says it is JSON is its bytes all the same
    assert.equal((await r.add("data.json", "not json", { "content-type": "application/json" })).status, 200);
    // another folder is open than the page's: nothing is written
    const elsewhere = await r.add("x.stl", "x", { "x-julix-workspace": "another" });
    assert.equal(elsewhere.id, "julix.msg.other-hub");
    assert.ok(!r.has("x.stl"));
  } finally {
    await r.close();
  }
});

test("a dropped folder is a new one; nothing of Git's or of Paperboat's is taken, nor anything outside", async () => {
  const r = await rig();
  try {
    assert.equal((await r.folder("parts")).status, 200);
    assert.equal((await r.folder("parts")).status, 409);
    await r.add("notes.txt");
    assert.equal((await r.folder("notes.txt")).status, 409, "a file has the name");
    assert.equal((await r.mkdir("parts")).status, 200, "New folder is as it was");
    fs.mkdirSync(path.join(r.ws, ".git/hooks"), { recursive: true });
    fs.symlinkSync(path.join(r.ws, ".git"), path.join(r.ws, "aside"));
    for (const p of [
      "parts/.git/hooks/pre-commit",
      "parts/.GIT/config",
      "parts/.git",
      ".julix/trash/x",
      ".paperboat/hub.toml",
      "aside/hooks/pre-commit",
      "a\nb",
      "../out.txt",
      "parts/../../out.txt",
    ]) {
      assert.ok((await r.add(p)).status >= 400, p);
      assert.ok((await r.folder(p)).status >= 400, p);
    }
    for (const p of ["parts/.git", "parts/.GIT", ".julix/trash/x", ".paperboat", ".git/hooks/pre-commit", "../out.txt"])
      assert.ok(!r.has(p), p);
  } finally {
    await r.close();
  }
});

test("an example takes no dropped file", async () => {
  const r = await rig({ PAPERBOAT_EXAMPLE: "julix/furuta" });
  try {
    assert.equal((await r.add("a.stl")).status, 403);
    assert.equal((await r.folder("parts")).status, 403);
    assert.ok(!r.has("a.stl") && !r.has("parts"));
  } finally {
    await r.close();
  }
});

test("files and a folder dropped on the tree from this computer are copied in, and Undo takes them away", {
  skip,
}, async () => {
  const tmp = tempDir("julix-dropped-"),
    ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat"),
    at = (rel: string) => path.join(ws, rel),
    outside = path.join(tmp, "outside");
  fs.mkdirSync(at("meshes"), { recursive: true });
  fs.writeFileSync(at("meshes/motor.stl"), "the one there");
  fs.mkdirSync(path.join(outside, "parts/drawings"), { recursive: true });
  fs.writeFileSync(path.join(outside, "motor.stl"), "the one dropped");
  fs.writeFileSync(path.join(outside, "swing_up.jl"), "u = 0\n");
  for (let i = 0; i < 100; i++) fs.writeFileSync(path.join(outside, "parts", `part-${i}.stl`), `${i}`);
  fs.writeFileSync(path.join(outside, "parts/drawings/base.png"), "png");
  quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  try {
    const page = await app.page({ viewport: { width: 1200, height: 800 } });
    const row = (p: string) => page.locator(`.filesp [role=treeitem][data-path="${p}"]`);
    await row("meshes").waitFor();
    const cdp = await page.context().newCDPSession(page);
    const drop = async (names: string[], on: string) => {
      const box = (await row(on).boundingBox())!;
      const where = { x: box.x + 40, y: box.y + box.height / 2 };
      const data = { items: [], files: names.map((n) => path.join(outside, n)), dragOperationsMask: 1 };
      for (const type of ["dragEnter", "dragOver", "drop"] as const)
        await cdp.send("Input.dispatchDragEvent", { type, ...where, data });
    };
    await drop(["motor.stl", "swing_up.jl"], "meshes");
    await page.getByText("2 files added to meshes").waitFor();
    assert.equal(fs.readFileSync(at("meshes/motor 2.stl"), "utf8"), "the one dropped");
    assert.equal(fs.readFileSync(at("meshes/motor.stl"), "utf8"), "the one there");
    await row("meshes/motor 2.stl").and(page.locator("[aria-selected=true]")).waitFor();
    await page.getByRole("button", { name: "Undo" }).click();
    await row("meshes/motor 2.stl").waitFor({ state: "detached" });
    assert.ok(!fs.existsSync(at("meshes/motor 2.stl")) && !fs.existsSync(at("meshes/swing_up.jl")));
    await drop(["parts"], "meshes");
    await page.getByText("parts added to meshes").waitFor();
    await row("meshes/parts").and(page.locator("[aria-selected=true]")).waitFor();
    assert.equal(fs.readdirSync(at("meshes/parts")).length, 101);
    assert.equal(fs.readFileSync(at("meshes/parts/drawings/base.png"), "utf8"), "png");
    // a 409 that isn't the name's (another folder open by now) is said, not tried under one name after another
    let asked = 0;
    await page.route(/\/api\/upload\?/, (route) => {
      asked++;
      const body = JSON.stringify({ error: "not this folder", id: "julix.msg.no-folder-open" });
      return route.fulfill({ status: 409, contentType: "application/json", body });
    });
    await drop(["motor.stl"], "meshes");
    await page.getByText("Couldn't add motor.stl").waitFor();
    assert.equal(asked, 1);
  } finally {
    await app.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a dropped file over 2 GiB is refused at once, before any of it is sent", { skip }, async () => {
  const tmp = tempDir("julix-toobig-"),
    ws = path.join(tmp, "ws"),
    cli = path.join(tmp, "paperboat"),
    big = path.join(tmp, "camera.mp4");
  fs.mkdirSync(path.join(ws, "meshes"), { recursive: true });
  // 2 GiB and a byte, a sparse file: nothing of it is on the disk
  fs.writeFileSync(big, "");
  fs.truncateSync(big, 2 ** 31 + 1);
  quietCli(cli);
  const app = await startApp(ws, { tmp, bin: cli });
  try {
    const page = await app.page({ viewport: { width: 1200, height: 800 } });
    const row = page.locator('.filesp [role=treeitem][data-path="meshes"]');
    await row.waitFor();
    let asked = 0;
    await page.route(/\/api\/upload\?/, (route) => {
      asked++;
      const body = JSON.stringify({ error: "too large: 2 GiB at most", id: "julix.msg.upload-too-large" });
      return route.fulfill({ status: 413, contentType: "application/json", body });
    });
    const cdp = await page.context().newCDPSession(page);
    const box = (await row.boundingBox())!;
    const where = { x: box.x + 40, y: box.y + box.height / 2 };
    const data = { items: [], files: [big], dragOperationsMask: 1 };
    for (const type of ["dragEnter", "dragOver", "drop"] as const)
      await cdp.send("Input.dispatchDragEvent", { type, ...where, data });
    await page.getByText(/too large: 2 GiB at most/).waitFor();
    assert.equal(asked, 0, "nothing of it was sent");
    assert.ok(!fs.existsSync(path.join(ws, "meshes/camera.mp4")));
  } finally {
    await app.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("a file dropped where nothing takes it stays out of the window, on the Start page too", { skip }, async () => {
  const tmp = tempDir("julix-beside-"),
    cli = path.join(tmp, "paperboat");
  quietCli(cli);
  const app = await startApp(null, { tmp, bin: cli });
  try {
    const page = await app.page();
    await page.locator(".start-page").waitFor();
    const taken = await page.evaluate(() => {
      const data = new DataTransfer();
      data.items.add(new File(["x"], "motor.stl"));
      const at = { bubbles: true, cancelable: true, dataTransfer: data };
      return ["dragover", "drop"].map((type) => !document.body.dispatchEvent(new DragEvent(type, at)));
    });
    assert.deepEqual(taken, [true, true]);
  } finally {
    await app.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
