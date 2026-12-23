# Split a script into cells

Use this to cut a long script into pieces that you run one at a time.

## Steps

1. Put the cursor where a new piece should start.
2. Type `##` at the start of the line, then a space and a title: `## Fit the model`.
3. Press {kbd}`Ctrl Enter` to run only that cell.

## What you see when it worked

A thin rule appears above the line. The cell the cursor is in is tinted, and the foot of the editor says which it is, for example *cell 2 of 5*.

> [!note] Screenshot placeholder: julix-split-into-cells-rules
> **Shows:** the editor with several cells.
> **State:** `main.jl` of the 02 Notebook example; the cursor in the third cell.
> **Label:** 1 a cell line starting with `##`, 2 the tinted cell, 3 the foot saying which cell.
> **Crop:** the Script panel. Light and dark.

## Variations

- **The lines before the first** `##` are a cell of their own.
- **A comment that is not a cell:** `#` or `###`. Only a line that starts with `##` and a space, or is `##` alone, opens a cell.

## If it doesn't work

- **No rule appears:** `##` is not at the start of the line, or no space follows it.

## See also

- [Cells and runs](../../concepts/cells-and-runs.md)
- [Run a script, a cell or a line](../run/run-code.md)
