# Try an expression in the REPL

Use this to ask the session something without changing a script.

## Steps

1. Click the line at the bottom of the **REPL**. {kbd}`Ctrl J` shows the **REPL** when it is hidden.
2. Type an expression, such as `sum(1:10)`.
3. Press {kbd}`Enter`.

## What you see when it worked

The expression appears after `julia>`, with its value below. What it defines stays in the session for the next run.

> [!note] Picture: julix-use-the-repl-entry
> **Shows:** the REPL with a run, two expressions and their answers, and the input line.
> **State:** `tank.jl` from the page *Getting started with Julix*, run with F5; then `5 + τ * log(10)` and `maximum(h)` entered.
> **Labels:** 1 the entry of a run, 2 an expression and its answer, 3 the input line.
> **Crop:** the REPL panel.
> **Alt:** The REPL with the output of a run and two expressions with their answers.
> **Caption:** The REPL: 1 what a run printed, 2 an expression and its answer, 3 the line where you type.

## Variations

- **History:** {kbd}`Up` and {kbd}`Down` go through what you typed, the last 200 lines.
- **Completion:** {kbd}`Tab` completes a name. With several matches, what they share goes in and the rest are listed under the line. It also turns a LaTeX name into its symbol: `\pi` then {kbd}`Tab` gives `π`.
- **Interrupt:** {kbd}`Ctrl C` on the line stops what is running, when nothing is selected.
- **Figures:** a figure the expression shows opens in the **Figure** panel. **→ figure** in the REPL shows it again.
- **Clear:** `clc()` clears the REPL.

## If it doesn't work

- {kbd}`Tab` says *completions need the session: run something first*: Julia has not started. Run something, or wait.

## See also

- [Run a script, a cell or a line](run-code.md)
- [Look at and change a variable](../see-results/inspect-a-variable.md)
