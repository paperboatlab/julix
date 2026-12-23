# Cells and runs

A script is plain Julia, split into cells by lines that start with `##`.

## What it is

A line that starts with `##` opens a cell, which runs to the next such line or the end. The lines before the first `##` are a cell too. The text after `##` is the cell's title. To Julia, `##` is a comment, so the file runs anywhere Julia does.

```julia
## Make the data
t = collect(range(0, 60; length = 200))
h = @. 2.5 * (1 - exp(-t / 8))

## Look at the end
K̂ = h[end]
```

There are four kinds of run: the script, a cell, a line or selection, and a REPL expression. Runs queue and the session takes one at a time.

## Why it works this way

Work on a problem means running a piece, looking, changing and running again. Cells give the pieces names without turning the file into a notebook format: the file stays the record and the outputs stay in the window.

## What it means in practice

- **Line numbers stay true.** An error in a cell from line 40 says its line in the file.
- **Lines show what they made.** A line that assigns shows its value at its right end: a number, a small plot for a vector, a small picture for a matrix, or **→ figure**. It goes when you change the line.
- **The script is saved before it runs.**
- **The last value is shown** in the REPL, or as a figure when it draws itself as SVG or PNG.
- **`clear()` and `clc()`** split a run: the session is emptied, or the REPL cleared, and the rest goes on.

## See also

- [Split a script into cells](../guides/write/split-into-cells.md)
- [Run a script, a cell or a line](../guides/run/run-code.md)
