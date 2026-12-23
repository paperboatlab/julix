# Try an expression in the REPL

Use this to ask the session something without changing a script.

## Steps

1. Click the line at the bottom of the **REPL**. {kbd}`Ctrl J` shows the **REPL** when it is hidden.
2. Type an expression, such as `sum(1:10)`.
3. Press {kbd}`Enter`.

## What you see when it worked

The expression appears after `julia>`, with its value below. What it defines stays in the session for the next run.

> [!note] Screenshot placeholder: julix-use-the-repl-entry
> **Shows:** the REPL with two entries and the input line.
> **State:** after a run of the 02 Notebook example, the expression `K̂ / τ̂` entered.
> **Label:** 1 an entry after `julia>`, 2 the input line, 3 the REPL key in the strip.
> **Crop:** the REPL panel. Light and dark.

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
