# Split a script into cells

A *cell* is a part of a script that you can run by itself. Split a long script into cells to work on one step at a time: load the data once, then run the fit again and again while you change it.

> [!note] Picture: julix-split-into-cells-rules
> **Shows:** a script with three cells, the second one tinted because the cursor is in it.
> **State:** `tank.jl` from the page *Getting started with Julix*, run once with F5; the cursor in the cell *Fit a first-order model*.
> **Labels:** 1 the rule above the title of a cell, 2 the tinted cell, 3 the place in the foot of the editor.
> **Crop:** the Script panel.
> **Alt:** A script with three cells, the second one tinted.
> **Caption:** A rule marks the start of each cell (1). The tinted cell is the one the cursor is in (2), and the foot says which it is (3).

## Start a cell

Type `##` at the start of a line, then a space and a title. The line and everything below it, up to the next `##`, become a cell:

```julia
using Statistics

## Load the measurement
# The current of a motor in A, ten samples a second
i = [0.0, 1.9, 3.1, 3.8, 4.3, 4.6, 4.7, 4.9, 4.9, 5.0]

## Find the rise time
# From 10 % to 90 % of the last value
final = mean(i[end-1:end])
rise = (findfirst(>=(0.9final), i) - findfirst(>=(0.1final), i)) / 10
```

A thin rule appears above each title. The lines before the first `##` are a cell of their own, which is a good place for `using`.

## Run one cell

1. Put the cursor anywhere in the cell. The cell is tinted, and the foot of the editor says which it is: *cell 3 of 3*.
2. Press {kbd}`Ctrl Enter`.

A cell sees the variables that earlier runs left in the [[concepts/folder-and-session|session]]. In the example, run the script once with {kbd}`F5`; `rise` is 0.4 s. Then change `0.9final` to `0.8final` and run only the last cell. The current is still there, and `rise` becomes 0.3 s.

## Comments that don't start a cell

Only `##` with a space after it, or `##` alone, starts a cell. Other comments stay in the cell they are in:

| Line | Meaning |
| --- | --- |
| `## Find the rise time` | Starts a cell called *Find the rise time* |
| `##` | Starts a cell without a title |
| `# measured on Monday` | A comment |
| `### Units` | A comment |

To Julia all four are comments. A script with cells runs the same from a terminal, on another computer, or when another script includes it.

## Tips

- Keep a step that takes long, such as reading a large file, in a cell of its own, and what you try out in the next one.
- After some changes, run the whole script with {kbd}`F5`. It shows whether the cells still work in their order.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| No rule appears above a title | The `##` isn't at the start of the line, or no space follows it. |
| A cell says that a variable is not defined | The cell that makes it hasn't run since Julia started. Run that cell first, or the whole script. |

## See also

- **Topics:** [[guides/run/run-code|Run a script, a cell or a line]]
- **Concepts:** [[concepts/cells-and-runs|Cells and runs]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]]
