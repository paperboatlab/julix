# File formats

The files Julix reads and writes.

## Scripts

A `.jl` file: plain Julia, UTF-8. A line that starts with `##` and a space, or is `##`, opens a cell, and the text after it is the cell's title. Julix opens other text files too, and `.mx` files. A web page shows its source with **Open in browser** above it, which shows the page from the folder, so its links and images work. Images are not edited.

## Project files

`Project.toml` and `Manifest.toml` in the folder's top make the folder a Julia project. Julix reads them before the folder's first session, and may add JulixPlot to `Project.toml`.

## Figures

Saved figures are `.svg` or `.png`, named `<script>-figure-<n>` by default.

## Results files

A `.pbr` is a zip of plain text with a manifest, tables, events, parameters and a log, or the same files in a folder. Julix saves one from a Board and JulixBase reads and writes them. See [save_results](functions/save-results.md). One saved from a Board opens again as a Board.

## Board files

Each Board is `.julix/boards/<name>.toml` (in a hub, `.paperboat/julix/boards/`), where `<name>` is the Board's name in lower case with `-`.

| Key | Values | Default | Meaning |
| --- | --- | --- | --- |
| `name` | text, up to 200 characters | required | The Board's name. |
| `columns` | 1 to 24 | 6 | Columns of the grid. |
| `[[card]]` | tables | none | The cards, in order. |

Each card:

| Key | Values | Meaning |
| --- | --- | --- |
| `id` | text, unique | Required. |
| `kind` | `variable`, `figure`, `plot` | Required. |
| `name` | text | The variable, for a variable card. |
| `script`, `figure` | path, number from 1 | The script and figure number, for figure and plot cards. |
| `plot` | number from 1 | The plot, for a plot card. |
| `run` | run id | For a REPL figure. |
| `show` | `number`, `table`, `plot` | How it shows. |
| `size` | `S`, `M`, `L`, `XL` | Default `M`. |
| `at` | `[column, row]` | A kept place. |
| `span` | `[columns, rows]` | Its own size. |
| `pinned` | a time | The run it keeps. |

```toml
name = "Compare"
columns = 6

[[card]]
id = "c1"
kind = "variable"
name = "rms"
size = "S"
```

A pinned card's copy is `boards/<name>/<card id>.json`. A file in the folder that is not a Board is left as it is, and said so.

## What Julix keeps in a folder

`.julix/` (in a hub, `.paperboat/julix/`), which you can delete:

| Item | Holds |
| --- | --- |
| `boards/` | Boards and their pinned copies. |
| `figures/<run>/` | Each run's figures, `<n>.svg`, `<n>.png`, or `<n>.json` with a preview `<n>.thumb.png` for JulixPlot, and `run.json`, the run's record. |
| `trash/` | What went to the trash, kept 30 days (a plain folder). |

A hub's trash is `.paperboat/trash/`. An example's figures and Boards are kept in a temporary folder.

## Packages and settings

A `.pbpkg` is a package in one file, from **Save as .pbpkg…**: [packages](pb:paperboat/develop/packages). `settings.json` and `recent.json` are shared by every app: [files the apps share](pb:paperboat/reference/formats#settings-json).

## See also

- [Messages](messages.md)
