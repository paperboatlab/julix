import "./ownFolders.ts";
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";

/** Another of the app's programs (the host's own window, while a share runs) that changes `file` as they agree: it holds
 *  the file, reads it, and 300 ms later writes it with `from` as `to`. Comes back once it has read the file; `done` is its
 *  exit code. */
export async function otherWriter(file: string, from: string, to: string) {
  const code = `import fs from "node:fs";
    const [hold, file, from, to] = process.argv.slice(1), { held } = await import(hold);
    held(file, () => {
      const text = fs.readFileSync(file, "utf8");
      fs.writeSync(1, "read");
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
      fs.writeFileSync(file, text.replace(from, to));
    });`;
  const hold = import.meta.resolve("@paperboatlab/collab/hold");
  const other: ChildProcess = spawn(process.execPath, ["--input-type=module", "-e", code, hold, file, from, to], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const done = once(other, "close").then(([code]) => code as number);
  await once(other.stdout!, "data");
  return { done };
}
