# Split a script into cells

Use this to cut a long script into pieces that you run one at a time.

## Steps

1. Put the cursor where a new piece should start.
2. Type `##` at the start of the line, then a space and a title: `## Fit the model`.
3. Press {kbd}`Ctrl Enter` to run only that cell.

## What you see when it worked

A thin rule appears above the line. The cell the cursor is in is tinted, and the foot of the editor says which it is, for example *cell 2 of 5*.

> [!note] Picture: julix-split-into-cells-rules
> **Shows:** a script with three cells, the second one tinted because the cursor is in it.
> **State:** `tank.jl` from the page *Getting started with Julix*, run once with F5; the cursor in the cell *Fit a first-order model*.
> **Labels:** 1 the rule above the title of a cell, 2 the tinted cell, 3 the place in the foot of the editor.
> **Crop:** the Script panel.
> **Alt:** A script with three cells, the second one tinted.
> **Caption:** A rule marks the start of each cell (1). The tinted cell is the one the cursor is in (2), and the foot says which it is (3).

## Variations

- **The lines before the first** `##` are a cell of their own.
- **A comment that is not a cell:** `#` or `###`. Only a line that starts with `##` and a space, or is `##` alone, opens a cell.

## If it doesn't work

- **No rule appears:** `##` is not at the start of the line, or no space follows it.

## See also

- [Cells and runs](../../concepts/cells-and-runs.md)
- [Run a script, a cell or a line](../run/run-code.md)
