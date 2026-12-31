# The pictures of the guide

Each scene here, `julix-<name>.scene.toml`, is one picture of Julix's guide. The Shots tool of the docs tools opens Julix,
copies the scene's folder to `~` in a test home, does the steps and writes the light and the dark picture with their
numbers. `take.sh` moves them to `../docs/shots/`. A page embeds the `-light` one, and the reader shows its `-dark` twin
in the dark theme. The scenes and their folders live outside `docs/`, so that the folders aren't pages.

The pictures of results in `../docs/shots/` without a scene here are figures that the code of their page saves.

## Taking them

Take them from the released apps, one at a time, in a test copy of Paperboat made by the docs tools, never in your own
home. The copy's `env.sh` puts `shots` on the path:

```sh
. <docs tools>/copies/<name>/env.sh
nice -n 15 shots/take.sh                    # all, or name some: shots/take.sh julix-run-controls
```

Look at every picture, light and dark, at full size before you commit it.

- A number stands beside the title or first key of its part, on no text, and the page says what it stands for.
- No edge goes through a button, a tab's name or a line of text. A dialog is cut at its border, and `# corners 14` at the
  head of its scene makes `take.sh` clear what lies outside the rounded corners (`corners.sh`).
- `shots render <scene>` draws the numbers again over the last raw pictures, without taking them again.
- `julix-share-a-hub-guest` needs two guests: `guest/guest.mjs` shares a hub and drives two browsers.
- `take.sh` joins the three `julix-interface-workspace-*` takes into one picture, `julix-interface-workspace`.
- `julix-use-a-package-needs` needs a test copy without the package Roots, and its first look asks GitHub for Julia's
  registry, which GitHub refuses when the hour's requests are used up.
- A panel that one scene closed stays closed in the next, so a scene that needs it opens it itself.

## The scenes

| Scene, after `julix-` | Folder | Pages that show it |
| --- | --- | --- |
| `arrange-a-board-compare` | `cmp/tank` | `guides/see-results/arrange-a-board` |
| `arrange-the-window-panels` | `tank` | `guides/organise/arrange-the-window` |
| `build-a-board-cards` | `spring/tank` | `guides/see-results/build-a-board`, `reference/interface` |
| `compare-on-a-board-result` | `oven/oven` | `index`, `tutorials/compare-on-a-board`, `tutorials/index` |
| `debug-a-script-paused` | `debug/tank` | `guides/run/debug-a-script` |
| `draw-a-figure-part` | `parts` | `guides/see-results/draw-a-figure` |
| `edit-a-script-completion` | `tank` | `guides/write/edit-a-script` |
| `find-a-wrong-value-paused` | `ship/ship` | `tutorials/find-a-wrong-value` |
| `getting-started-window` | `tank` | `getting-started` |
| `inspect-a-time-series-graph` | `series/tank` | `guides/see-results/inspect-a-time-series` |
| `inspect-a-variable-editor` | `vectors/tank` | `guides/see-results/inspect-a-variable` |
| `inspect-a-variable-table` | `tank` | `guides/see-results/inspect-a-variable` |
| `interface-help` | `tank` | `reference/interface` |
| `interface-window` | `hub/Furuta Lab` | `reference/interface` |
| `interface-workspace-debug` | `debug/tank` | `reference/interface` |
| `interface-workspace-figures` | `tank` | `reference/interface` |
| `interface-workspace-variables` | `tank` | `reference/interface` |
| `look-at-a-figure-cursors` | `pump/tank` | `guides/see-results/look-at-a-figure`, `reference/interface` |
| `look-at-a-figure-list` | `pump/tank` | `guides/see-results/look-at-a-figure` |
| `look-at-a-results-file-plot` | `results/tank` | `guides/see-results/look-at-a-results-file` |
| `look-at-a-results-file-signals` | `results/tank` | `guides/see-results/look-at-a-results-file` |
| `make-a-package-dialog` | `pkg/tank` | `guides/share/make-a-package` |
| `manage-files-menu` | `files/tank` | `guides/organise/manage-files`, `reference/interface` |
| `new-script-first-cell` | `new/tank` | `guides/write/new-script` |
| `open-a-folder-start` | `hub/Furuta Lab` | `guides/organise/open-a-folder`, `reference/interface` |
| `open-an-example-banner` | `banner/tank` | `guides/organise/open-an-example` |
| `organise-files` | `hub/Furuta Lab` | `guides/organise/index` |
| `overview-window` | `plots/plots` | `index` |
| `run-a-flow-workspace` | `flow/cart-pole` | `guides/run/run-a-flow` |
| `run-code-after-run` | `code/tank` | `guides/run/run-code` |
| `run-controls` | `tank` | `guides/run/index`, `reference/interface` |
| `see-results-panels` | `tank` | `guides/see-results/index` |
| `share-a-hub-guest` | `tank` | `guides/share/share-a-hub` |
| `share-note` | `note/Furuta Lab` | `guides/share/index` |
| `split-into-cells-rules` | `tank` | `guides/write/split-into-cells`, `reference/interface` |
| `stop-or-restart-controls` | `stop/tank` | `guides/run/stop-or-restart` |
| `tutorials-julixplot` | `ex3/03-julixplot` | `tutorials/index` |
| `tutorials-notebook` | `ex2/02-notebook` | `tutorials/index` |
| `tutorials-numerics` | `ex1/01-numerics` | `tutorials/index` |
| `tutorials-swing-up` | `ex4/04-cart-pole-casadi` | `tutorials/index` |
| `use-a-package-needs` | `needs/tank` | `guides/run/use-a-package` |
| `use-the-repl-entry` | `tank` | `guides/run/use-the-repl`, `reference/interface` |
| `write-script` | `write/tank` | `guides/write/index` |
