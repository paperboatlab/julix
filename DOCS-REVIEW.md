# Julix 1.0.0 docs: review checklist

Remove this file before the merge. Branch `docs/1.0.0`, made from `origin/main` at `d7b1bc6`, with `main` merged in at `39e8fdc` (#390, #391, #387).

## Look at these first

1. The two questions at the top of section 4.
2. **The nine station function pages, the station tutorial and the two station guides have not been run**: they need a station module, and no `.pst` comes with anything. Try them with a station of your own.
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

### Fixed by running the examples

- Eleven function examples (the series pages and errors) had no `using JulixBase`, so they failed when copied; errors printed an `UndefVarError` where it meant to show the missing file.
- Examples named files that do not exist (load-results, results, rewrite-results, set-variable): each now makes its own file.
- guides/share/write-files and concepts/cells-and-runs used names that were never defined.
- tutorials/compare-on-a-board: {kbd}`F5` never drew the "figure of the fit", and `steps = 1` gave the same numbers as 10. It now runs the fit's cell and compares with `steps = 0`.
- reference/functions/rewrite-results said it returns the target path; it returns nothing.
- reference/functions/errors now says a missing file throws `SystemError`.
- The station examples now say that `model.pst` and `control.psf` are your own files.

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

## 3. Examples and pages

### Julia examples

Run in `docker.io/library/julia:1.11.9-bookworm` (Julia 1.11.9) with JulixBase `8712061` (v0.4.0), JulixPlot v0.2.2 (the commit the `julixplot` 0.2.2 package pins) and TimeSeries. The code was taken from the pages themselves. "Run" means it ran in plain Julia, not in the Julix window: 25 run, 13 not.

| Page | Example |
| --- | --- |
| reference/functions/series | run |
| reference/functions/evaluate | run |
| reference/functions/eachsample | run |
| reference/functions/timeinfo | run |
| reference/functions/findtime | run |
| reference/functions/window | run |
| reference/functions/resample | run |
| reference/functions/synchronize | run |
| reference/functions/vcat | run |
| reference/functions/arithmetic | run |
| reference/functions/events | run |
| reference/functions/lines | run |
| reference/functions/load-results | run |
| reference/functions/results | run |
| reference/functions/save-results | run |
| reference/functions/results-writer | run |
| reference/functions/rewrite-results | run |
| reference/functions/errors | run |
| reference/functions/set-variable | run |
| reference/functions/station | not run: needs a station module (your own `.pst`) |
| reference/functions/rhs | not run: needs a station module (your own `.pst`) |
| reference/functions/matrices | not run: needs a station module (your own `.pst`) |
| reference/functions/linearize | not run: needs a station module (your own `.pst`) |
| reference/functions/ode-problem | not run: needs a station module (your own `.pst`) |
| reference/functions/simulate | not run: needs a station module (your own `.pst`) |
| reference/functions/system-run | not run: needs a station module (your own `.pst`) |
| reference/functions/simulate-flow | not run: needs a station module and a flow |
| reference/functions/flow-run | not run: needs a station module and a flow |
| reference/functions/clear-clc | not run: `clear()` and `clc()` are read by Julix, not by Julia |
| concepts/cells-and-runs | run |
| guides/see-results/inspect-a-time-series | run |
| guides/share/save-results | run |
| guides/share/write-files | run |
| tutorials/measured-signal | run |
| tutorials/compare-on-a-board | run: the 02 Notebook's `main.jl` with `steps = 10` and `steps = 0` |
| tutorials/simulate-and-save | not run: needs a station module |
| guides/run/simulate-a-station | not run: needs a station module |
| guides/run/run-a-flow | not run: needs a station module and a flow |

The Syntax blocks are forms, not programs, and were not run. The runner is at the end of this file.

### Pages: what to try by hand in the window

Paths are under `docs/`. "Read only" means there is nothing to try.

### Start and top level

- [ ] index: read only
- [ ] getting-started: walk it on a clean install: the example, the copy, {kbd}`F5`, the two cells.
- [ ] with-other-apps: variables arriving in a running Simplicial station; a `.jl` run card in Malachite.
- [ ] troubleshooting: read only
- [ ] release-notes: the link.
- [ ] technical/index: read only

### Tutorials

- [ ] tutorials/index: read only
- [ ] tutorials/compare-on-a-board: steps 2 to 5: the breakpoint and watches, dragging to the Board, pinning.
- [ ] tutorials/measured-signal: the series' graph in the Workspace after step 1.
- [ ] tutorials/simulate-and-save: the whole tutorial, with your own `.pst`.

### Guides

- [ ] guides/index: read only
- [ ] guides/write/index: read only
- [ ] guides/write/new-script: {kbd}`Ctrl N`, the first cell, a taken name.
- [ ] guides/write/edit-a-script: completion, find and replace, a change made outside Julix.
- [ ] guides/write/split-into-cells: the rule and the cell count at the foot.
- [ ] guides/run/index: read only
- [ ] guides/run/run-code: each run key and the run controls.
- [ ] guides/run/use-the-repl: history, {kbd}`Tab`, {kbd}`Ctrl C`.
- [ ] guides/run/stop-or-restart: interrupt a loop; restart.
- [ ] guides/run/debug-a-script: the step keys, a condition, a watch.
- [ ] guides/run/use-a-package: add a package from the Launcher while a session is open.
- [ ] guides/run/install-julixbase: the `paperboat package add` command on a clean Paperboat.
- [ ] guides/run/simulate-a-station: with your own `.pst`.
- [ ] guides/run/run-a-flow: with your own `.pst` and `.psf`.
- [ ] guides/see-results/index: read only
- [ ] guides/see-results/inspect-a-variable: the values table of a vector and a matrix; editing a number.
- [ ] guides/see-results/inspect-a-time-series: the Graph, Samples and Time tabs.
- [ ] guides/see-results/look-at-a-figure: pan, zoom, box zoom, pinned reading, 3D orbit.
- [ ] guides/see-results/build-a-board: drag to the Board, remove, {kbd}`Ctrl Z`.
- [ ] guides/see-results/arrange-a-board: sizes, pin, split into plots.
- [ ] guides/organise/index: read only
- [ ] guides/organise/open-a-folder: the Start page and the hub key.
- [ ] guides/organise/open-an-example: the read-only line and its copy button.
- [ ] guides/organise/manage-files: the menu, Space, **Collapse all**, undo, restore.
- [ ] guides/organise/delete-figures: the question for a figure on a Board.
- [ ] guides/organise/arrange-the-window: focus mode and a narrow window.
- [ ] guides/share/index: read only
- [ ] guides/share/write-files: the files appearing in **Files**.
- [ ] guides/share/save-a-figure: the save dialog and its notification.
- [ ] guides/share/save-results: **Save board as…**.
- [ ] guides/share/take-a-screenshot: the three menu entries.
- [ ] guides/share/make-a-package: the dialog, end to end.
- [ ] guides/share/share-a-hub: a second browser, with and without `--run-code`.

### Concepts

- [ ] concepts/index: read only
- [ ] concepts/folder-and-session: a new folder waits for a first run.
- [ ] concepts/cells-and-runs: the values at the line ends.
- [ ] concepts/figures: read only
- [ ] concepts/boards: read only
- [ ] concepts/time-series: read only
- [ ] concepts/stations-in-julia: read only
- [ ] concepts/examples: typing in an example is refused.
- [ ] concepts/shared-hubs: read only

### Reference

- [ ] reference/index: read only
- [ ] reference/interface: walk the window and each dialog; {kbd}`F1` in each panel.
- [ ] reference/shortcuts: try the keys.
- [ ] reference/settings: the **Julix** and **Hub** pages.
- [ ] reference/commands: the terminal commands.
- [ ] reference/formats: read only
- [ ] reference/messages: read only

### Functions

- [ ] reference/functions/index: read only
- [ ] reference/functions/clear-clc: run the example in Julix.
- [ ] reference/functions/series: read only
- [ ] reference/functions/evaluate: read only
- [ ] reference/functions/eachsample: read only
- [ ] reference/functions/timeinfo: read only
- [ ] reference/functions/findtime: read only
- [ ] reference/functions/window: read only
- [ ] reference/functions/resample: read only
- [ ] reference/functions/synchronize: read only
- [ ] reference/functions/vcat: read only
- [ ] reference/functions/arithmetic: read only
- [ ] reference/functions/events: read only
- [ ] reference/functions/lines: read only
- [ ] reference/functions/station: read only
- [ ] reference/functions/rhs: read only
- [ ] reference/functions/matrices: read only
- [ ] reference/functions/linearize: read only
- [ ] reference/functions/simulate: read only
- [ ] reference/functions/simulate-flow: read only
- [ ] reference/functions/system-run: read only
- [ ] reference/functions/flow-run: read only
- [ ] reference/functions/set-variable: read only
- [ ] reference/functions/ode-problem: read only
- [ ] reference/functions/load-results: read only
- [ ] reference/functions/results: read only
- [ ] reference/functions/save-results: read only
- [ ] reference/functions/results-writer: read only
- [ ] reference/functions/rewrite-results: read only
- [ ] reference/functions/errors: read only

## 4. Questions for you, and what is not confirmed

### Two questions

1. **How do users get JulixBase at 1.0.0: a tag, or does it come with Julix?** Today it does not come with Julix, its only tag is `v0.2.1`, and the docs install the repository's `main` (v0.4.0, `8712061`).
2. **The empty Figures tab names an example from another package.** It says "try the example 03-julixplot", which comes from the `julixplot` package and not with Julix (client/WorkspacePanel.tsx, line 212). Keep it, or name `02-notebook`?

### Not confirmed

- Docker Desktop on a Mac is described as not tested. Is that still right?
- `reader.toml` was edited by hand for `start`; technical/index says to use `paperboat hub config`.
- Whether the callout lines in the screenshot placeholders show on separate lines in the reader was not checked by eye.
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
- `scripts/docs-offline.ts` uses old page paths (see the top).
- `shots/README.md` and the scene files name pages and pictures as before the move.

### Reader problems

- `--check` counts a kept, unused picture as an error.
- 26 warnings: `pb:` links have no address until the guides are given to the build (`--guides`).

### Links

- Checked with all five guides' `docs/1.0.0` exported together and `--guides` given: every `pb:` link written in a page, with its heading, resolves. The shared line that a `reference` block draws still links old Paperboat pages (below).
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
- #392 a note in a shared hub is edited in Julix, through Malachite

The shared-hub pages (guides/share/share-a-hub, concepts/shared-hubs) need another look if these merge.

Open issues that may change the docs: #369, #367, #365, #364, #361, #265, #264, #224, #222, #221, #219, #138, #103, #78.

## Runner for the examples

Save it as `run.jl` in a scratch folder with a copy of `docs/` beside it named `pages/`, mount the folder at `/s` in the Julia container, make the environment (JulixBase, JulixPlot, TimeSeries) at `/s/work`, then run `julia --project=/s/work /s/run.jl series` (or `files`, `guides`, `tutorials`).

```julia
# julia --project=/s/work /s/run.jl <group>: runs the pages' own julia blocks, one fresh module and folder per page,
# and prints what each top-level statement gives, as a REPL would.
const DOCS = "/s/pages"
const GROUPS = Dict(
    "series" => ["reference/functions/$n" for n in ("series", "evaluate", "eachsample", "timeinfo", "findtime",
                 "window", "resample", "synchronize", "vcat", "arithmetic", "events", "lines")],
    "files" => ["reference/functions/$n" for n in ("load-results", "results", "save-results", "results-writer",
                "rewrite-results", "errors", "set-variable")],
    "guides" => ["guides/see-results/inspect-a-time-series", "guides/share/save-results", "guides/share/write-files",
                 "concepts/cells-and-runs"],
    "tutorials" => ["tutorials/measured-signal"])

function blocks(page)
    text = read(joinpath(DOCS, page * ".md"), String)
    if startswith(page, "reference/functions/")   # the Syntax block is a form, not a program
        m = match(r"\n## Example\n(.*?)(\n## |\z)"s, text)
        text = m === nothing ? "" : m[1]
    end
    [replace(m[2], Regex("^" * m[1], "m") => "") for m in eachmatch(r"^([ \t]*)```julia\n(.*?)^[ \t]*```"ms, text)]
end

failed = String[]
for page in GROUPS[ARGS[1]]
    println("\n######## ", page)
    mod = Module(:Page)
    cd(mktempdir()) do
        try
            for code in blocks(page)
                for ex in Meta.parseall(code).args
                    ex isa LineNumberNode && continue
                    v = Core.eval(mod, ex)
                    println("> ", replace(string(Base.remove_linenums!(ex isa Expr ? copy(ex) : ex)), '\n' => ' '))
                    if v !== nothing && !(v isa Module)
                        println(Base.invokelatest(sprint, (io, x) -> show(IOContext(io, :limit => true,
                                :displaysize => (20, 100), :module => mod), MIME"text/plain"(), x), v))
                    end
                end
            end
            println("FILES: ", join(readdir(), " "))
        catch e
            push!(failed, page)
            println("FAILED: ", first(sprint(showerror, e), 600))
        end
    end
end
println("\nfailed: ", failed)
```

## Cross-check of the five guides

Changed:

- `guides/share/share-a-hub`: a guest on another computer forwards the share's port over SSH first; the share answers only on the host (`apps/share/src/gateway.ts`).
- `with-other-apps`: it is Malachite that records a hub's history (`server/history.ts`).
- `guides/share/save-results`: a `.pbr` is no longer said to be read by every app.

**App bug (Malachite's reader, `shared/reader/reference.ts`), affects the four app guides:** the line a `reference` block writes about shared entries links `user/shortcuts`, `user/commands`, `user/settings` and `user/messages-launcher` in the Paperboat guide. At 1.0.0 those pages are `reference/...`, so 16 links (four in each app guide) lead nowhere on the site. The export's `--check` does not report them. No docs change can fix it without stand-in pages at the old addresses.

To check by hand:

- [ ] `guides/share/share-a-hub`: join from a second computer through the SSH forward.

## Since the cross-check: main merged

- #391: a shared hub's page copies one of the host's installed examples into a new folder of the hub (`guides/share/share-a-hub`, `concepts/shared-hubs`, `guides/organise/open-an-example`).
- #390 and the notebook example's Stop wording: no page changed.
- #387: CI only.

To check by hand:

- [ ] `guides/share/share-a-hub`: as a guest, Ctrl K, Open example, give a folder name, Copy.
