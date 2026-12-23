# Look at and change a variable

The **Workspace**, at the right of the window, lists the variables that your runs have made, each with its type and its value. Open one to read all its numbers. You can also change them there, to try a value without editing the script.

## Read the values

Click the row of a variable in the **Variables** tab. The row opens. A vector or a matrix shows as a table with its size and the type of its numbers, such as *201-element Float64*; the index counts from 1, as Julia does.

> [!note] Picture: julix-inspect-a-variable-table
> **Shows:** the Variables tab with the row of a vector open to its values.
> **State:** `tank.jl` from the page *Getting started with Julix*, run; the row `h` open.
> **Labels:** 1 Filter variables, 2 the size and type, 3 the values, 4 Open…, 5 Copy value.
> **Crop:** the Workspace panel.
> **Alt:** The list of variables with the vector h open to a table of its values.
> **Caption:** The vector `h` open in **Variables**: its size (2) and its values (3). **Open…** (4) shows them in an editor of their own.

To find a variable in a long list, type part of its name in **Filter variables**. **Copy value** puts the value on the clipboard as text.

## Change a value

Say you want to know how the damping changes a system with the matrix `A`. Run this:

```julia
using LinearAlgebra

A = [0.0 1.0; -2.0 -3.0]
eigvals(A)
```

```text
2-element Vector{Float64}:
 -2.0
 -1.0
```

1. Double-click the row `A` in **Variables**. The matrix opens in an editor.
2. Click the cell with −3, type `-0.3` and press {kbd}`Enter`.
3. Close the editor, and type `eigvals(A)` in the REPL.

```text
2-element Vector{ComplexF64}:
 -0.15 - 1.4062361110425234im
 -0.15 + 1.4062361110425234im
```

With a tenth of the damping the system swings. The REPL, and every cell you run from now on, sees the new matrix.

> [!note] Picture: julix-inspect-a-variable-editor
> **Shows:** the editor of a matrix, over the window.
> **State:** in the folder `tank`, the script of this page run (`A = [0.0 1.0; -2.0 -3.0]`); the row `A` double-clicked in **Variables**; the last cell being changed to `-0.3`.
> **Labels:** 1 the name of the matrix, 2 the tag *edits the session*, 3 the value you change.
> **Crop:** the editor.
> **Alt:** A 2 by 2 matrix in an editor with one of its values being changed.
> **Caption:** A matrix in the editor. The tag (2) says that a change goes to the session.

The script stays as it is. Run it again, and `A` has its old values. When you like what you tried, write it into the script.

## Put in many values

The editor works like a small spreadsheet. **+ row**, **+ column**, **− row** and **− column** change its size. You can also paste a block that you copied from a spreadsheet or a text file: it goes in at the selected cell, and the table grows when it needs to.

## What opens in which way

| Variable | How it shows |
| --- | --- |
| A number | Its value. Double-click the row to change it |
| A vector or matrix of numbers | A table with the first 200 rows and 12 columns, and an editor for all of it |
| A time series, or a run of a station | [[guides/see-results/inspect-a-time-series\|A graph over its times]] |
| Anything else, such as text or a figure | As Julia prints it, to read only |

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The list is empty | Nothing has run since Julia started. Press {kbd}`F5`. |
| The editor says *read-only* | The value isn't a number, a vector or a matrix, or it is too large: the editor takes 100,000 values, or 400 × 400. Change it in code. |
| A decimal turns into a whole number | The matrix holds whole numbers, as in `[0 1; -2 -3]`. Make it with decimals: `[0.0 1.0; -2.0 -3.0]`. |

## See also

- **Topics:** [[guides/see-results/inspect-a-time-series|Look at and edit a time series]], [[guides/see-results/build-a-board|Build a Board of results]], [[guides/run/use-the-repl|Try an expression in the REPL]]
- **Reference:** [[reference/interface#workspace|Workspace]]
