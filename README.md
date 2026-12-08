<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/banner-dark.webp">
    <img src=".github/readme/banner-light.webp" width="324" alt="Paperboat Julix">
  </picture>
</h1>

A Julia workbench: scripts, a console, the session's variables and the figures your code draws, in one
window, with the code run by Paperboat's Julia runtime. Part of [Paperboat](https://github.com/paperboatlab/paperboat).

Julix opens a **folder** of `.jl` scripts. F5 runs a script, Ctrl Enter the cell at the cursor (a cell
starts at a `##` line), Shift Enter a line or the selection; Ctrl Shift F (focus mode) collapses the panels around the script; the console runs an expression in the same session. What
the code shows as SVG or PNG becomes a figure, kept per run.

**Status:** 0.2.0, rebuilt on the new platform. The previous version, Squero Studio MX, is archived as
[squero-studio-mx-legacy](https://github.com/paperboatlab/squero-studio-mx-legacy). Its editor, file tree and
plots are `@paperboatlab/ui`'s. Its variables are live in Simplicial (a running station's
Variables card, bindable to a block's settings). Next: JulixPlot.jl (interactive figures on the kit's plots).

**Docs:** <https://paperboatlab.org/apps/julix/> (sources in [`docs/`](docs/))

**Docs fixes after a release:** the site's default docs come from the `release` branch: the latest release tag,
plus docs fixes for it. A fix for the released version is a PR against `release`, and lands on `main` too. Docs for
what is on `main` but not released stay on `main`, and no code goes on `release`. At each release, `release` moves to
the new tag. The routine: [Release branches](https://github.com/paperboatlab/paperboatlab.github.io#release-branches-docs-fixes-after-a-release).

**Design:** [ARCHITECTURE.md](ARCHITECTURE.md) · **Look:** [@paperboatlab/ui](https://github.com/paperboatlab/paperboat-ui)
and the rebrand mockup (`UI kit and design system/files/rebrand/apps/julix` in the [design hub](https://github.com/cyyth/paperboat_design_documents))

## Layout

```text
server/     the app server (Node 22, TypeScript, no dependencies): the folder, the Julia session, the API
shared/     the message catalogue, the page's and the server's
docs/       the manual (reStructuredText)
client/     the page (React, @paperboatlab/ui: editor, files, plots), built into dist/
bin/julix   the command
test/       unit tests; e2e.test.ts runs real Julia when paperboatd is there
```

## Build

```sh
npm ci
npm run build        # the page into dist/
npm run typecheck
npm run docs:export  # docs/export/: the keys, commands, settings, messages and help ids the docs read
npm test             # e2e.test.ts too, when paperboatd is on PATH or $PAPERBOATD is set
```

What CI runs besides npm, and when to run it: [scripts/README.md](scripts/README.md).

## Run

```sh
bin/julix ~/work/tank-level              # http://127.0.0.1:30473/
bin/julix . --port 30500
```

Running code needs the Paperboat runtime daemon: `paperboatd` on PATH (the `paperboat-cli` package) or
`PAPERBOATD=/path/to/paperboatd`; it starts on demand and pulls the Julia image the first time.
`/?open=<path>` opens a file.

## Licence

GNU General Public License version 3 (see [LICENSE](LICENSE)).
