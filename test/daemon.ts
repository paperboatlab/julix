// A stand-in for paperboatd and its Julia, for tests of what Julix asks of them: no Podman, no Julia.
import "./ownFolders.ts";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

/** A paperboatd whose Julia answers everything at once, in Podman; `leases` are the modes of the leases asked for,
 *  `engines` the backend each was asked for by name ("": none), `warmups` how often Julia was told to load the folder's
 *  packages. `on` is what a test does as one of these happens; a warm-up it
 *  answers with `false` says JulixPlot didn't load; what `eval` gives for a run's code is what the run shows, what
 *  `print` gives is what it prints; `ps` and `logs` are the leases it lists and what every lease's log says; a lease
 *  `refuses` answers with words is refused with them. */
export async function daemon(dir: string) {
  const sock = path.join(dir, "d.sock"),
    ipc = path.join(dir, "ipc");
  fs.mkdirSync(ipc);
  const leases: string[] = [],
    engines: string[] = [],
    warmups: true[] = [],
    open = new Set<net.Socket>(),
    asking = new Set<net.Socket>(); // the control connections
  const on: {
    /** A promise holds the answer back till it settles: a lease whose runtime is still starting. */
    control?: (op: string, mode?: string) => void | Promise<void>;
    ps?: () => object[];
    logs?: () => string;
    warmup?: () => boolean;
    eval?: (code: string, cell: string) => Record<string, string> | Promise<Record<string, string>> | undefined;
    /** What paperboatd says of the engines that run Julia, instead of Podman alone. */
    backends?: () => object;
    refuses?: (backend?: string) => string | undefined;
    print?: (code: string, cell: string) => string | undefined;
  } = {};
  const frame = (c: net.Socket, m: object) => {
    const body = Buffer.from(JSON.stringify(m));
    const head = Buffer.alloc(4);
    head.writeUInt32LE(body.length);
    c.write(Buffer.concat([head, body]));
  };
  const runtime = net.createServer((c) => {
    open.add(c);
    c.on("error", () => {});
    frame(c, { type: "hello", protocol: "paperboat-runtime/0", runtime: { name: "julia", version: "1.11.9" } });
    let buf = Buffer.alloc(0);
    c.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 4 && buf.length >= 4 + buf.readUInt32LE(0)) {
        const m = JSON.parse(buf.subarray(4, 4 + buf.readUInt32LE(0)).toString());
        buf = buf.subarray(4 + buf.readUInt32LE(0));
        let loads = true;
        if (m.args?.cell === "julix: warm-up") {
          warmups.push(true);
          loads = on.warmup?.() ?? true;
        }
        const printed = m.op === "eval" ? on.print?.(m.args.code, m.args.cell) : undefined;
        if (printed) frame(c, { type: "stream", id: m.id, name: "stdout", text: printed });
        void Promise.resolve(m.op === "eval" ? on.eval?.(m.args.code, m.args.cell) : undefined).then((data) =>
          frame(
            c,
            loads
              ? { id: m.id, ok: true, result: m.op === "variables" ? [] : data ? { data } : {} }
              : { id: m.id, ok: false, error: { type: "LoadError", message: "JULIX-LOAD-FAILED" } },
          ),
        );
      }
    });
  });
  const control = net.createServer((c) => {
    open.add(c);
    asking.add(c);
    c.setEncoding("utf8");
    c.on("error", () => {});
    c.on("data", (d: string) => {
      for (const line of d.split("\n").filter(Boolean)) {
        const m = JSON.parse(line);
        if (m.op === "acquire") {
          leases.push(m.args.mode);
          engines.push(m.args.backend ?? "");
        }
        const held = on.control?.(m.op, m.args?.mode);
        const result =
          {
            acquire: { id: m.args?.mode, state: "running", ipc },
            "runtimes.list": {
              runtimes: [
                {
                  name: "julia",
                  version: "1.11.9",
                  modes: ["session", "exec"],
                  backends: on.backends?.() ?? { podman: { usable: true, sessions: true } },
                },
              ],
            },
            volumes: [],
            ps: on.ps?.() ?? [],
            logs: { text: on.logs?.() ?? "JULIX-DONE\n" },
          }[m.op as string] ?? {};
        const no = m.op === "acquire" ? on.refuses?.(m.args.backend) : undefined;
        const answer = () =>
          c.write(`${JSON.stringify(no ? { id: m.id, ok: false, error: no } : { id: m.id, ok: true, result })}\n`);
        if (held) void held.then(answer);
        else answer();
      }
    });
  });
  await new Promise<void>((r) => runtime.listen(path.join(ipc, "runtime.sock"), r));
  await new Promise<void>((r) => control.listen(sock, r));
  return {
    sock,
    leases,
    engines,
    warmups,
    on,
    /** Sends an event of paperboatd's to whoever is connected. */
    tell: (event: object) => {
      for (const c of asking) if (!c.destroyed) c.write(`${JSON.stringify(event)}\n`);
    },
    close: () => {
      for (const c of open) c.destroy();
      control.close();
      runtime.close();
    },
  };
}
