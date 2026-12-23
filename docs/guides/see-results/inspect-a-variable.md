# Look at and change a variable

Use this to see what a variable holds, and to change its numbers in the session.

## Steps

1. Open the **Workspace**'s **Variables** tab. {kbd}`Ctrl Alt B` shows the **Workspace** when it is hidden.
2. Click the variable's row.
3. To change it, press **Open…**, or double-click the row.
4. Change a number and close the editor.

## What you see when it worked

The row opens with its value, **Open…** and **Copy value**. A vector or a matrix shows as a table of its values by index, with its size and element type, such as *3 × 4 Float64*. The editor changes the session at once, and the next run sees the new value.

> [!note] Screenshot placeholder: julix-inspect-a-variable-table
> **Shows:** the Variables tab with a vector row open to its table of values.
> **State:** the 02 Notebook example run; the vector `h` opened.
> **Label:** 1 Filter variables, 2 the open row's size and type, 3 the values table, 4 Open…, 5 Copy value.
> **Crop:** the Workspace panel. Light and dark.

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
