// Paperboat's results service (paperboat-pbr), for the tests of what Julix writes and reads of a .pbr through it.
// PBR_SERVICE names one of Paperboat 0.17.0 or later (scripts/fetch-results-service.sh prints it); skipped without it.
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { after } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { withPbrFolder } from "@paperboatlab/ui/app-server";
import { writeBoardAt } from "../server/boardFile.ts";
import type { BoardResults, Json } from "../shared/boardFile.ts";
import { setEnv, tempDir } from "./helpers.ts";

const SERVICE = process.env.PBR_SERVICE ?? "";
export const noService = fs.existsSync(SERVICE) ? false : "set PBR_SERVICE to a paperboat-pbr";

/** The service on `runtime`, a PAPERBOAT_RUNTIME_DIR, and what stops it. */
export async function startService(runtime: string) {
  fs.mkdirSync(runtime, { recursive: true });
  const socket = path.join(runtime, "pbr.sock");
  const env = { ...process.env, PAPERBOAT_RUNTIME_DIR: runtime, PAPERBOAT_HOME: path.join(runtime, "home") };
  const child: ChildProcess = spawn(SERVICE, ["--socket", socket], { env, stdio: "ignore" });
  const answers = () =>
    new Promise<boolean>((done) => {
      const s = net.connect(socket, () => done(!!s.destroy()));
      s.on("error", () => done(false));
    });
  for (let i = 0; !(await answers()); i++) {
    if (i === 200 || child.exitCode !== null) throw new Error(`${SERVICE} did not start`);
    await delay(50);
  }
  return async () => {
    if (child.exitCode !== null) return;
    child.kill();
    await once(child, "exit");
  };
}

/** A folder of this test file's own, with the service on it while the file's tests run. */
let place: Promise<{ tmp: string; stop: () => Promise<void> }> | undefined;
async function start() {
  const tmp = tempDir("julix-pbr-"),
    run = path.join(tmp, "run"),
    stop = await startService(run),
    back = setEnv({ PAPERBOAT_RUNTIME_DIR: run });
  return {
    tmp,
    stop: async () => {
      back();
      await stop();
      fs.rmSync(tmp, { recursive: true, force: true });
    },
  };
}
after(async () => (await place)?.stop());

/** A Board of no cards, as the page describes it to be saved. */
export const boardNamed = (title: string): BoardResults => ({
  manifest: {
    created: "2026-12-14T15:00:00Z",
    title,
    origin: { app: "julix" },
    extensions: { julix: { board: { name: title, columns: 6, card: [] } } },
  },
  sources: [],
  tables: [],
  signals: [],
  parameters: [],
  events: [],
  log: [],
  parts: [],
});
/** The title a results file has, from its first entry: manifest.toml, stored. */
export const titleOf = (file: string) => /\ntitle = "(.*)"\n/.exec(fs.readFileSync(file, "latin1"))?.[1];
/** The folders that the service on `runtime` has open. */
export const openFolders = (runtime: string) =>
  new Promise<string[]>((done, no) => {
    http
      .get({ socketPath: path.join(runtime, "pbr.sock"), path: "/pbr/0/roots" }, async (r) => {
        let said = "";
        for await (const d of r) said += d;
        done(JSON.parse(said).roots.map((x: { dir: string }) => x.dir));
      })
      .on("error", no);
  });

let n = 0;
/** `results` written as the server writes them: the file's bytes, and its manifest as a page gets it. */
export async function written(results: BoardResults): Promise<{ bytes: Uint8Array; manifest: Json }> {
  place ??= start();
  const dir = (await place).tmp;
  const name = `${++n}.pbr`;
  await writeBoardAt(dir, path.join(dir, name), results);
  const manifest = await withPbrFolder({ dir, write: false }, (ask) =>
    ask<Json>("GET", "manifest", { query: { path: name } }),
  );
  return { bytes: new Uint8Array(fs.readFileSync(path.join(dir, name))), manifest };
}
