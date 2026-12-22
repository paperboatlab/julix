// What makes Julia wait for a person's first run (server/autostart.ts), case by case.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { juliaInputs, rememberStart, startsByItself } from "../server/autostart.ts";
import { setEnv, tempDir } from "./helpers.ts";

/** A folder holding `files`; `links`: names that are links to places. */
function folder(files: Record<string, string>, links: Record<string, string> = {}) {
  const base = tempDir("julix-inputs-"),
    root = path.join(base, "hub");
  fs.mkdirSync(root);
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), text);
  }
  for (const [name, to] of Object.entries(links)) fs.symlinkSync(to, path.join(root, name));
  return { base, root };
}
const entry = (line: string) => `manifest_format = "2.0"\n\n[[deps.Gains]]\n${line}\nuuid = "u"\n`;

test("code from a folder inside is found however a project names it", () => {
  const own: [string, Record<string, string>, Record<string, string>?][] = [
    ["a Manifest's path", { "Manifest.toml": entry('path = "tools/Gains"') }],
    ["a path that isn't there yet", { "Manifest.toml": entry('path = "later"') }],
    ["the folder itself", { "Manifest.toml": entry('path = "."') }],
    ["a folder above, which holds this one", { "Manifest.toml": entry('path = ".."') }],
    ["a versioned Manifest", { "Manifest-v1.11.toml": entry("path = 'tools/Gains'") }],
    ["JuliaManifest.toml", { "JuliaManifest.toml": entry('path = "tools/Gains"') }],
    ["a repository in the folder", { "Manifest.toml": entry('repo-url = "vendor/Gains.git"') }],
    ["a source", { "Project.toml": '[sources]\nGains = {path = "tools/Gains"}\n' }],
    ["a dotted source", { "JuliaProject.toml": 'sources.Gains.path = "tools/Gains"\n' }],
    ["the folder is a package", { "Project.toml": 'name = "Lab"\nuuid = "u"\n' }],
    ["a workspace", { "Project.toml": '[workspace]\nprojects = ["sub"]\n' }],
    ["a preference naming a file", { "LocalPreferences.toml": '[Lib_jll]\nlib_path = "lib.so"\n', "lib.so": "" }],
    [
      "a preference in the project",
      { "Project.toml": '[preferences.Lib_jll]\nlib_path = "bin/lib.so"\n', "bin/lib.so": "" },
    ],
    ["a file that isn't TOML", { "Manifest.toml": "<<<<<<< mine\n" }],
  ];
  for (const [what, files, links] of own) assert.equal(juliaInputs(folder(files, links).root).ownCode, true, what);
});

test("packages from registries, repositories elsewhere and folders outside are not the folder's code", () => {
  const not: [string, Record<string, string>][] = [
    ["nothing at all", {}],
    ["a registry package", { "Manifest.toml": entry('git-tree-sha1 = "0123"') }],
    ["a repository elsewhere", { "Manifest.toml": entry('repo-url = "https://github.com/paperboatlab/JulixPlot.jl"') }],
    ["over ssh", { "Manifest.toml": entry('repo-url = "git@github.com:paperboatlab/JulixPlot.jl.git"') }],
    ["a folder beside it", { "Manifest.toml": entry('path = "../Gains"') }],
    ["a preference that names no file", { "LocalPreferences.toml": '[FFTW]\nprovider = "mkl"\n' }],
  ];
  for (const [what, files] of not) assert.equal(juliaInputs(folder(files).root).ownCode, false, what);
});

test("a link that leads into the folder counts as the folder", () => {
  const { base, root } = folder({ "tools/Gains/src/Gains.jl": "" });
  fs.symlinkSync(path.join(root, "tools"), path.join(base, "shortcut"));
  fs.writeFileSync(path.join(root, "Manifest.toml"), entry('path = "../shortcut/Gains"'));
  assert.equal(juliaInputs(root).ownCode, true);
});

test("a folder starts by itself only as it was at the last start asked for, on this computer", () => {
  const { base, root } = folder({ "Project.toml": "[deps]\n", "a.jl": "x = 1\n" });
  const restore = setEnv({ PAPERBOAT_HOME: path.join(base, "home") });
  try {
    assert.deepEqual(startsByItself(root), { ok: false, changed: [] }); // never started here
    rememberStart(root);
    assert.deepEqual(startsByItself(root), { ok: true, changed: [] });
    assert.ok(fs.existsSync(path.join(base, "home", "julix-started.json"))); // outside the folder
    fs.writeFileSync(path.join(root, "a.jl"), "x = 2\n");
    assert.equal(startsByItself(root).ok, true);
    fs.writeFileSync(path.join(root, "Project.toml"), "[deps]\n# changed\n");
    fs.writeFileSync(path.join(root, "Artifacts.toml"), "");
    assert.deepEqual(startsByItself(root), { ok: false, changed: ["Artifacts.toml", "Project.toml"] });
    rememberStart(root);
    fs.rmSync(path.join(root, "Artifacts.toml"));
    assert.deepEqual(startsByItself(root), { ok: false, changed: ["Artifacts.toml"] });
    fs.writeFileSync(path.join(base, "home", "julix-started.json"), "{ broken");
    assert.deepEqual(startsByItself(root), { ok: false, changed: [] });
  } finally {
    restore();
  }
});
