// What the tests of a real `paperboat share` start: the gateway JULIX_SHARE_GATEWAY names, built from Paperboat's
// release (scripts/fetch-gateway.sh), in a sandbox with the packed apps.
import { spawn } from "node:child_process";
import { once } from "node:events";
import net from "node:net";

export const gateway = process.env.JULIX_SHARE_GATEWAY;

/** What `paperboat share <hub folder> [--run-code]` starts, on a port that is free now. `taken`: it ended saying the
 *  port no longer is (it listens only after its apps have started, and one of them may be given that port). */
export async function share(root: string, execute: boolean) {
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
