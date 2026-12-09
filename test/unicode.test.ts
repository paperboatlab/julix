// Unicode through the editor's server: a file with non-ASCII and astral text, a BOM and CRLF, opened over HTTP,
// edited and saved back byte for byte; a file whose name isn't ASCII. (The editor's own typing, Tab and
// offsets are the kit's tests: paperboat-ui test/editor/unicode.test.ts.)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { tempDir } from "./helpers.ts";
import { startServer } from "./server.ts";

test("a UTF-8 script round-trips: non-ASCII and astral text, a BOM, CRLF, a name that isn't ASCII", {
  skip: process.platform === "win32",
}, async () => {
  const tmp = tempDir("julix-uni-");
  const dir = path.join(tmp, "Modèles");
  fs.mkdirSync(dir);
  const text = '﻿α = 1\r\nprintln("héllo 中文 😀 👩‍🔬 x̂", α)\r\n';
  fs.writeFileSync(path.join(dir, "θ.jl"), text);
  const { call, close } = await startServer(dir, { tmp, home: path.join(tmp, "pbhome"), daemon: "real" });
  try {
    assert.deepEqual(
      (await call("GET", "/api/tree")).json.files.map((f: { path: string }) => f.path),
      ["θ.jl"],
    );
    const opened = (await call("GET", `/api/file?path=${encodeURIComponent("θ.jl")}`)).json;
    assert.equal(opened.text, text, "read as it is: the BOM and the CRLFs kept");
    const edited = `${opened.text}β = "∑ 😄"\r\n`;
    assert.equal((await call("PUT", `/api/file?path=${encodeURIComponent("θ.jl")}`, { text: edited })).status, 200);
    assert.deepEqual(fs.readFileSync(path.join(dir, "θ.jl")), Buffer.from(edited, "utf8"), "the bytes on disk");
    assert.equal((await call("POST", "/api/new", { path: "naïve 😀.jl", text: "ü = 1\n" })).json.path, "naïve 😀.jl");
    assert.equal(fs.readFileSync(path.join(dir, "naïve 😀.jl"), "utf8"), "ü = 1\n");
  } finally {
    await close();
  }
});
