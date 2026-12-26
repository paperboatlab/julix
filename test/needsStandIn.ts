// A stand-in for Paperboat, for the tests of what a script misses (test/needs.test.ts, test/needsPage.test.ts).
import fs from "node:fs";
import path from "node:path";
import { fakeCli } from "./helpers.ts";

/** A paperboat that records `installed` add-ons and knows the packages of `general`. `addon add X` writes its name to
 *  `adds`, waits for the file `go-X`, then installs it, or fails with `fails.X`; `busy` times it is refused first, as
 *  while another command changes something. `package info` of a name in `slow` writes it to `infos` and waits for
 *  `go-info-<name>`; with `down`, it can't read the registry and says so in those words. The first time it is asked for
 *  a name in `late`, it can't reach it either. */
export function standIn(
  tmp: string,
  state: {
    general: string[];
    fails?: Record<string, string>;
    busy?: number;
    slow?: string[];
    down?: string;
    late?: string[];
  },
) {
  const file = path.join(tmp, "state.json");
  fs.writeFileSync(file, JSON.stringify({ installed: ["Polynomials"], fails: {}, busy: 0, slow: [], ...state }));
  return fakeCli(
    path.join(tmp, "paperboat"),
    `#!/usr/bin/env node
const fs = require("node:fs"), dir = ${JSON.stringify(tmp)}, file = ${JSON.stringify(file)};
const read = () => JSON.parse(fs.readFileSync(file, "utf8"));
const write = (s) => { fs.writeFileSync(file + ".tmp", JSON.stringify(s)); fs.renameSync(file + ".tmp", file); };
const say = (o, code = 0) => { console.log(JSON.stringify(o)); process.exit(code); };
const args = process.argv.slice(2).filter((a) => a !== "--json");
const line = args.join(" "), name = args[3], s = read();
if (line === "addon list julia-package")
  say(s.installed.map((name) => ({ kind: "julia-package", name, state: "installed" })));
else if (line.startsWith("package info julia")) {
  const answer = () => {
    if (s.slow.includes(name) && !fs.existsSync(dir + "/go-info-" + name)) return setTimeout(answer, 20);
    const first = s.late?.includes(name) && !fs.existsSync(dir + "/late-" + name);
    if (first) fs.writeFileSync(dir + "/late-" + name, "");
    if (first) return say({ error: "no connection", msg: "paperboat.msg.registry-offline" }, 1);
    if (s.down) return say({ error: s.down, msg: "paperboat.msg.registry-limit" }, 1);
    s.general.includes(name) ? say({ name })
      : say({ error: "no package named " + name, msg: "paperboat.msg.no-registry-package" }, 2);
  };
  if (s.slow.includes(name)) fs.appendFileSync(dir + "/infos", name + "\\n");
  answer();
}
else if (line.startsWith("addon add julia-package")) {
  fs.appendFileSync(dir + "/adds", name + "\\n");
  if (s.busy) { write({ ...s, busy: s.busy - 1 }); say({ error: "Other is running", msg: "paperboat.msg.command-running" }, 2); }
  const go = () => {
    if (!fs.existsSync(dir + "/go-" + name)) return setTimeout(go, 20);
    const s = read();
    if (s.fails[name]) say({ error: s.fails[name] }, 2);
    write({ ...s, installed: [...s.installed, name] });
    say({});
  };
  go();
} else say(args[0] === "settings" ? {} : []);
`,
  );
}
