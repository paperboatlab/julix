# Write scripts

Make scripts, split them into cells, and edit them with completion and search.

A Julix script is a plain `.jl` file. Lines that start with `##` divide it into *cells*, so you can load your data once and then run only the part you are working on. To Julia those lines are comments: the same file runs from a terminal, on another computer, or inside a package. The editor knows the running session as well as the language, so it completes the names of your own variables, and it writes the Greek letters and symbols that Julia code often uses.

![The files of a folder, and a script in three cells with a value at the end of each line.](../../shots/julix-write-script-light.webp)

*A script after a run. Each line that made a value shows it at its right end.*

## Topics

### Scripts and cells

```toctree hidden
[[guides/write/new-script]]
[[guides/write/edit-a-script]]
[[guides/write/split-into-cells]]
```

- [[guides/write/new-script|Make a new script]]: give it a name and a place, and see each value beside the line that made it
- [[guides/write/edit-a-script|Edit a script]]: complete names, write `τ` and other symbols, and find and replace text
- [[guides/write/split-into-cells|Split a script into cells]]: work on one step again and again, without running the rest

## Examples

| Example | What it shows |
| --- | --- |
| [[getting-started\|Getting started with Julix]] | A script in three cells: data, a fit, a figure |
| [[tutorials/compare-on-a-board\|Fit a step response and compare two tries]] | Cells you run again and again while you try values |

## Related information

- [[concepts/cells-and-runs|Cells and runs]]: what a cell is, and what a run keeps
- [[guides/run/index|Run scripts]]: the next step
