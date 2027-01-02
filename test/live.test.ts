import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { test } from "node:test";
import { ChangeSet } from "@codemirror/state";
import { fileText } from "@paperboatlab/collab/text";
import { Folder } from "../server/folder.ts";
import { liveDocument } from "../server/liveDocument.ts";
import { Control } from "../server/control.ts";
import { serveShared, type Access } from "../server/shared.ts";
import { BOARDS } from "../shared/boards.ts";
import { daemon } from "./daemon.ts";
import { download, twoEdits } from "./draftCopy.ts";
import { launch, named, PAPERBOAT_WINDOW, saveNamed, skip, TOLD } from "./browser.ts";
import { otherWriter } from "./otherWriter.ts";
import { listening, portOf } from "./server.ts";

const file = "script.jl",
  board = ".paperboat/julix/boards/plots.toml";
const start = "\ufeffx = 1\r\ny = 2\nz = 3";
function fixture() {
  const folder = new Folder(fs.mkdtempSync(path.join(os.tmpdir(), "live-")), { hub: true });
  folder.create(".paperboat/hub.toml", 'id = "h_live"\n');
  folder.create(file, start);
  folder.create("other.jl", "a = 3\n");
  folder.create("src/third.jl", "z = 4\n");
  folder.create(board, BOARDS.writeBoard({ name: "Plots", columns: 6, cards: [] }));
  return folder;
}

test("another's words that come in between a touch and the editor hearing of it leave the caret there", {
  skip,
}, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  // `window.touch` runs as the others' words are read, before the page takes them
  const a = await w.open("Rae", 1, async (page) => {
      await page.addInitScript(() => {
        const data = Object.getOwnPropertyDescriptor(MessageEvent.prototype, "data")!;
        Object.defineProperty(MessageEvent.prototype, "data", {
          ...data,
          get() {
            const value = data.get!.call(this);
            const page = window as { touch?: () => void };
            if (page.touch && String(value).includes("live-steps")) {
              const touch = page.touch;
              page.touch = undefined;
              touch();
            }
            return value;
          },
        });
      });
    }),
    b = await w.open("Sam", 2);
  await b.locator(".cm-content").waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+End");
  // a touch moves the caret at once and the editor reads it later: here the words come first
  await a.evaluate(() => {
    (window as { touch?: () => void }).touch = () => {
      const second = document.querySelectorAll(".cm-line")[1];
      getSelection()!.collapse(document.createTreeWalker(second, NodeFilter.SHOW_TEXT).nextNode()!, 1);
    };
  });
  // on the line of the old caret, before it: the editor has to move that caret, and writes it on the page
  await b.locator(".cm-content").focus();
  await b.keyboard.press("ControlOrMeta+End");
  await b.keyboard.press("Home");
  await b.keyboard.insertText("peer ");
  await a.locator(".cm-line").filter({ hasText: "peer " }).waitFor();
  await a.keyboard.insertText("!");
  await a.locator(".cm-line").filter({ hasText: "!" }).waitFor();
  assert.deepEqual(await a.locator(".cm-line").allTextContents(), ["x = 1", "y! = 2", "peer z = 3"]);
});

test("a peer replacement maps Undo in the deleted text's coordinates", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const original = `\ufeffa\r\nb\n${"x".repeat(150)}\rc\n`;
  w.folder.write(file, original);
  const a = await w.open("Rae", 1),
    b = await w.open("Sam", 2);
  const saved = async (p: typeof a) => p.getByText("saved", { exact: true }).waitFor();
  await b.locator(".cm-content").waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+a");
  await a.keyboard.insertText("short");
  await saved(a);
  await b.locator(".cm-line").filter({ hasText: "short" }).waitFor();
  await b.locator(".cm-content").focus();
  await b.keyboard.press("ControlOrMeta+End");
  await b.keyboard.insertText("peer");
  await saved(b);
  await a.locator(".cm-line").filter({ hasText: "shortpeer" }).waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+z");
  await saved(a);
  assert.equal(w.folder.read(file), `${original}peer`);
  await b.locator(".cm-line").filter({ hasText: "xxx" }).waitFor();
});
test("mixed separators survive a joined empty line and a fresh editor", (t) => {
  const folder = fixture();
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  const scope = { workspace: folder.root, window: "one", actor: "first", document: file };
  for (const bom of ["", "\ufeff"])
    for (const tail of ["", "\r\n"]) {
      folder.write(file, `${bom}a\rb\nc${tail}`);
      const doc = liveDocument(
        folder,
        file,
        () => true,
        () => {},
      );
      function edit(from: number, to: number, insert: string, length: number) {
        const change = ChangeSet.of({ from, to, insert }, length);
        assert.equal(doc.handle(scope, "steps", { ...doc.head(), steps: [change.toJSON()] }).status, 200);
        assert.equal(doc.head().saved, true);
      }
      edit(2, 3, "", doc.size());
      const raw = folder.read(file);
      assert.equal(raw, `${bom}a\r\n\nc${tail}`);
      const reopened = liveDocument(
        folder,
        file,
        () => true,
        () => {},
      );
      assert.equal(reopened.size(), doc.size());
      edit(2, 2, "x", reopened.size());
      assert.equal(folder.read(file), `${bom}a\r\nx\nc${tail}`);
    }
});

test("an emoji that a program changes reaches the windows whole, and a byte order mark goes when it comes first", (t) => {
  const folder = fixture();
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  const scope = { workspace: folder.root, window: "one", actor: "first", document: file };
  const open = (text: string) => {
    folder.write(file, text);
    const steps: unknown[] = [];
    const doc = liveDocument(
      folder,
      file,
      () => true,
      (event) => event.type === "live-steps" && steps.push(...(event.steps as unknown[])),
    );
    const send = (change: ChangeSet) => doc.handle(scope, "steps", { ...doc.head(), steps: [change.toJSON()] }).status;
    return { doc, steps, send };
  };
  // the two share their first half; this window took the emoji out before it heard of the change
  const { doc, steps, send } = open("# 😀 ok\nend\n");
  folder.write(file, "# 😁 ok\nend\n");
  doc.refresh();
  const theirs = fileText.decode(steps[0]) as ChangeSet;
  assert.equal(send(ChangeSet.of({ from: 2, to: 4 }, theirs.length).map(theirs)), 200);
  assert.equal(folder.read(file), "# 😁 ok\nend\n");

  // two files put together, and the first one's text taken out
  const joined = open("first\n\uFEFFsecond\n");
  assert.equal(joined.send(ChangeSet.of({ from: 0, to: 6 }, joined.doc.size())), 200);
  assert.equal(joined.doc.head().saved, true);
  assert.equal(folder.read(file), "second\n");
});

test("a change the script can't hold is refused with the reason, and the next one is saved", (t) => {
  const folder = fixture();
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  const scope = { workspace: folder.root, window: "one", actor: "first", document: file };
  const doc = liveDocument(
    folder,
    file,
    () => true,
    () => {},
  );
  const send = (insert: string) =>
    doc.handle(scope, "steps", { ...doc.head(), steps: [ChangeSet.of({ from: 0, insert }, doc.size()).toJSON()] });
  for (const [insert, why] of [
    ["a\0b", "it has a character that a text file can't hold"],
    ["x".repeat(8 << 20), "it would be larger than 8 MB"],
  ]) {
    const { status, body } = send(insert);
    assert.deepEqual([status, body], [422, { why }]);
  }
  assert.equal(send("a").status, 200);
  assert.equal(folder.read(file), start.replace("x", "ax"));
});

test("Undo after acknowledgement restores LF and new joins agree after removing CRLF", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const original = "\ufeffa\r\nb\nc";
  w.folder.write(file, original);
  const a = await w.open("Rae", 1);
  const saved = async (p: typeof a) => p.getByText("saved", { exact: true }).waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+End");
  await a.keyboard.press("ArrowLeft");
  await a.keyboard.press("Backspace");
  await saved(a);
  assert.equal(w.folder.read(file), "\ufeffa\r\nbc");
  await a.keyboard.press("ControlOrMeta+z");
  await saved(a);
  assert.equal(w.folder.read(file), original);
  await a.keyboard.press("ControlOrMeta+Home");
  await a.keyboard.press("End");
  await a.keyboard.press("Delete");
  await saved(a);
  const b = await w.open("Sam", 2);
  await b.locator(".cm-content").focus();
  await b.keyboard.press("ControlOrMeta+End");
  await b.keyboard.press("Enter");
  await saved(b);
  assert.equal(w.folder.read(file), "\ufeffab\nc\n");
  await a.reload();
  await a.locator(".cm-line").nth(2).waitFor();
});

for (const held of [false, true])
  test(`two ${held ? "held" : "offline"} edits stay downloadable through revocation`, { skip }, async (t) => {
    const w = await windows();
    t.after(() => w.close());
    const a = await w.open("Rae", 1);
    await a.locator(".cm-content").focus();
    const disk = w.folder.read(file);
    if (held) fs.chmodSync(w.folder.resolve(file), 0o444);
    else {
      await a.context().setOffline(true);
      await a.getByText("Disconnected").waitFor();
    }
    const verify = await twoEdits(a, start, held);
    w.sessions.clear();
    if (!held) await a.context().setOffline(false);
    // the window says so over the script, which stays behind it and takes no typing
    const ended = a.getByRole("dialog", { name: "Access ended" });
    await ended.getByRole("button", { name: "Close", exact: true }).click({ timeout: 15000 });
    const text = a.locator(".cm-content");
    const before = await text.innerText();
    await text.focus();
    await a.keyboard.insertText("third");
    assert.equal(await text.innerText(), before);
    assert.equal(await a.evaluate(() => window.dispatchEvent(new Event("beforeunload", { cancelable: true }))), false);
    await verify();
    assert.equal(w.folder.read(file), disk);
  });

// julix#365: the host lets a document go about a second after its last window leaves, and then answers with a new session
for (const gone of [false, true])
  test(`an initially identical recovery snapshot stays separate from the live download${gone ? ", the document let go meanwhile" : ""}`, {
    skip,
  }, async (t) => {
    const w = await windows();
    t.after(() => w.close());
    const a = await w.open("Rae", 1);
    await a.locator(".cm-content").focus();
    await a.context().setOffline(true);
    await a.getByText("Disconnected").waitFor();
    if (gone) await a.waitForTimeout(2500);
    await a.keyboard.insertText("first");
    const original = Buffer.from(start.replace("x", "firstx"));
    w.folder.write(file, "replacement");
    let reject!: () => void;
    const held = new Promise<void>((resolve) => {
      reject = resolve;
    });
    await a.route("**/keep", async (route) => {
      await held;
      await route.fulfill({ status: 403, json: {} });
    });
    const keeping = a.waitForRequest("**/keep");
    await a.context().setOffline(false);
    assert.deepEqual(Buffer.from((await keeping).postDataJSON().text), original);
    const snapshot = "Download recovery 1";
    assert.deepEqual(await download(a, snapshot), original);
    assert.deepEqual(await download(a), original);
    await a.locator(".cm-content").focus();
    await a.keyboard.insertText("second");
    const current = Buffer.from(start.replace("x", "firstsecondx"));
    assert.deepEqual(await download(a), current);
    assert.deepEqual(await download(a, snapshot), original);
    reject();
    await a.getByRole("dialog", { name: "Access ended" }).getByRole("button", { name: "Close", exact: true }).click();
    assert.deepEqual(await download(a), current);
    assert.deepEqual(await download(a, snapshot), original);
    assert.equal(w.folder.read(file), "replacement");
  });

test("a missing stream registration can rejoin without losing a draft", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 1);
  await a.locator(".cm-content").focus();
  await a.route(
    "**/save",
    async (route) => {
      const response = await route.fetch({
        postData: { ...route.request().postDataJSON(), window: crypto.randomUUID() },
      });
      assert.equal(response.status(), 409);
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const joined = a.waitForResponse("**/join");
  await a.keyboard.press("ControlOrMeta+s");
  await joined;
  await a.locator(".cm-content").focus();
  await a.keyboard.insertText("back");
  await a.getByText("saved", { exact: true }).waitFor();
  assert.equal(w.folder.read(file), start.replace("x", "backx"));
});

test("Ctrl S saves a shared script once, with the focus in the script and in Files", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 1);
  let saves = 0;
  a.on("request", (r) => {
    if (new URL(r.url()).pathname === "/save") saves++;
  });
  const saved = async (what: string, press: () => Promise<unknown>) => {
    const before = saves;
    const answer = a.waitForResponse("**/save");
    await press();
    assert.equal((await answer).status(), 200, what);
    await a.waitForTimeout(200); // a second one would have gone at once
    assert.equal(saves - before, 1, what);
  };
  await a.locator(".cm-content").focus();
  await saved("in the script", () => a.keyboard.press("ControlOrMeta+s"));
  await a.getByRole("treeitem", { name: file }).focus();
  await saved("in Files", () => a.keyboard.press("ControlOrMeta+s"));
});

/** `text` pasted into the script; with `then`, that is clicked at once, before the server can have answered. */
const paste = (page: import("playwright-core").Page, text: string, then?: string) =>
  page.evaluate(
    ([text, then]) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text as string);
      document
        .querySelector(".cm-content")!
        .dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
      const rows = [...document.querySelectorAll<HTMLElement>(".filesp *")];
      if (then) rows.find((row) => !row.children.length && row.textContent === then)!.click();
    },
    [text, then],
  );

test("what can't be saved is said above the script, and leaving it at once waits for that", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const page = await w.open("Sam", 2);
  const bar = page.locator("header"),
    strip = page.locator(".ed .body > [role=status]");
  await bar.getByText("saved", { exact: true }).waitFor();
  const words = await bar.innerText();
  assert.match(words, /File\s+Edit/);
  // the copy takes a moment, as on a loaded computer: the notice's second sentence comes when the server has it
  await page.route("**/keep", async (route) => {
    await new Promise((r) => setTimeout(r, 1000));
    await route.continue();
  });
  await paste(page, "a\0b", "other.jl");
  const said =
    "What you typed can't be saved in this file: it has a character that a text file can't hold. A copy without it is kept.";
  await strip.filter({ hasText: said }).waitFor();
  assert.equal(await strip.textContent(), said);
  await bar.getByText("saved", { exact: true }).waitFor();
  assert.equal(await bar.innerText(), words, "the top bar and its menus stay as they were");
  assert.match(await page.locator(".cm-content").innerText(), /^x = 1/);
  assert.equal(w.folder.read(file), start);
  await chooseFile(page, "other.jl");
  await page.locator(".cm-line").filter({ hasText: "a = 3" }).waitFor();
  assert.equal(await strip.count(), 0);
});

test("a copy that the hub can't take stays with the page, and is asked about once when the script is left", {
  skip,
}, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const page = await w.open("Rae", 1);
  await page.route("**/keep", (route) => route.abort());
  await page.getByText("saved", { exact: true }).waitFor();
  await page.locator(".cm-content").focus();
  await paste(page, "x".repeat(9 << 20));
  await page.getByText(/larger than 8 MB\. Download a copy to keep it\.$/).waitFor();
  await page.getByText("saved", { exact: true }).waitFor();
  await page.keyboard.type("b");
  for (let i = 0; i < 100 && w.folder.read(file) === start; i++) await page.waitForTimeout(50);
  assert.equal(w.folder.read(file), start.replace("x", "bx"));
  await page.getByRole("button", { name: "Download recovery 1" }).waitFor();

  const box = page.getByRole("dialog", { name: "Leave with unsaved text?" });
  await chooseFile(page, "other.jl");
  await box.getByRole("button", { name: /^Cancel/ }).click();
  await page.getByRole("button", { name: "Download recovery 1" }).waitFor();
  assert.equal(await page.locator(".cm-line").first().textContent(), "bx = 1");
  // the browser's own question, for a page that closes or goes elsewhere: not on top of this one
  const closes = () => page.evaluate(() => window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
  assert.equal(await closes(), false);
  await chooseFile(page, "other.jl");
  let leave: (() => void) | undefined;
  await page.route("**/leave", async (route) => {
    await new Promise<void>((done) => {
      leave = done;
    });
    await route.continue();
  });
  await box.getByRole("button", { name: /^Leave/ }).click();
  for (let i = 0; i < 100 && !leave; i++) await page.waitForTimeout(50);
  assert.equal(await closes(), true);
  leave?.();
  await page.unroute("**/leave");
  await page.locator(".cm-line").filter({ hasText: "a = 3" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Download recovery 1" }).count(), 0);
  await chooseFile(page, file);
  await page.locator(".cm-line").filter({ hasText: "bx = 1" }).waitFor();
  await chooseFile(page, "other.jl");
  await page.locator(".cm-line").filter({ hasText: "a = 3" }).waitFor();
  assert.equal(await box.count(), 0);
});

test("Leave, for text the hub hasn't saved, isn't asked a second time by the browser", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const page = await w.open("Rae", 1, async (p) => {
    await p.addInitScript(
      `${PAPERBOAT_WINDOW} window.paperboatWindow.onLeave = (ask) => { window.leave = ask; return () => {}; };`,
    );
  });
  await page.getByText("saved", { exact: true }).waitFor();
  await page.context().setOffline(true);
  await page.locator(".cm-content").focus();
  await page.keyboard.type("b");
  await page.getByText("Disconnected", { exact: true }).waitFor();
  const asks = () => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
  assert.equal(await asks(), true);
  // what the window does before it takes this page elsewhere; the page it goes to would hear beforeunload first
  await page.evaluate(() =>
    (globalThis as unknown as { leave: (go: () => void) => void }).leave(() =>
      Object.assign(globalThis, { asked: !window.dispatchEvent(new Event("beforeunload", { cancelable: true })) }),
    ),
  );
  await page
    .getByRole("dialog", { name: "Leave with unsaved text?" })
    .getByRole("button", { name: /^Leave/ })
    .click();
  assert.equal(await page.evaluate(() => (globalThis as unknown as { asked?: boolean }).asked), false);
  // what is typed after that is unsaved again
  await page.locator(".cm-content").focus();
  await page.keyboard.type("c");
  for (let i = 0; i < 100 && !(await asks()); i++) await page.waitForTimeout(50);
  assert.equal(await asks(), true);
});

for (const outcome of ["success", "retry", "newer"])
  test(`switch waits for checked leave and reconciles ${outcome}`, { skip, timeout: 30000 }, async (t) => {
    const w = await windows();
    t.after(() => w.close());
    const a = await w.open("Rae", 1),
      b = await w.open("Sam", 2);
    let deliver: (() => void) | undefined;
    await b.routeWebSocket("**/socket?*", (ws) => {
      const server = ws.connectToServer();
      server.onMessage((msg) => {
        if (typeof msg === "string" && msg.includes('"live-held"') && !deliver) deliver = () => ws.send(msg);
        else if (outcome !== "success" || typeof msg !== "string" || !msg.includes('"live-saved"')) ws.send(msg);
      });
    });
    const connected = b.waitForEvent("websocket", (s) => s.url().includes("/socket?"));
    await b.reload();
    await connected;
    await b.getByText("saved", { exact: true }).waitFor();
    const target = w.folder.resolve(file);
    fs.chmodSync(target, 0o444);
    await a.locator(".cm-content").focus();
    await a.keyboard.insertText("held");
    await a.getByText(/Write failed/).waitFor();
    await b.getByText("saving", { exact: true }).waitFor();
    if (outcome === "success") fs.chmodSync(target, 0o644);
    const leaves: boolean[] = [];
    let release!: () => void;
    const wait = new Promise<void>((r) => {
      release = r;
    });
    let delayed!: (ok: boolean) => void;
    const pending = new Promise<boolean>((r) => {
      delayed = r;
    });
    await b.route("**/leave", async (route) => {
      leaves.push(route.request().postDataJSON().flush);
      const response = await route.fetch();
      if (leaves.length === 1) {
        delayed((await response.json()).saved);
        await wait;
      }
      await route.fulfill({ response });
    });
    await chooseFile(b, "other.jl");
    try {
      assert.equal(await pending, outcome === "success");
      await b.locator(".cm-line").filter({ hasText: "held" }).waitFor();
      assert.ok(deliver);
      deliver();
      await b.getByText(/Write failed/).waitFor();
      if (outcome !== "success") {
        fs.chmodSync(target, 0o644);
        await a.getByText("Retry save", { exact: true }).click();
        await b.getByText("saved", { exact: true }).waitFor();
        if (outcome === "newer") {
          fs.chmodSync(target, 0o444);
          await a.locator(".cm-content").focus();
          await a.keyboard.insertText("next");
          await b.getByText(/Write failed/).waitFor();
        }
      }
    } finally {
      release();
    }
    const disk = start.replace("x", "heldx");
    if (outcome === "newer") {
      // "Write failed" shows from before this press, so its answer is waited for: a press still on its way as the file
      // turns writable saves it, and takes the key from under the next one
      const refused = b.waitForResponse((r) => r.url().endsWith("/save"));
      await b.getByText("Retry save", { exact: true }).click();
      assert.equal((await (await refused).json()).saved, false);
      await b.getByText(/Write failed/).waitFor();
      assert.equal(w.folder.read(file), disk);
      await b.getByText("Download copy").waitFor();
      fs.chmodSync(target, 0o644);
      await b.getByText("Retry save", { exact: true }).click();
      await b.getByText("saved", { exact: true }).waitFor();
      await chooseFile(b, "other.jl");
    }
    await b.locator(".cm-line").filter({ hasText: "a = 3" }).waitFor();
    assert.deepEqual(leaves, [true, false]);
    await chooseFile(b, file);
    await b.locator(".cm-line").filter({ hasText: "held" }).waitFor();
    assert.equal(w.folder.read(file), outcome === "newer" ? disk.replace("held", "heldnext") : disk);
  });
test("a failed write is held, retried and recovered before replacement", (t) => {
  const folder = fixture();
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  const scope = { workspace: folder.root, window: "one", actor: "first", document: file };
  const doc = liveDocument(
    folder,
    file,
    (s) => s.actor === scope.actor,
    () => {},
  );
  const body = { ...doc.head(), steps: [ChangeSet.of({ from: 0, insert: "a" }, doc.size()).toJSON()], batch: "one" };
  assert.equal(doc.handle({ ...scope, actor: "peer" }, "steps", body).status, 403);
  fs.chmodSync(folder.resolve(file), 0o444);
  const acceptance = doc.handle(scope, "steps", body);
  assert.equal(acceptance.status, 200);
  assert.deepEqual(acceptance.body, { session: body.session, epoch: body.epoch, version: body.version + 1 });
  assert.equal(doc.handle(scope, "steps", body).status, 200);
  assert.equal(doc.handle(scope, "join", {}).body?.saved, false);
  assert.equal(folder.read(file), start);
  fs.chmodSync(folder.resolve(file), 0o644);
  assert.equal(doc.handle(scope, "save", body).status, 409);
  assert.equal(doc.handle(scope, "leave", { ...body, flush: true }).status, 409);
  assert.equal(folder.read(file), start);
  assert.equal(doc.handle(scope, "save", doc.head()).body?.saved, true);
  assert.equal(folder.read(file), start.replace("x", "ax"));
  fs.chmodSync(folder.resolve(file), 0o444);
  doc.handle(scope, "steps", { ...doc.head(), steps: [ChangeSet.of({ from: 0, insert: "b" }, doc.size()).toJSON()] });
  const held = doc.head();
  const failure = doc.handle(scope, "leave", { ...held, flush: true });
  assert.deepEqual(failure.body, doc.head());
  assert.equal(failure.body?.saved, false);
  fs.chmodSync(folder.resolve(file), 0o644);
  folder.write(file, "replaced");
  assert.equal(doc.handle(scope, "leave", { ...held, flush: true }).status, 409);
  assert.equal(doc.handle(scope, "save", { ...held, version: 0 }).status, 409);
  assert.equal(folder.read(file), "replaced");
  const success = doc.handle(scope, "leave", { ...doc.head(), flush: true });
  assert.deepEqual(success.body, doc.head());
  assert.equal(success.body?.saved, true);
  assert.equal(doc.head().epoch, 2);
  assert.equal(doc.content(), "replaced");
  const drafts = path.join(folder.data, "recovery");
  assert.ok(
    fs
      .readdirSync(drafts, { recursive: true, encoding: "utf8" })
      .some((n) => n.endsWith(".jl") && fs.readFileSync(path.join(drafts, n), "utf8") === start.replace("x", "bax")),
  );
  assert.equal(doc.handle(scope, "steps", body).body?.resync, true);
  fs.unlinkSync(folder.resolve(file));
  assert.equal(doc.handle(scope, "steps", body).status, 409);
  assert.ok(!fs.existsSync(folder.resolve(file)));
});

test("what is typed while the host's own window writes the file stays, and so does what it wrote", async (t) => {
  const folder = fixture();
  t.after(() => fs.rmSync(folder.root, { recursive: true, force: true }));
  const scope = { workspace: folder.root, window: "one", actor: "first", document: file };
  const doc = liveDocument(
    folder,
    file,
    () => true,
    () => {},
  );
  const type = (words: string) =>
    doc.handle(scope, "steps", {
      ...doc.head(),
      steps: [ChangeSet.of({ from: 0, insert: words }, doc.size()).toJSON()],
      batch: words,
    });
  const other = await otherWriter(folder.resolve(file), "y = 2", "y = 22");
  // the window's change came first: the page puts its words after it, and sends them again
  assert.equal(type("# one\n").status, 409);
  assert.equal(type("# one\n").status, 200);
  assert.equal(await other.done, 0);
  assert.equal(folder.read(file).replaceAll("\r", ""), `\ufeff# one\nx = 1\ny = 22\nz = 3`);
  assert.deepEqual(
    fs.readdirSync(folder.root).filter((name) => name.endsWith(".writing")),
    [],
  );
});

async function windows(julia?: { control: Control; home: string }) {
  const browser = await launch();
  const folder = fixture();
  const sessions = new Map<string, Access>();
  const shared = serveShared(folder, (req) => sessions.get(req.headers.cookie ?? ""), julia?.control, julia?.home);
  await listening(shared.server);
  const url = `http://127.0.0.1:${portOf(shared.server)}/`;
  async function open(
    name: string,
    color: number,
    before?: (page: import("playwright-core").Page) => Promise<void>,
    execute = false,
  ) {
    const value = crypto.randomUUID();
    sessions.set(`session=${value}`, {
      name,
      color,
      execute,
      session: crypto.randomUUID(),
    });
    const ctx = await browser.newContext({ viewport: { width: color === 1 ? 950 : 1250, height: 540 } });
    await ctx.addCookies([{ name: "session", value, url, httpOnly: true }]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(7500);
    page.on("pageerror", (e) => console.error(e.message));
    // a route that never matches holds interception on from the start. Turned on by a test's own route in a page that
    // runs, it can come too late for the next request: that one goes to the server, and Playwright never tells of it
    await page.route("**/none", (route) => route.continue());
    await before?.(page);
    await page.goto(`${url}?open=${file}`);
    return page;
  }
  return {
    url,
    folder,
    sessions,
    open,
    async close() {
      await browser.close();
      shared.close();
      fs.rmSync(folder.root, { recursive: true, force: true });
    },
  };
}
async function chooseFile(page: import("playwright-core").Page, name: string) {
  const key = page.locator("header .board-key");
  if (name === board || (await key.getAttribute("aria-pressed")) === "true") {
    await key.click();
    if (name === board) return;
    await page.locator(".ed .cm-content").waitFor();
  }
  await page.locator(".filesp").getByText(name, { exact: true }).first().click();
}
test("two signed-in windows type, undo locally, reconnect, change the hub's Boards and reopen", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  assert.equal((await fetch(`${w.url}access`)).status, 401);
  const [a, b] = await Promise.all([w.open("Rae", 1), w.open("Sam", 2)]);
  const editor = ".cm-content";
  const wait = async () => {
    for (const page of [a, b])
      await page
        .locator("header [role=status]")
        .filter({ hasText: /^saved$/ })
        .waitFor();
  };
  const text = async (page: typeof a) => page.locator(".cm-line").allTextContents();
  const until = async (page: typeof a, word: string) =>
    page.waitForFunction((word) => document.querySelector(".cm-content")?.textContent?.includes(word), word);
  await Promise.all([a, b].map((p) => p.locator(editor).waitFor()));
  await Promise.all(
    [a, b].map(async (p, i) => {
      await p.locator(editor).focus();
      await p.keyboard.press(i ? "ControlOrMeta+End" : "ControlOrMeta+Home");
      await p.keyboard.insertText(i ? "beta" : "alpha");
    }),
  );
  await until(a, "beta");
  await until(b, "alpha");
  await wait();
  assert.deepEqual(await text(a), await text(b));
  assert.equal(w.folder.read(file), `${start.replace("x", "alphax")}beta`);
  await a.keyboard.press("ControlOrMeta+z");
  await b.waitForFunction(() => !document.querySelector(".cm-content")?.textContent?.includes("alpha"));
  await wait();
  assert.equal(w.folder.read(file), `${start}beta`);
  await b.context().setOffline(true);
  await b.keyboard.insertText("offline");
  await a.keyboard.insertText("peer");
  await a.waitForTimeout(300);
  await b.context().setOffline(false);
  await until(a, "offline");
  await until(b, "peer");
  await wait();
  assert.deepEqual(await text(a), await text(b));
  assert.equal(w.folder.read(file), `${start.replace("x", "peerx")}betaoffline`);
  // one makes a Board and the other renames it: both see it, and its file is the hub's
  for (const p of [a, b]) await chooseFile(p, board);
  await a.getByRole("button", { name: "More on this Board" }).click();
  await a.getByRole("menuitem", { name: "New board" }).click();
  await b.getByRole("tab", { name: /Board 2/ }).click();
  await b.getByRole("button", { name: "More on this Board" }).click();
  await b.getByRole("menuitem", { name: "Rename…" }).click();
  await b.getByRole("textbox", { name: "The Board's name" }).fill("Runs");
  await b.keyboard.press("Enter");
  await a.getByRole("tab", { name: /Runs/ }).waitFor();
  await b.getByRole("tab", { name: /Runs/, selected: true }).waitFor();
  // an empty Board says where it is kept in the hub, not on the host's computer
  await a.getByText(/Its cards are kept in the folder, in \.paperboat\/julix\/boards\/(plots|runs)\.toml\./).waitFor();
  const made = () => BOARDS.parseBoard(w.folder.read(".paperboat/julix/boards/runs.toml")).name;
  assert.equal(made(), "Runs");
  await a.reload();
  await a.locator(".cm-content").waitFor();
  await chooseFile(a, board);
  await a.getByRole("tab", { name: /Runs/ }).waitFor();
  await chooseFile(a, file);
  await until(a, "offline");
  assert.deepEqual(await text(a), ["peerx = 1", "y = 2", "z = 3betaoffline"]);
});

test("a replacement during Save survives a delayed failure, retry and reopen", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 1),
    b = await w.open("Sam", 2);
  const target = w.folder.resolve(file);
  await b.locator(".cm-content").waitFor();
  await a.locator(".cm-content").focus();
  fs.chmodSync(target, 0o444);
  await a.keyboard.insertText("pending");
  for (const p of [a, b]) await p.getByText(/Write failed/).waitFor();
  fs.chmodSync(target, 0o644);
  const rename = fs.renameSync;
  const replacement = "fresh = 2\r\n";
  let replace = true;
  t.mock.method(fs, "renameSync", (from: fs.PathLike, to: fs.PathLike) => {
    rename(from, to);
    if (replace && to === target) {
      replace = false;
      fs.writeFileSync(target, replacement);
    }
  });
  let release!: () => void;
  const delay = new Promise<void>((resolve) => {
    release = resolve;
  });
  let failed!: (receipt: Record<string, unknown>) => void;
  const waiting = new Promise<Record<string, unknown>>((resolve) => {
    failed = resolve;
  });
  await a.route(
    "**/save",
    async (route) => {
      const response = await route.fetch();
      failed(await response.json());
      await delay;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const sent = a.waitForRequest("**/save");
  const delivered = a.waitForResponse("**/save");
  await a.getByText("Retry save", { exact: true }).click();
  const request = (await sent).postDataJSON(),
    failure = await waiting;
  try {
    assert.equal(replace, false);
    assert.equal(failure.saved, false);
    assert.equal(failure.session, request.session);
    assert.equal(failure.epoch, request.epoch);
    assert.equal(failure.version, 1);
    assert.equal(failure.version, request.version);
    assert.equal(w.folder.read(file), replacement);
    for (const p of [a, b]) await p.locator(".cm-line").filter({ hasText: "fresh" }).waitFor();
    await b.locator(".cm-content").focus();
    await b.keyboard.press("ControlOrMeta+Home");
    fs.chmodSync(target, 0o444);
    await b.keyboard.insertText("next");
    await b.getByText(/Write failed/).waitFor();
    fs.chmodSync(target, 0o644);
    const retried = b.waitForResponse("**/save");
    await b.getByText("Retry save", { exact: true }).click();
    const success = await (await retried).json();
    assert.equal(success.saved, true);
    assert.equal(success.session, request.session);
    assert.equal(success.epoch, request.epoch + 1);
    assert.equal(success.version, request.version);
    await a.getByText("saved", { exact: true }).waitFor();
  } finally {
    release();
  }
  await (await delivered).finished();
  await a.getByText("saved", { exact: true }).waitFor();
  await a.reload();
  await a.locator(".cm-line").filter({ hasText: "nextfresh" }).waitFor();
  assert.equal(w.folder.read(file), `next${replacement}`);
});

test("closing a shared hub's window: the script the hub hasn't written is named, and Save writes it or says why it can't", {
  skip,
  timeout: 45_000,
}, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  // while set, a Save waits on its way to the host; `cut`: it never gets there; `joining`: nor does the page's next join
  let hold: Promise<void> | undefined,
    joining: Promise<void> | undefined,
    asked = false,
    cut = false;
  const a = await w.open("Rae", 1, async (page) => {
    await page.addInitScript(TOLD);
    await page.route("**/join", async (route) => {
      await joining;
      await route.continue();
    });
    await page.route("**/save", async (route) => {
      if (cut) return route.abort();
      if (hold) {
        asked = true;
        await hold;
      }
      await route.continue();
    });
  });
  await a.getByText("saved", { exact: true }).waitFor();
  await named(a, []);
  const type = async (page: typeof a, text: string) => {
    await page.locator(".cm-content").focus();
    await page.keyboard.insertText(text);
  };
  const target = w.folder.resolve(file);
  fs.chmodSync(target, 0o444);
  await type(a, "held");
  await a.getByText(/Write failed/).waitFor();
  await named(a, [file]);
  assert.notEqual(await saveNamed(a), "saved");
  assert.equal(w.folder.read(file), start);
  cut = true;
  assert.equal(await saveNamed(a), "Disconnected");
  let joined!: () => void;
  joining = new Promise<void>((r) => {
    joined = r;
  });
  cut = false;
  await a.waitForFunction(() => !document.querySelector("header [role=status]")?.textContent?.includes("Disconnected"));
  fs.chmodSync(target, 0o644);
  // a Save while the page is still joining again: it waits for the hub's answer, not the earlier write's
  const again = saveNamed(a);
  await a.waitForTimeout(500);
  joined();
  assert.equal(await again, "saved");
  await named(a, []);
  assert.equal(w.folder.read(file), start.replace("x", "heldx"));

  // the Retry save key likewise, pressed once while the page joins again
  fs.chmodSync(target, 0o444);
  await type(a, "more");
  await a.getByText(/Write failed/).waitFor();
  cut = true;
  assert.equal(await saveNamed(a), "Disconnected");
  joining = new Promise<void>((r) => {
    joined = r;
  });
  cut = false;
  await a.waitForFunction(() => !document.querySelector("header [role=status]")?.textContent?.includes("Disconnected"));
  fs.chmodSync(target, 0o644);
  await a.getByText("Retry save", { exact: true }).click();
  await a.waitForTimeout(500);
  joined();
  await named(a, []);
  assert.equal(w.folder.read(file), start.replace("x", "heldmorex"));

  // another types on before the Save gets there: the hub has what was asked for, so that is no failure
  const b = await w.open("Sam", 2);
  await b.locator(".cm-content").waitFor();
  let release!: () => void;
  hold = new Promise<void>((r) => {
    release = r;
  });
  await type(a, "mine");
  await named(a, [file]);
  const saving = saveNamed(a);
  for (let i = 0; i < 100 && !asked; i++) await a.waitForTimeout(50);
  assert.ok(asked, "the Save is on its way");
  await type(b, "theirs");
  await a.waitForFunction(() => document.querySelector(".cm-content")?.textContent?.includes("theirs"));
  release();
  assert.equal(await saving, "saved");
  await named(a, []);
});

test("joining a held edit cannot claim Saved and a replacement wins after retry", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 1);
  await a.locator(".cm-content").focus();
  fs.chmodSync(w.folder.resolve(file), 0o444);
  await a.keyboard.insertText("pending");
  await a.getByText(/Write failed/).waitFor();
  const b = await w.open("Sam", 2);
  await b.getByText(/Write failed/).waitFor();
  assert.equal(w.folder.read(file), start);
  fs.chmodSync(w.folder.resolve(file), 0o644);
  await a.getByText("Retry save", { exact: true }).click();
  await b.getByText("saved", { exact: true }).waitFor();
  assert.equal(w.folder.read(file), start.replace("x", "pendingx"));
  w.folder.write(file, "newfile = 2\r\n");
  for (const p of [a, b])
    await p.waitForFunction(() => document.querySelector(".cm-content")?.textContent?.includes("newfile"));
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+z");
  await b.locator(".cm-content").focus();
  await b.keyboard.insertText("p");
  await a.waitForFunction(() => document.querySelector(".cm-content")?.textContent?.includes("pnewfile"));
  assert.equal(w.folder.read(file), "pnewfile = 2\r\n");
});

test("peer anchors follow both views across wrapping, scroll, expiry, switches and sign-out", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const line = `# ${"abcd ".repeat(45)}`;
  const script = `${Array.from({ length: 90 }, (_, i) => (i === 10 ? line : `# line ${i}`)).join("\n")}\n`;
  w.folder.write(file, script);
  let quiet = false;
  let disconnect: () => Promise<void> = async () => {
    throw new Error("Missing socket");
  };
  let sockets = 0;
  const a = await w.open("Rae", 1, async (p) => {
    await p.routeWebSocket("**/socket?*", (ws) => {
      const server = ws.connectToServer();
      sockets++;
      disconnect = async () => {
        await Promise.all([ws.close(), server.close()]);
      };
      ws.onMessage((m) => {
        if (!quiet || typeof m !== "string" || JSON.parse(m).type !== "presence") server.send(m);
      });
    });
  });
  const b = await w.open("Sam", 2);
  await a.setViewportSize({ width: 950, height: 850 });
  await b.setViewportSize({ width: 1710, height: 840 });
  await a.keyboard.press("ControlOrMeta+,");
  await a.getByText("Editor", { exact: true }).last().click();
  await a.getByRole("switch", { name: "Wrap lines" }).click();
  await a.keyboard.press("Escape");
  for (const p of [a, b]) {
    await p.locator(".cm-content").waitFor();
    await p.evaluate(() => document.fonts.ready.then(() => {}));
    await p.locator(".cm-scroller").evaluate(
      (el, n) => {
        el.scrollTop = n;
      },
      p === a ? 100 : 35,
    );
  }
  // where the words are and, when a mark is asked about, where it is: read together, so that both are of one layout
  const coord = async (p: typeof a, index: number, mark?: string) =>
    p
      .locator(".cm-line")
      .filter({ hasText: "abcd" })
      .evaluate(
        (el, { offset, mark }) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode();
          while (node && offset > (node.textContent?.length ?? 0)) {
            offset -= node.textContent?.length ?? 0;
            node = walker.nextNode();
          }
          if (!node) throw new Error("Missing code");
          const r = document.createRange();
          r.setStart(node, offset);
          r.collapse(true);
          const box = r.getBoundingClientRect();
          const shown = mark ? document.querySelector(mark)?.getBoundingClientRect() : undefined;
          return {
            x: box.x,
            y: box.y + box.height / 2,
            bottom: box.bottom,
            mark: shown && { left: shown.left, top: shown.top, width: shown.width, height: shown.height },
            // said when a mark stays away: whether the editor moved or scrolled
            editorTop: document.querySelector(".cm-editor")?.getBoundingClientRect().top,
            scrollTop: document.querySelector(".cm-scroller")?.scrollTop,
          };
        },
        { offset: index, mark },
      );
  async function point(from: typeof a, to: typeof a, name: string) {
    const start = await coord(from, 115);
    await from.mouse.move(start.x + 1, start.y);
    await from.mouse.click(start.x + 1, start.y);
    await from.keyboard.press("Shift+ArrowLeft");
    await from.keyboard.press("Shift+ArrowLeft");
    for (const [mark, index] of [
      ["pointer", 115],
      ["caret", 113],
    ] as const) {
      const selector = mark === "pointer" ? ".peer-pointer" : `.pb-text-peer-${mark}`;
      const target = to.locator(selector);
      await target.waitFor();
      // the words are read again each time: a line that comes over the editor or a scroll that is put back moves them,
      // and the mark with them
      for (const end = Date.now() + 7500; ; await new Promise((r) => setTimeout(r, 50))) {
        const at = await coord(to, index, selector);
        const r = at.mark;
        const there =
          !!r &&
          (mark === "pointer"
            ? Math.abs(r.left + r.width / 2 - at.x) < 3 && Math.abs(r.top - at.bottom) < 2
            : Math.abs(r.left - at.x) < 3 && Math.abs(r.top + r.height / 2 - at.y) < 4);
        if (there) break;
        assert.ok(Date.now() < end, `${name}'s ${mark} is not at its words: ${JSON.stringify(at)}`);
      }
      assert.equal(await target.getAttribute("data-name"), name);
    }
    await to.locator(".pb-text-peer-selection").first().waitFor();
    return to.locator(".pb-text-peer-caret").evaluate((el) => getComputedStyle(el).color);
  }
  const color = await point(a, b, "Rae");
  assert.notEqual(await point(b, a, "Sam"), color);
  assert.equal(w.folder.read(file), script);
  const before = sockets;
  await disconnect();
  await b.locator(".pb-text-peer-caret").waitFor({ state: "detached" });
  await b.locator(".pb-text-peer-caret").waitFor();
  assert.ok(sockets > before);
  quiet = true;
  await b.locator(".pb-text-peer-caret").waitFor({ state: "detached", timeout: 10000 });
  quiet = false;
  await a.keyboard.press("ArrowRight");
  await b.locator(".pb-text-peer-caret").waitFor();
  await chooseFile(a, "other.jl");
  await a.locator(".cm-line").filter({ hasText: "a = 3" }).waitFor();
  await b.locator(".pb-text-peer-caret").waitFor({ state: "detached" });
  await a.locator(".cm-content").focus();
  assert.equal(await a.locator(".peer-pointer").count(), 0);
  await chooseFile(a, file);
  await a.locator(".cm-line").filter({ hasText: "abcd" }).waitFor();
  await a.locator(".cm-content").focus();
  await b.locator(".pb-text-peer-caret").waitFor();
  await a.reload();
  await a.locator(".cm-content").focus();
  await b.locator(".pb-text-peer-caret").waitFor();
  for (const [k, s] of w.sessions) if (s.name === "Rae") w.sessions.delete(k);
  await a.getByRole("dialog", { name: "Access ended" }).waitFor();
  await b.locator(".pb-text-peer-caret").waitFor({ state: "detached" });
  assert.equal(w.folder.read(file), script);
});

test("shared Edit keys stay local and use the same editor and save command", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 2);
  const b = await w.open("Sam", 1);
  const editor = a.locator(".ed .cm-content");
  await editor.waitFor();
  await b.locator(".ed .cm-content").waitFor();
  const menu = (p: typeof a) => p.getByRole("menubar").getByRole("menuitem", { name: "Edit", exact: true }).click();
  const key = (p: typeof a, mode: string) => p.getByRole("menuitemcheckbox", { name: `Editor keys: ${mode}` });
  const choose = async (mode: string) => {
    await menu(a);
    await key(a, mode).click();
    await editor.focus();
  };
  let typed = 0;
  for (const [mode, marker] of [
    ["Vim", "vim"],
    ["Helix", "helix"],
  ]) {
    await choose(mode);
    await a.keyboard.press("i");
    await a.keyboard.type(marker);
    await a.keyboard.press("Escape");
    // The first Escape may close the completion list.
    if (mode === "Helix") await a.keyboard.press("Escape");
    const saved = a.waitForResponse("**/save");
    await a.keyboard.type(":w");
    await a.keyboard.press("Enter");
    assert.ok((await saved).ok());
    await b.locator(".cm-line").filter({ hasText: marker }).waitFor();
    const text = w.folder.read(file);
    assert.ok(text.includes(marker));
    // neither `i` nor `:w` is text: by the length, as `helix` lands inside `vim`, where the change of keys left the caret
    typed += marker.length;
    assert.equal(text.length, start.length + typed);
    assert.ok(!text.includes(":w"));
  }
  await menu(b);
  assert.equal(await key(b, "Standard").getAttribute("aria-checked"), "true");
  await choose("Standard");
  await a.keyboard.type("i");
  // "saved" may still be the word for the save before: this one's is there once the file has the letter
  const whole = start.length + "vimhelixi".length;
  for (let i = 0; i < 200 && w.folder.read(file).length < whole; i++) await a.waitForTimeout(50);
  await a.getByText("saved", { exact: true }).waitFor();
  assert.equal(w.folder.read(file).length, whole);
});

test("a run starts when the other person types while its save is answered", { skip }, async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "pbd-"));
  const d = await daemon(home);
  const w = await windows({ control: new Control(d.sock, false), home });
  t.after(async () => {
    await w.close();
    d.close();
    fs.rmSync(home, { recursive: true, force: true });
  });
  const a = await w.open("Rae", 1, undefined, true);
  const b = await w.open("Sam", 2);
  for (const p of [a, b]) await p.locator(".ed .cm-content").waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+End");
  await a.keyboard.insertText("# mine");
  await a.getByText("saved", { exact: true }).waitFor();
  // the answer to the run's save is on its way while Sam's words come in
  await a.route(
    "**/save",
    async (route) => {
      const response = await route.fetch();
      assert.equal((await response.json()).saved, true);
      await b.locator(".cm-content").focus();
      await b.keyboard.press("ControlOrMeta+Home");
      await b.keyboard.insertText("theirs ");
      await a.locator(".cm-line").filter({ hasText: "theirs" }).waitFor();
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const run = a.waitForRequest("**/api/run", { timeout: 5000 });
  await a.keyboard.press("F5");
  await run;
});

test("a guest who may run code sets breakpoints; one who may not is offered no debugger", { skip }, async (t) => {
  // the hub's session is a stand-in paperboatd's: nothing here runs
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "pbd-"));
  const d = await daemon(home);
  const w = await windows({ control: new Control(d.sock, false), home });
  t.after(async () => {
    await w.close();
    d.close();
    fs.rmSync(home, { recursive: true, force: true });
  });
  const a = await w.open("Rae", 1);
  const b = await w.open("Sam", 2, undefined, true);
  for (const p of [a, b]) await p.locator(".ed .cm-content").waitFor();
  /** The rows of the Kernel menu and of Settings › Shortcuts that are the debugger's. */
  const debugRows = async (p: typeof a) => {
    await p.getByRole("menubar").getByRole("menuitem", { name: "Kernel", exact: true }).click();
    const menu = await p.getByRole("menu").locator("[role^=menuitem]").allTextContents();
    await p.keyboard.press("Escape");
    await p.keyboard.press("ControlOrMeta+,");
    await p.getByRole("dialog").getByText("Shortcuts", { exact: true }).click();
    const keys = await p.locator(".key-row").allTextContents();
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "detached" });
    assert.ok(menu.length && keys.length);
    const debug = (row: string) => /debug|breakpoint|^Step /i.test(row);
    return { menu: menu.filter(debug).length, keys: keys.filter(debug).length };
  };
  assert.deepEqual(await debugRows(a), { menu: 0, keys: 0 });
  assert.equal(await a.locator(".cm-bps").count(), 0);
  assert.deepEqual(await debugRows(b), { menu: 1, keys: 8 });
  /** The line the breakpoint's dot stands beside, 0 with none. */
  const dotLine = () =>
    b.evaluate(() => {
      const dot = [...document.querySelectorAll(".cm-bps .bp")].find(
        (d) => getComputedStyle(d).visibility !== "hidden",
      );
      if (!dot) return 0;
      const { top, height } = dot.getBoundingClientRect();
      const lines = [...document.querySelectorAll(".ed .cm-line")];
      return lines.findIndex((l) => l.getBoundingClientRect().bottom > top + height / 2) + 1;
    });
  await b.locator(".ed .cm-content").focus();
  await b.keyboard.press("ControlOrMeta+Home");
  await b.keyboard.press("F9");
  await b.locator(".cm-bps .bp:visible").waitFor();
  assert.equal(await dotLine(), 1);
  // another's line above it: the breakpoint stays on its own line
  await a.locator(".ed .cm-content").focus();
  await a.keyboard.press("ControlOrMeta+Home");
  await a.keyboard.press("Enter");
  await b.waitForFunction(() => document.querySelector(".ed .cm-line")?.textContent === "");
  for (let i = 0; i < 100 && (await dotLine()) !== 2; i++) await b.waitForTimeout(50);
  assert.equal(await dotLine(), 2);
});

test("Files, tabs and Board keys open the hub's files, never a hidden one, with checked saves", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  w.folder.create(".hidden/secret.jl", "secret");
  const a = await w.open("Rae", 1, async (page) => {
    await page.addInitScript(() => {
      localStorage.setItem("julix.tabs", JSON.stringify([".hidden/secret.jl"]));
      localStorage.setItem("julix.current", JSON.stringify(".hidden/secret.jl"));
    });
  });
  const tree = a.locator(".filesp");
  await a.locator(".ed .cm-content").waitFor();
  await tree.getByRole("treeitem", { name: /src/ }).first().click();
  await tree.getByText("third.jl", { exact: true }).click();
  await a.locator(".cm-line").filter({ hasText: "z = 4" }).waitFor();
  // the Board's own note, in its layer, says where its file is kept
  assert.equal(
    await a
      .locator(".filesp, .ed")
      .getByText(/secret|toml/)
      .count(),
    0,
  );
  const tabs = a.getByRole("tablist", { name: "Open scripts" });
  await tabs.getByText(file, { exact: true }).click();
  await a.locator(".cm-line").filter({ hasText: "x = 1" }).waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.insertText("#");
  await a.keyboard.press("ControlOrMeta+s");
  await a.getByText("saved", { exact: true }).waitFor();
  assert.equal(w.folder.read(file), start.replace("x", "#x"));
  await a.keyboard.press("Alt+b");
  await a.locator(".board-layer-board").waitFor();
  await a.keyboard.press("Alt+b");
  await a.locator(".cm-line").filter({ hasText: "#x = 1" }).waitFor();
  assert.equal(await a.evaluate(() => localStorage.getItem("julix.tabs")), JSON.stringify([".hidden/secret.jl"]));
});

/** For a failure's log (julix#509): what a window's session holds of its script, read off React's own tree, and what
 *  the host answers when that window joins. */
const whatItHolds = (page: import("playwright-core").Page) =>
  page
    .evaluate(async () => {
      // the editor's own elements are CodeMirror's: up from them to the first one React made, then to who holds the file
      let el = document.querySelector(".cm-content") as any;
      const made = (n: object) => Object.keys(n).find((k) => k.startsWith("__reactFiber"));
      while (el && !made(el)) el = el.parentElement;
      let fiber = el?.[made(el) as string];
      while (fiber && !fiber.memoizedProps?.connection) fiber = fiber.return;
      const { id, session: s } = fiber.memoizedProps.connection;
      const { epoch, version, written, unconfirmed } = s.live;
      const window = {
        ...{ path: s.path, session: s.session, epoch, version, written, unconfirmed: unconfirmed.length },
        ...{ status: s.status(), settling: !!s.settling, held: s.held, early: s.early.length, here: s.here },
        text: s.state.editor.doc.toString(),
      };
      const join = await fetch("join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ window: id, path: s.path, shown: true }),
      });
      return JSON.stringify({ window, host: [join.status, await join.json()] });
    })
    .catch(String);

test("a tab follows its file's new name, with the caret and what was typed", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 1),
    b = await w.open("Sam", 2);
  const saved = async (p: typeof a) => p.getByText("saved", { exact: true }).waitFor();
  await b.locator(".cm-content").waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+End");
  await a.keyboard.insertText(" # one");
  await saved(a);
  fs.renameSync(w.folder.resolve(file), w.folder.resolve("model.jl"));
  for (const page of [a, b]) {
    await page.getByText(`${file} is now model.jl`).waitFor();
    await page.waitForURL(/\?open=model\.jl$/);
    await page.getByRole("tab", { selected: true }).getByText("model.jl", { exact: true }).waitFor();
  }
  // the editor still has the keys, at the same place
  assert.ok(await a.evaluate(() => document.activeElement?.classList.contains("cm-content")));
  await a.keyboard.insertText(" two");
  await b
    .locator(".cm-line")
    .filter({ hasText: "# one two" })
    .waitFor()
    .catch(async (e) => {
      // which half failed: the first window never sent, or the second never took it
      for (const [who, page] of Object.entries({ a, b })) console.log(who, await whatItHolds(page));
      console.log("disk", JSON.stringify(w.folder.read("model.jl")));
      throw e;
    });
  await saved(a);
  assert.equal(w.folder.read("model.jl"), `${start} # one two`);
  // a tab behind the one shown follows its file's next name as it happens, and is chosen by it
  await chooseFile(b, "other.jl");
  await b.locator(".cm-line").filter({ hasText: "a = 3" }).waitFor();
  await saved(b);
  fs.renameSync(w.folder.resolve("model.jl"), w.folder.resolve("swing.jl"));
  await a.getByText("model.jl is now swing.jl").waitFor();
  await b.getByRole("tab").filter({ hasText: "swing.jl" }).click();
  await b.getByRole("tab", { selected: true }).getByText("swing.jl", { exact: true }).waitFor();
  await b.locator(".cm-line").filter({ hasText: "# one two" }).waitFor();
  await saved(b);
});

/** A window that takes the messages of its event streams, or of its live socket, `ms` late, in their order;
 *  `html[data-socket]` once the live socket is open. */
const late = (channel: "events" | "live", ms: number) => async (page: import("playwright-core").Page) => {
  await page.addInitScript(
    ([slow, ms]) => {
      const Base = window.WebSocket;
      const held = (f: (e: Event) => void) => (e: Event) => void setTimeout(() => f(e), ms as number);
      (window as any).WebSocket = class extends Base {
        readonly slow: boolean;
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols);
          const events = new URL(url, location.href).pathname.endsWith("/events");
          this.slow = events === (slow === "events");
          if (!events) super.addEventListener("open", () => document.documentElement.setAttribute("data-socket", ""));
        }
        set onmessage(f: ((e: Event) => void) | null) {
          super.onmessage = f && (this.slow ? held(f.bind(this)) : f);
        }
        addEventListener(type: string, f: any, o?: any) {
          super.addEventListener(type, this.slow && type === "message" ? held(f.bind(this)) : f, o);
        }
      };
    },
    [channel, ms] as const,
  );
};

// A window hears of its file's new name by the event stream and of the others' words by its socket: either can be first.
test("words typed before a window has heard of the new name reach it", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 1),
    b = await w.open("Sam", 2, late("events", 2000));
  const saved = async (p: typeof a) => p.getByText("saved", { exact: true }).waitFor();
  await saved(b);
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+End");
  fs.renameSync(w.folder.resolve(file), w.folder.resolve("model.jl"));
  await a.getByText(`${file} is now model.jl`).waitFor();
  await a.keyboard.insertText(" # one");
  await saved(a);
  await b.getByRole("tab", { selected: true }).getByText("model.jl", { exact: true }).waitFor();
  await b.locator(".cm-line").filter({ hasText: "# one" }).waitFor();
});

test("words sent before a rename that come after it reach the window", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const a = await w.open("Rae", 1),
    b = await w.open("Sam", 2, late("live", 5000));
  const saved = async (p: typeof a) => p.getByText("saved", { exact: true }).waitFor();
  await b.locator("html[data-socket]").waitFor();
  await a.locator(".cm-content").focus();
  await a.keyboard.press("ControlOrMeta+End");
  await a.keyboard.insertText(" # one");
  await saved(a);
  fs.renameSync(w.folder.resolve(file), w.folder.resolve("model.jl"));
  await b.getByRole("tab", { selected: true }).getByText("model.jl", { exact: true }).waitFor();
  await b.locator(".cm-line").filter({ hasText: "# one" }).waitFor();
});

test("a file deleted for good says so above its text, and the top bar stays as it was", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const page = await w.open("Rae", 1);
  await page.getByText("saved", { exact: true }).waitFor();
  fs.rmSync(w.folder.resolve(file));
  const strip = page.locator(".ed [role=status]").filter({ hasText: "This file is no longer there" });
  await strip.waitFor();
  for (const name of ["Save as…", "Download copy"]) await strip.getByRole("button", { name }).waitFor();
  assert.equal(await strip.getByRole("button", { name: "Restore" }).count(), 0);
  assert.equal(
    await page
      .locator("header")
      .getByRole("button", { name: /Download|Save as|Retry save/ })
      .count(),
    0,
  );
  assert.equal(await page.locator("header [role=status]").count(), 0);
  const [copy] = await Promise.all([
    page.waitForEvent("download"),
    strip.getByRole("button", { name: "Download copy" }).click(),
  ]);
  assert.equal(fs.readFileSync(await copy.path(), "utf8"), start);
});

test("a guest who may only edit is told why once: Edit only in the dock, one line on the screen", {
  skip,
}, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const page = await w.open("Rae", 1);
  await page.locator(".cm-content").waitFor();
  const why = "The host hasn't let you run code in this hub. Ask the host to allow it.";
  await page.locator(".cons .clines").getByText(why).waitFor();
  assert.equal(await page.evaluate((s) => document.body.innerText.split(s).length - 1, why), 1, "said once");
  const line = page.getByLabel("Julia expression");
  assert.ok(await line.isDisabled());
  assert.equal(await line.getAttribute("placeholder"), "");
  // the dock: the word, with the sentence under it
  assert.equal((await page.locator(".cons .notch-peek").innerText()).trim(), "Edit only");
  await page.keyboard.press("Control+.");
  const kernel = page.locator(".cons .notch[data-open] .rn-rt");
  assert.equal((await kernel.innerText()).trim(), "Edit only");
  await kernel.hover();
  assert.equal(await page.locator(".bar-tip").innerText(), `Edit only. ${why}`);
  // the Panels key lists the panels this page has: no Figure, no Workspace
  await page.getByRole("button", { name: "Panels: show or hide" }).click();
  const listed = page.getByRole("dialog", { name: "Panels" }).getByRole("group").getByRole("button");
  assert.deepEqual(
    (await listed.allInnerTexts()).map((words) => words.split("\n")[0].trim()),
    ["Files", "REPL"],
  );
});

test("what a guest picks in Settings is still there after a reload", { skip }, async (t) => {
  const w = await windows();
  t.after(() => w.close());
  const page = await w.open("Rae", 1);
  await page.locator(".cm-content").waitFor();
  const looks = () =>
    page.waitForFunction(() => {
      const root = document.documentElement;
      return root.dataset.theme === "dark" && getComputedStyle(root).zoom === "1.25";
    });
  await page.getByRole("menubar").getByRole("menuitem", { name: "File", exact: true }).click();
  await page
    .getByRole("menu")
    .getByRole("menuitem", { name: /^Settings…/ })
    .click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("radio", { name: "Dark" }).click();
  await settings.getByRole("radio", { name: "Large" }).click();
  await looks();
  await page.reload();
  await page.locator(".cm-content").waitFor();
  await looks();
});
