// node scripts/docs-offline.ts <export>: the docs export Julix ships (dist/docs, which F1 opens in the docs window) reads
// with no connection. The check is the kit's, the same for every app (`@paperboatlab/ui/docs-offline`): no file loads
// from another host, and the reader, in Chrome with every other host refused, goes where this says. Here are Julix's
// own pages and words.
import { docsOffline } from "@paperboatlab/ui/docs-offline";

await docsOffline(process.argv[2], {
  contents: { rows: "Getting started", page: "getting-started.html" },
  search: { words: "debug a script", page: "guides/run/debug-a-script.html" },
  link: {
    on: "guides/run/run-code.html",
    name: "Julia didn't start",
    to: "reference/messages.html#julix.msg.julia-not-started",
  },
  help: { "julix.panel.console": "reference/interface.html#repl" },
  messages: "julix",
});
