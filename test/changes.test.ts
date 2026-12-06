// Package changes (paperboat#258): the ones that touch a kind Julix uses, in the page's words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { newsNote, packageNews, usedKinds } from "../server/changes.ts";

const changed = {
  event: "packages.changed", kinds: ["julia-package", "toolkit"], from: "launcher",
  added: [{ kind: "julia-package", name: "ControlSystems", version: "1.10.2", owners: ["control"] }, { kind: "toolkit", name: "control", version: "0.3.1", owners: ["control"] }],
  removed: [], packages: [{ name: "control", version: "0.3.1", was: "0.3.0" }],
};

test("the kinds: PAPERBOAT_USES from app open, else Julia packages", () => {
  assert.deepEqual(usedKinds({ PAPERBOAT_USES: "julia-package,example" }), ["julia-package", "example"]);
  assert.deepEqual(usedKinds({}), ["julia-package"]);
});

test("a change to a kind Julix uses: what is ready, by whom; any other is none of Julix's", () => {
  const n = packageNews(changed, ["julia-package"])!;
  assert.deepEqual(n.ready, [{ name: "ControlSystems", version: "1.10.2" }]);   // not the toolkit
  assert.deepEqual(newsNote(n), { title: "ControlSystems 1.10.2 is ready", detail: "from control 0.3.1 · completions refreshed" });
  assert.equal(packageNews({ ...changed, kinds: ["toolkit"] }, ["julia-package"]), null);
  assert.equal(packageNews({ event: "packages.failed", package: "x", why: "y" }, ["julia-package"]), null);   // a refusal changed nothing
  assert.equal(packageNews({ event: "runtime.exited" }, ["julia-package"]), null);
  const gone = packageNews({ ...changed, added: [], removed: [changed.added[0]], packages: [{ name: "control", version: "", was: "0.3.1" }] }, ["julia-package"])!;
  assert.deepEqual(newsNote(gone), { title: "ControlSystems removed", detail: "from control · a running session keeps what it loaded until it restarts" });
});

test("the session passes it to the page as it comes, beside the raw event", async () => {
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const { Sessions } = await import("../server/session.ts");
  const { Folder } = await import("../server/folder.ts");
  const { Control } = await import("../server/control.ts");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "julix-changes-"));
  const control = new Control(path.join(dir, "control.sock"), false);
  const events: Record<string, unknown>[] = [];
  new Sessions(new Folder(dir), control, (e) => events.push(e));
  control.onEvent(changed);
  assert.equal(events.length, 2);
  assert.equal(events[0].type, "runtime");
  assert.deepEqual({ type: events[1].type, title: events[1].title }, { type: "packages", title: "ControlSystems 1.10.2 is ready" });
  fs.rmSync(dir, { recursive: true, force: true });
});
