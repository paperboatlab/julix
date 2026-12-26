# File formats

The files that Julix reads and writes. Your scripts and Boards are plain text, so you can read them without Julix and compare their versions with Git.

| File | What it is |
| --- | --- |
| [`.jl`](#scripts) | A script |
| [`Project.toml`, `Manifest.toml`](#project-files) | The packages of a folder |
| [`.svg`, `.png`](#figures) | A figure that you saved |
| [`.pbr`](#results-files) | The results of a run |
| [`.julix`](#what-julix-keeps-in-a-folder) | What Julix keeps in the folder: figures, Boards, the trash |
| [`.toml` in `.julix/boards`](#board-files) | A Board |
| [`.pbpkg`](#packages-and-settings) | A package |

## Scripts

A `.jl` file has plain Julia code, as UTF-8 text. A line with `##` alone, or `##` and a space, opens a [[guides/write/split-into-cells|cell]], and the text after it is the title of the cell. For Julia it is a comment, so the script also runs outside Julix.

Julix opens other files too:

| File | In Julix |
| --- | --- |
| Other text, such as `.csv`, `.toml`, `.txt` or `.mx` | You read and edit it |
| A web page, `.html` | You edit its source. **Open in browser** shows the page, with the pictures and pages it links to in the folder. A guest of a [[guides/share/share-a-hub\|shared hub]] has the source only |
| A flow, a model or a note | You look at it, and **Open in** hands it to its app |
| A mesh, `.stl`, `.obj` or `.ply` | It shows as a 3D figure: [[guides/see-results/draw-a-figure#draw-a-part-from-a-file\|Draw a part from a file]] |
| A picture | You can't edit it here |

Text in another encoding than UTF-8 isn't opened, because saving it could change letters.

## Project files

`Project.toml` and `Manifest.toml` at the top of the folder are Julia's own files. They say which packages the scripts need, and in which versions. Julix installs what they list before Julia starts in the folder for the first time, and changes neither of them.

## Figures

A figure that you [[guides/share/save-a-figure|save]] is an `.svg` or `.png` file. The dialog suggests a name from the script and the number of the figure, such as `tank-figure-1.svg`.

## Results files

A `.pbr` file keeps the signals of a run with their times and units, its parameters and events, and what made it. It is a zip archive of plain text, or a folder with the same files in it. JulixBase [[reference/functions/save-results|writes]] and [[reference/functions/load-results|reads]] it, a click on it in **Files** [[guides/see-results/look-at-a-results-file|loads it as a variable]], and [[guides/see-results/arrange-a-board#give-the-board-to-someone|a Board]] saves one with the numbers behind its cards. What looks like a password, a key or a token is [[reference/functions/save-results#what-is-left-out|left out]], and a change to a file [[reference/functions/rewrite-results|leaves a mark]] in it. The Paperboat guide says [what else reads it](pb:paperboat/concepts/results).

## Board files

Every [[concepts/boards|Board]] is a file in `.julix/boards`. The Board *Board 1* is `board-1.toml`: the name in small letters, with hyphens. This one has a number and a figure:

```toml
name = "Board 1"
columns = 6

[[card]]
id = "c2"
kind = "variable"
name = "overshoot"
size = "S"
at = [3, 0]
pinned = "2026-12-24T22:11:10.692Z"

[[card]]
id = "c1"
kind = "figure"
script = "spring.jl"
figure = 1
size = "L"
at = [0, 0]
```

The Board itself has two values, and then its cards:

| Name | Value | What it is |
| --- | --- | --- |
| `name` | Text, up to 200 characters | The name of the Board |
| `columns` | 1 to 24, or 6 without it | How many columns it has |

Each `[[card]]` has these. Only `id`, `kind`, and what the card shows are needed.

| Name | Value | What it is |
| --- | --- | --- |
| `id` | Text | A name for the card that no other card has |
| `kind` | `variable`, `figure`, `plot` | What the card shows. A `plot` is one plot of a figure |
| `name` | Text | The variable |
| `script` | A path in the folder | The script that draws the figure |
| `figure` | 1, 2, … | Which of its figures |
| `plot` | 1, 2, … | Which plot of the figure |
| `run` | The name of a run | The run in which you drew it in the REPL |
| `show` | `number`, `table`, `plot` | How a variable is shown |
| `size` | `S`, `M`, `L`, `XL` | Its size, `M` without it |
| `span` | `[columns, rows]` | Its size in cells, when you dragged its corner |
| `at` | `[column, row]` | Its place. The first column and the first row are 0 |
| `pinned` | A time | When the run began that a pinned card keeps |

A pinned card has a copy of what it shows in a folder with the name of the Board, for example `board-1/c2.json`. When a file in `boards` isn't a Board, Julix leaves it as it is and [says so](messages.md#julix.msg.board-file-bad).

## What Julix keeps in a folder

Julix writes its own files into the folder `.julix`, which **Files** doesn't show. In a [hub](pb:paperboat/concepts/hubs) the same files are in `.paperboat/julix`. After a run of `tank.jl`, a Board and a pinned card, the folder has this in it:

```text
.julix
├── boards
│   ├── board-1.toml
│   └── board-1
│       └── c2.json
└── figures
    └── 20261224-220652-001
        ├── 1.json
        ├── 1.thumb.png
        └── run.json
```

| In it | What it has |
| --- | --- |
| `boards` | The Boards, and the copies of pinned cards |
| `figures` | A folder for each run, with its date and time in UTC |
| `trash` | What you deleted in **Files**, for 30 days. A hub has its trash in `.paperboat/trash` |
| `figures-undo` | The figures that you deleted last, until **Undo** can't bring them back any more |
| `recovery` | Text of a [[concepts/shared-hubs\|shared]] script that couldn't be saved, or that another program replaced by an older text |

In the folder of a run, `1.json` is the first figure, drawn with JulixPlot, and `1.thumb.png` its small picture for the list. A figure of another package is `1.svg` or `1.png`. `run.json` has the text of the script as it ran, the version of Julia, and how long the run took.

When you make the folder a hub, the next time Julix opens it, the Boards with their pinned copies, the figures of earlier runs and the trash move to where a hub keeps them, so none of them is lost.

You can delete `.julix`. Your files stay, and the figures, the Boards and the trash are gone. An example can't be written to, so what belongs to it is in a temporary folder.

## Packages and settings

A `.pbpkg` file is a [[guides/share/make-a-package|package]] in one file, to send to somebody. [The package file](pb:paperboat/develop/packages) describes what is in it.

The settings and the list of what you opened belong to all Paperboat apps: [`settings.json` and `recent.json`](pb:paperboat/reference/formats#settings-json).

## See also

- **Topics:** [[guides/share/save-results|Save results]], [[guides/share/write-files|Read and write files from a script]]
- **Concepts:** [[concepts/folder-and-session|The folder and its session]], [[concepts/boards|Boards]]
- **Reference:** [File formats of Paperboat](pb:paperboat/reference/formats)
