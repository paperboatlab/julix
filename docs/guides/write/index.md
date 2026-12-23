# Write scripts

Make scripts, split them into cells, and edit them with completion and search.

A Julix script is a plain `.jl` file. Lines that start with `##` divide it into *cells*, so you can load your data once and then run only the part you are working on. To Julia those lines are comments: the same file runs from a terminal, on another computer, or inside a package. The editor knows the running session as well as the language, so it completes the names of your own variables, and it writes the Greek letters and symbols that Julia code often uses.

> [!note] Picture: julix-write-script
> **Shows:** the Files panel and the script beside it, with values at the right end of the lines that made them.
> **State:** the folder `tank` with `tank.jl` from the page *Getting started with Julix*, `level.csv` and `signal.jl` from the page *Clean a measured signal*; `tank.jl` open and run with F5; the cursor in the second cell.
> **Crop:** the Files and Script panels, side by side.
> **Alt:** The files of a folder, and a script in three cells with a value at the end of each line.
> **Caption:** A script after a run. Each line that made a value shows it at its right end.

## Topics

### Scripts and cells

```toctree
[[guides/write/new-script]]
[[guides/write/edit-a-script]]
[[guides/write/split-into-cells]]
```

## Examples

| Example | What it shows |
| --- | --- |
| [[getting-started\|Getting started with Julix]] | A script in three cells: data, a fit, a figure |
| [[tutorials/compare-on-a-board\|Fit a step response and compare two tries]] | Cells you run again and again while you try values |

## Related information

- [[concepts/cells-and-runs|Cells and runs]]: what a cell is, and what a run keeps
- [[guides/run/index|Run scripts]]: the next step
