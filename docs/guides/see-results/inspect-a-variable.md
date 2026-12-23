# Look at and change a variable

Use this to see what a variable holds, and to change its numbers in the session.

## Steps

1. Open the **Workspace**'s **Variables** tab. {kbd}`Ctrl Alt B` shows the **Workspace** when it is hidden.
2. Click the variable's row.
3. To change it, press **Open…**, or double-click the row.
4. Change a number and close the editor.

## What you see when it worked

The row opens with its value, **Open…** and **Copy value**. A vector or a matrix shows as a table of its values by index, with its size and element type, such as *3 × 4 Float64*. The editor changes the session at once, and the next run sees the new value.

> [!note] Picture: julix-inspect-a-variable-table
> **Shows:** the Variables tab with the row of a vector open to its values.
> **State:** `tank.jl` from the page *Getting started with Julix*, run; the row `h` open.
> **Labels:** 1 Filter variables, 2 the size and type, 3 the values, 4 Open…, 5 Copy value.
> **Crop:** the Workspace panel.
> **Alt:** The list of variables with the vector h open to a table of its values.
> **Caption:** The vector `h` open in **Variables**: 2 its size, 3 its values, 4 opens them in an editor of their own.

> [!note] Picture: julix-inspect-a-variable-editor
> **Shows:** the editor of a matrix, over the window.
> **State:** in the folder `tank`, the matrix `A = [0 1; -2 -3]` made in the REPL; its row double-clicked in **Variables**; one value being changed.
> **Labels:** 1 the name with its size, 2 the tag *edits the session*, 3 the value you change.
> **Crop:** the editor.
> **Alt:** A 2 by 2 matrix in an editor with one of its values being changed.
> **Caption:** A matrix in the editor. The tag (2) says that a change goes to the session.

## Variations

- **Find one:** type part of its name in **Filter variables**, or press {kbd}`Ctrl K` and type it.
- **A large vector or matrix:** the table in the row shows the first 200 rows and 12 columns, and says how many more there are.
- **Read-only values:** numbers can be changed. Other values open as text.
- **Line values:** after a run, a line that assigned a variable shows its value at the line's right end.
- **A time series** shows as a graph: see [Look at and edit a time series](inspect-a-time-series.md).

## If it doesn't work

- **No variables:** run a script or type in the **REPL** first.
- **A large value does not edit:** vectors up to 100,000 values and matrices up to 400 × 400 can be opened as numbers.

## See also

- [Interface: Workspace](../../reference/interface.md#workspace)
- [Build a Board of results](build-a-board.md)
