# Julix 1.0.0 docs: review checklist

Remove this file before the merge. Branch `docs/1.0.0`, made from `origin/main` at `d7b1bc6`. `main` has since moved to `87c0ba7` (#390); its two label changes are in the docs.

## Look at these first

1. **No Julia example has been run.** There is no Julia on this computer. Every example on the function pages and in the tutorials is written from JulixBase's source and docstrings.
2. **JulixBase facts come from JulixBase `origin/main` (`8712061`, v0.4.0)**, which has no release tag for that commit. It is not bundled with Julix; `guides/run/install-julixbase.md` installs it from the repository address.
3. **`scripts/docs-offline.ts` still opens `guides/debug-a-script.html` and `guides/run-code.html`** (lines 187 and 190). Both pages moved to `guides/run/`, so the script will fail. It is outside `docs/`, so it was not changed.
4. **26 pictures are placeholders.** The images in `docs/shots/` are kept but no page shows them, so `--check` reports 12 errors.
5. **Links to the other apps** resolve against their `docs/1.0.0` branches as they are today. They may still move.

## 1. What changed

89 pages (35 before).

### Moved

| Old path | New path |
| --- | --- |
| guides/new-script | guides/write/new-script (rewritten) |
| guides/split-into-cells | guides/write/split-into-cells |
| guides/run-code | guides/run/run-code |
| guides/use-the-console | guides/run/use-the-repl |
| guides/stop-or-restart | guides/run/stop-or-restart |
| guides/debug-a-script | guides/run/debug-a-script |
| guides/use-a-package | guides/run/use-a-package |
| guides/inspect-a-variable | guides/see-results/inspect-a-variable |
| guides/look-at-a-figure | guides/see-results/look-at-a-figure |
| guides/open-a-folder | guides/organise/open-a-folder |
| guides/open-an-example | guides/organise/open-an-example |
| guides/manage-files | guides/organise/manage-files |
| guides/arrange-the-window | guides/organise/arrange-the-window |
| guides/write-files | guides/share/write-files |
| guides/save-a-figure | guides/share/save-a-figure |
| guides/take-a-screenshot | guides/share/take-a-screenshot |
| guides/make-a-package | guides/share/make-a-package |

No page was removed without a successor.

### New

- Category pages: guides/write, run, see-results, organise and share (`index`).
- Guides: write/edit-a-script; run/install-julixbase, simulate-a-station, run-a-flow; see-results/inspect-a-time-series, build-a-board, arrange-a-board; organise/delete-figures; share/save-results, share-a-hub.
- Concepts: boards, time-series, stations-in-julia, shared-hubs.
- Tutorials: index and three tutorials.
- Function reference: reference/functions/ (an index and 29 entries).
- troubleshooting.

### Rewritten

index, getting-started (now the page the hub opens on, with the contents list at its end), every concept, reference/interface, shortcuts, settings, commands, formats, messages, with-other-apps, release-notes (now a link to GitHub releases), technical/index. `.paperboat/reader.toml` gained `start = "getting-started.md"`.

## 2. Where the old pages' facts are now

Sections not listed kept their facts on the page of the same name, or on the new path above.

| Old section | Facts now in | Left out as no longer true |
| --- | --- | --- |
| getting-started (all) | getting-started | Version requirements for Paperboat; a session starting as soon as a folder opens. |
| guides/index | guides/index and the five category pages | None. |
| new-script | guides/write/new-script; editing in guides/write/edit-a-script | None. |
| split-into-cells, Related | guides/write/split-into-cells, concepts/cells-and-runs | None. |
| run-code | guides/run/run-code, concepts/cells-and-runs | A **Run cell** button above the script; it is in the run controls. |
| stop-or-restart, Start afresh | guides/run/stop-or-restart, reference/functions/clear-clc | None. |
| debug-a-script | guides/run/debug-a-script | None. |
| use-the-console | guides/run/use-the-repl, reference/interface#repl | The name **Console**; the panel is **REPL**. |
| use-a-package | guides/run/use-a-package, concepts/folder-and-session | The note on JulixPlot 0.2.0 in an older Manifest; moving a `julix.toml`. |
| inspect-a-variable | guides/see-results/inspect-a-variable, inspect-a-time-series | A line plot of a vector and a heatmap of a matrix in the Workspace row; both are tables now. |
| look-at-a-figure | guides/see-results/look-at-a-figure, concepts/figures, guides/organise/delete-figures | None. |
| open-a-folder | guides/organise/open-a-folder | The Connect to a hub and New hub dialogs; the Hubs window does both. |
| open-an-example | guides/organise/open-an-example, concepts/examples | None. |
| manage-files | guides/organise/manage-files, reference/interface#files | {kbd}`Ctrl Space` to choose in Files; it is plain Space. |
| arrange-the-window | guides/organise/arrange-the-window | None. |
| write-files | guides/share/write-files | None. |
| save-a-figure | guides/share/save-a-figure | None. |
| take-a-screenshot | guides/share/take-a-screenshot; the dialog and files in `pb:paperboat/guides/organise/screenshot` | The {kbd}`Alt S` key; the screenshot commands have no key. Dialog detail is now Paperboat's. |
| make-a-package | guides/share/make-a-package | None. |
| interface, Console | reference/interface#repl (the help id moved with it) | The old name. |
| interface, Connect to a hub, New hub | guides/organise/open-a-folder, Paperboat's hub pages | Julix's own dialogs. |
| interface, Screenshot, Screenshot and annotate | guides/share/take-a-screenshot, Paperboat's page | Julix's own dialog descriptions. |
| concepts, "Related" | "See also" on each | None. |
| with-other-apps, Any app's files | with-other-apps, Paperboat | None. |
| release-notes, 0.1.0 to 0.5.4 | GitHub releases (a release exists for each) | The text was not compared line by line with the releases. |

## 3. Pages to check

Paths are under `docs/`. Sources are in this repository unless marked JulixBase or kit (`@paperboatlab/ui`).

### Start and top level

- [ ] index: the one-paragraph description; categories.
- [ ] getting-started: Linux x86_64 or Apple silicon Mac; podman or docker, else a local Julia; `paperboat app install julix` brings the runtime and JulixPlot; example 02 Notebook. (examples/, server/session.ts, server/packages.ts)
- [ ] with-other-apps: which variables reach Simplicial and the 4096 limit (server/session.ts); Articula's `<model>-lin.jl` (Articula's docs); run cards (Malachite's docs).
- [ ] troubleshooting: the 3 s restart after an interrupt; when a folder waits for a first run. (server/session.ts, server/autostart.ts)
- [ ] release-notes: the link.
- [ ] technical/index: paths and the docs check; its Screenshots section still describes embedded pictures. (ARCHITECTURE.md, shots/README.md)

### Tutorials

- [ ] tutorials/index: list.
- [ ] tutorials/compare-on-a-board: `gauss_newton`, `steps = 10`, `K̂`, `τ̂`, `rms` exist in the example. (examples/02-notebook/main.jl)
- [ ] tutorials/measured-signal: run it. (JulixBase src/series.jl, series_ops.jl, results.jl)
- [ ] tutorials/simulate-and-save: run it with a real `.pst`. (JulixBase src/station.jl, run.jl)

### Guides

- [ ] guides/index: five categories.
- [ ] guides/write/index: list.
- [ ] guides/write/new-script: {kbd}`Ctrl N`, first cell, free name such as `fit-2.jl`. (client/useFiles.ts)
- [ ] guides/write/edit-a-script: editor keys; changed-on-disk behaviour. (client/, docs/export/keys.json)
- [ ] guides/write/split-into-cells: the `##` rule. (shared/cells.ts)
- [ ] guides/run/index: list.
- [ ] guides/run/run-code: {kbd}`F5`, {kbd}`Ctrl Shift Enter`, {kbd}`Ctrl Enter`, {kbd}`Shift Enter`, {kbd}`Ctrl .`. (client/commands.ts)
- [ ] guides/run/use-the-repl: 200-line history; the completion message. (client/Console.tsx)
- [ ] guides/run/stop-or-restart: restart after 3 s. (server/session.ts, INTERRUPT_GRACE_MS)
- [ ] guides/run/debug-a-script: {kbd}`F9`, {kbd}`Ctrl F5`, {kbd}`F10`, {kbd}`F11`, {kbd}`Shift F11`, {kbd}`F6`. (client/commands.ts)
- [ ] guides/run/use-a-package: how JulixPlot is installed or added. (server/packages.ts)
- [ ] guides/run/install-julixbase: the install command works on a clean Paperboat.
- [ ] guides/run/simulate-a-station: `Station`, `simulate`, `lines`, `linearize`. (JulixBase src/station.jl, run.jl)
- [ ] guides/run/run-a-flow: `simulate(st, "control.psf")`, `keys(r)`, `data =`. (JulixBase src/psf.jl, run.jl)
- [ ] guides/see-results/index: list.
- [ ] guides/see-results/inspect-a-variable: table shows 200 rows and 12 columns; editor up to 100,000 values or 400 × 400. (client/WorkspacePanel.tsx)
- [ ] guides/see-results/inspect-a-time-series: 100 rows, 16 channels, recorded series read-only. (client/SeriesInspector.tsx)
- [ ] guides/see-results/look-at-a-figure: drag, scroll, {kbd}`Ctrl` drag, click to pin, double-click. (client/figure/, kit Plot2D)
- [ ] guides/see-results/build-a-board: drag to the Board; {kbd}`Alt B`; {kbd}`Ctrl Z` on a removed card. (client/board/BoardView.tsx)
- [ ] guides/see-results/arrange-a-board: sizes, pin, split plots. (client/board/BoardView.tsx, shared/boards.ts)
- [ ] guides/organise/index: list.
- [ ] guides/organise/open-a-folder: {kbd}`Ctrl Shift O`, {kbd}`Ctrl O`; all windows share one folder. (client/commands.ts, client/OpenDialogs.tsx)
- [ ] guides/organise/open-an-example: the banner's button words; the four examples. (kit ExampleBanner, examples/)
- [ ] guides/organise/manage-files: trash kept 30 days; **Collapse all**; Space. (kit Files)
- [ ] guides/organise/delete-figures: asks only for a figure on a Board. (client/figure/useFigureRemoval.ts)
- [ ] guides/organise/arrange-the-window: panel keys; 320 px for the script; focus mode. (client/commands.ts, kit Workspace)
- [ ] guides/share/index: list.
- [ ] guides/share/write-files: an example's run works on a copy. (server/session.ts)
- [ ] guides/share/save-a-figure: newest 20 figures, 512 MB for SVG. (server/session.ts, shared/messages.ts)
- [ ] guides/share/save-results: run the code. (JulixBase src/results.jl)
- [ ] guides/share/take-a-screenshot: menu names; `screenshots/`. (client/commands.ts)
- [ ] guides/share/make-a-package: folders left out; module name. (client/useFiles.ts, server/make.ts)
- [ ] guides/share/share-a-hub: `paperboat share <hub> --run-code`; needs Malachite and Simplicial. (server/gateway.ts, client/guest.tsx, Paperboat's docs)

### Concepts

- [ ] concepts/index: list.
- [ ] concepts/folder-and-session: when Julia starts by itself; no network in the container. (server/autostart.ts, Paperboat's runtime)
- [ ] concepts/cells-and-runs: line values; `clear()` and `clc()`. (server/session.ts)
- [ ] concepts/figures: where figures are kept. (server/)
- [ ] concepts/boards: live and pinned; default sizes. (shared/boards.ts, server/boardToml.ts)
- [ ] concepts/time-series: `:linear`, `:hold`, `:none`; steps. (JulixBase src/series.jl)
- [ ] concepts/stations-in-julia: what is guaranteed to match Simplicial. (JulixBase docs/stations.md)
- [ ] concepts/examples: read-only behaviour. (kit, server/)
- [ ] concepts/shared-hubs: one shared session; host-only actions. (server/gateway.ts, client/guest.tsx)

### Reference

- [ ] reference/index: list.
- [ ] reference/interface: walk the window with the app open. (client/*.tsx)
- [ ] reference/shortcuts: the table is drawn from docs/export/keys.json.
- [ ] reference/settings: the **Julix** and **Hub** pages. (client/SettingsDialog.tsx)
- [ ] reference/commands: the terminal commands. (Paperboat CLI)
- [ ] reference/formats: Board file keys, ranges and defaults. (server/boardToml.ts, shared/boards.ts)
- [ ] reference/messages: drawn from docs/export/messages.json.

### Functions

Check each signature and default against the named JulixBase file.

- [ ] reference/functions/index: list.
- [ ] reference/functions/clear-clc: statement alone on its line. (server/session.ts)
- [ ] reference/functions/series (src/series.jl)
- [ ] reference/functions/evaluate (src/series.jl, series_ops.jl)
- [ ] reference/functions/eachsample (src/series.jl)
- [ ] reference/functions/timeinfo (src/series.jl)
- [ ] reference/functions/findtime (src/series_ops.jl)
- [ ] reference/functions/window (src/series_ops.jl)
- [ ] reference/functions/resample (src/series_ops.jl)
- [ ] reference/functions/synchronize (src/series_ops.jl)
- [ ] reference/functions/vcat (src/series_ops.jl)
- [ ] reference/functions/arithmetic: the unit rules. (src/series_ops.jl)
- [ ] reference/functions/events (src/series.jl)
- [ ] reference/functions/lines (ext/)
- [ ] reference/functions/station (src/station.jl)
- [ ] reference/functions/rhs (src/station.jl)
- [ ] reference/functions/matrices (src/linearize.jl)
- [ ] reference/functions/linearize (src/linearize.jl)
- [ ] reference/functions/simulate (src/run.jl)
- [ ] reference/functions/simulate-flow (src/psf.jl, run.jl)
- [ ] reference/functions/system-run (src/run.jl)
- [ ] reference/functions/flow-run (src/run.jl)
- [ ] reference/functions/set-variable (src/psf.jl)
- [ ] reference/functions/ode-problem: the example needs OrdinaryDiffEq; least certain. (ext/)
- [ ] reference/functions/load-results (src/results.jl)
- [ ] reference/functions/results (src/results.jl)
- [ ] reference/functions/save-results (src/results.jl)
- [ ] reference/functions/results-writer (src/results.jl)
- [ ] reference/functions/rewrite-results (src/results.jl)
- [ ] reference/functions/errors (src/pbr.jl, station.jl, wasmtime.jl)

## 4. Not confirmed, and questions

- Should JulixBase ship with Julix, or get a tag, before 1.0.0? The docs tell users to install it from the repository.
- Docker Desktop on a Mac is described as not tested. Is that still right?
- The example paths on the function pages (`stations/MotorMSDLumped.pst`, `flows/pid-position.psf`, `runs/motor-step.pbr`) are not files that come with Julix. Is that acceptable?
- Whether the callout lines in the screenshot placeholders show on separate lines in the reader was not checked by eye.
- `reader.toml` was edited by hand for `start`; technical/index says to use `paperboat hub config`.
- `npm run docs:export -- --check` and `scripts/docs-offline.ts` were not run.

## 5. Screenshot placeholders

| Name | Page | Shows |
| --- | --- | --- |
| `julix-getting-started-window` | getting-started | the whole Julix window after a run. |
| `julix-arrange-the-window-panels` | guides/organise/arrange-the-window | the window with some panels hidden as slim bars and the View menu open. |
| `julix-delete-figures-ask` | guides/organise/delete-figures | the question that asks before deleting a figure that is on a Board. |
| `julix-manage-files-menu` | guides/organise/manage-files | the Files panel with a script's menu open. |
| `julix-open-a-folder-start` | guides/organise/open-a-folder | the Start page with Open folder…, Open file…, New script and the recent list. |
| `julix-open-an-example-banner` | guides/organise/open-an-example | an example open, with the read-only line at the top. |
| `julix-debug-a-script-paused` | guides/run/debug-a-script | a debug run paused at a breakpoint. |
| `julix-run-code-after-run` | guides/run/run-code | the window after a run of `main.jl`, with values at the line ends, the REPL output and the open run controls. |
| `julix-simulate-a-station-result` | guides/run/simulate-a-station | a script that loads and simulates a station, with the plot of its outputs. |
| `julix-stop-or-restart-controls` | guides/run/stop-or-restart | the run controls open while a run goes, with Interrupt. |
| `julix-use-the-repl-entry` | guides/run/use-the-repl | the REPL with two entries and the input line. |
| `julix-arrange-a-board-compare` | guides/see-results/arrange-a-board | a Board in Arrange with a pinned figure beside the live one. |
| `julix-build-a-board-cards` | guides/see-results/build-a-board | a Board with a figure card, a scalar card and a vector table card. |
| `julix-inspect-a-time-series-graph` | guides/see-results/inspect-a-time-series | a series open in Variables with Name, Unit, Between samples and the Graph tab. |
| `julix-inspect-a-variable-table` | guides/see-results/inspect-a-variable | the Variables tab with a vector row open to its table of values. |
| `julix-look-at-a-figure-julixplot` | guides/see-results/look-at-a-figure | the Figure panel with a JulixPlot figure with 2D and 3D axes. |
| `julix-make-a-package-dialog` | guides/share/make-a-package | the Make a package dialog with two scripts chosen. |
| `julix-save-a-figure-dialog` | guides/share/save-a-figure | the save dialog for a figure, with its default name. |
| `julix-share-a-hub-guest` | guides/share/share-a-hub | Julix in a browser on a shared hub, with another person's cursor and the people in the bar. |
| `julix-edit-a-script-completion` | guides/write/edit-a-script | the editor with a completion list open. |
| `julix-new-script-first-cell` | guides/write/new-script | the Julix window just after a new script `fit.jl` was made, with its template text in the editor. |
| `julix-split-into-cells-rules` | guides/write/split-into-cells | the editor with several cells. |
| `julix-interface-window` | reference/interface | the whole window with all panels. |
| `julix-compare-on-a-board-result` | tutorials/compare-on-a-board | a Board with pinned cards on one row and live cards on the next. |
| `julix-measured-signal-result` | tutorials/measured-signal | the script, the figure of the resampled signal and the series `slow` open in Variables. |
| `julix-simulate-and-save-result` | tutorials/simulate-and-save | the script, the outputs plotted and the matrices in Variables. |

## 6. Possible app bugs, reader problems, links, features

### Possible app bugs

- JulixBase's `simulate(graph)` with `SimulationRequest` and `take_runs`, `open_example` and `take_events` have nothing in Julix that reads them. `clear(:x)` does nothing in Julix. None is documented as working.
- The Figures tab's empty text says to try the example `03-julixplot`, which comes from the `julixplot` package and not with Julix. (client/WorkspacePanel.tsx)
- `scripts/docs-offline.ts` uses old page paths (see the top).
- `shots/README.md` and the scene files name pages and pictures as before the move.

### Reader problems

- `--check` counts a kept, unused picture as an error.
- 26 warnings: `pb:` links have no address until the guides are given to the build (`--guides`).

### Links

- All 24 distinct `pb:` links and their headings exist on the other repos' `docs/1.0.0` branches as of 2026-12-23.
- Paperboat's 1.0.0 docs have no page for its command search, so none is linked.

### Help ids

176 before, 176 after. In both, 126 go to a page or heading that exists and 50 kit message ids have their own page. `julix.panel.console` now goes to `reference/interface#repl`.

### Not on main, so not documented

Open pull requests that look meant for 1.0.0:

- #353 share scripts and figure Boards between signed-in windows
- #354 queue runs of saved shared scripts
- #355 named peer pointers, carets and selections
- #356 shared Julix with hub sign-in and the authorised workspace
- #357 remote mouse positions below script text
- #391 a shared hub's page copies an installed example into the hub

(#387 is CI only.) The shared-hub pages (guides/share/share-a-hub, concepts/shared-hubs) need another look if these merge.

Open issues that may change the docs: #369, #367, #365, #364, #361, #265, #264, #224, #222, #221, #219, #138, #103, #78.
