# Cells and runs

A script is one file, but you rarely run it as one. This page explains what Julix runs when you press {kbd}`F5` or {kbd}`Ctrl Enter`, what stays afterwards, and why a cell can give another result than the whole script.

## Cells

A line that starts with `##` and a space opens a **cell**. The cell goes on to the next such line or to the end of the file, and the lines before the first `##` are a cell too. The text after `##` is its title.

```julia
## The tank
K = 4.97    # cm
τ = 14.2    # s

## The level after a minute
h = K * (1 - exp(-60 / τ))
```

To Julia, `##` is a comment. So the cells exist only in the editor, and the file stays plain Julia: it runs the same in a terminal, or on a computer without Julix. This is the difference from a notebook, which keeps the results in the file. Here the file has your code, and the results stay in the window.

## Runs

| You run | With | Julix gives Julia |
| --- | --- | --- |
| The script | {kbd}`F5` | The whole file, from top to bottom |
| A cell | {kbd}`Ctrl Enter` | The cell that the cursor is in |
| Some lines | {kbd}`Shift Enter` | The selection, or the cursor's line |
| An expression | {kbd}`Enter` in the REPL | What you typed |

All of them go to the same place: the [[concepts/folder-and-session|session]], a running Julia that belongs to the folder. It takes one run at a time, in the order in which you started them. A run you start while another one goes waits for its turn.

Julix saves the script before it runs, so what ran is what the file says. An error names its line in the file, also when you ran only a cell.

## What a run leaves behind

A variable that a run assigns stays in the session until another run changes it, `clear()` removes it, or Julia restarts. That makes cells useful: load a large file once, then run the cell that works with it as often as you like.

It can also mislead you. Here is what happens to the example above when you change `K` and forget to run its cell:

| You do | `K` in the script | `K` in the session | `h` |
| --- | --- | --- | --- |
| Run the script with {kbd}`F5` | 4.97 | 4.97 | 4.90 |
| Change the first cell to `K = 6` | 6 | 4.97 | 4.90 |
| Run the second cell with {kbd}`Ctrl Enter` | 6 | 4.97 | 4.90 |
| Run the script with {kbd}`F5` | 6 | 6 | 5.91 |

In the third step the script and its result don't agree, and nothing is wrong: the cell took the `K` that the session has. The same happens when you delete the line that makes a variable. The variable is still there, and the cells below it work until Julia restarts.

So when a result surprises you, run the whole script. And before you give a script to somebody else, put `clear()` at its top or restart Julia, and run it once from an empty session: only then do you know that it makes everything it needs.

## Where the results show

- **At the line.** A line that assigned a value shows it at its right end. When you change the line, the value goes, because it no longer belongs to what stands there.
- **In the REPL.** Each run is an entry with what it printed, the value of its last line, and its error.
- **In the Workspace.** It lists the variables that the session has now, whichever run made them.
- **In the Figure panel.** It shows the last [[concepts/figures|figure]] of the last run.

## See also

- **Topics:** [[guides/write/split-into-cells|Split a script into cells]], [[guides/run/run-code|Run a script, a cell or a line]], [[guides/run/stop-or-restart|Stop a run or restart Julia]]
- **Functions:** [[reference/functions/clear-clc|clear, clc]]
- **Concepts:** [[concepts/folder-and-session|The folder and its session]]
