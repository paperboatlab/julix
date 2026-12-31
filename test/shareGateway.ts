// What the tests of a real `paperboat share` start: the gateway JULIX_SHARE_GATEWAY names, built from Paperboat's
// release (scripts/fetch-gateway.sh), in a sandbox with the packed apps.
import "./ownFolders.ts";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

export const gateway = process.env.JULIX_SHARE_GATEWAY;

/** The share runs the Julix installed in the sandbox's Paperboat. Another one there, a release or an older pack, would be
 *  tested in this checkout's place and pass for it: each file it runs or serves has to be this checkout's. */
function thisBuildInstalled() {
  const here = path.resolve(import.meta.dirname, "..");
  const installed = path.join(process.env.PAPERBOAT_HOME!, "apps/julix");
  const other = (file: string) => {
    throw new Error(`${installed} is not this checkout's build (${file} differs): run scripts/fetch-gateway.sh again`);
  };
  // what this checkout would pack, then what was packed of its modules
  for (const [from, folders] of [
    [here, ["server", "shared", "dist"]],
    [installed, ["node_modules/@paperboatlab"]],
  ] as const)
    for (const folder of folders) {
      if (!fs.existsSync(path.join(from, folder))) other(folder);
      for (const entry of fs.readdirSync(path.join(from, folder), { recursive: true, withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const file = path.relative(from, path.join(entry.parentPath, entry.name));
        const [mine, theirs] = [path.join(here, file), path.join(installed, file)];
        if (!fs.existsSync(mine) || !fs.existsSync(theirs)) other(file);
        if (!fs.readFileSync(mine).equals(fs.readFileSync(theirs))) other(file);
      }
    }
}

/** What `paperboat share <hub folder> [--run-code]` starts, on a port that is free now. `taken`: it ended saying the
 *  port no longer is (it listens only after its apps have started, and one of them may be given that port). */
export async function share(root: string, execute: boolean) {
  thisBuildInstalled();
  const probe = net.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address() as net.AddressInfo;
  probe.close();
  await once(probe, "close");
  const child = spawn(process.execPath, [gateway!, root, ...(execute ? ["--run-code"] : [])], {
    stdio: ["ignore", "ignore", "pipe"],
    env: { ...process.env, PAPERBOAT_SHARE_PORT: String(port) },
  });
  let said = "";
  child.stderr.on("data", (chunk) => {
    said += chunk;
    process.stderr.write(chunk);
  });
  // one of its apps that outlives it holds the pipe open: that must not hold this process
  (child.stderr as net.Socket).unref();
  return {
    child,
    origin: `http://127.0.0.1:${port}`,
    exited: once(child, "exit"),
    taken: () => said.includes("paperboat share: listen EADDRINUSE"),
  };
}
