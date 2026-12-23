# Try an expression in the REPL

The REPL is the panel below the script. It shows what every run printed, and its last line takes any Julia code. Use it to look at a value, try a function or change a variable, without touching the script. It works in the same [[concepts/folder-and-session|session]] as your scripts, so it sees their variables.

## Type an expression

Run `tank.jl` from [[getting-started|Getting started with Julix]], or any script of yours. Then click the line after `julia>`, type and press {kbd}`Enter`:

```text
julia> 5 + τ * log(10)
37.69670832051545
julia> maximum(h)
4.896936204924396
```

The first answer is the time when the tank has reached 90 % of its level, and the second its highest reading.

> [!note] Picture: julix-use-the-repl-entry
> **Shows:** the REPL with a run, two expressions and their answers, and the input line.
> **State:** `tank.jl` from the page *Getting started with Julix*, run with F5; then `5 + τ * log(10)` and `maximum(h)` entered.
> **Labels:** 1 the entry of a run, 2 an expression and its answer, 3 the input line.
> **Crop:** the REPL panel.
> **Alt:** The REPL with the output of a run and two expressions with their answers.
> **Caption:** The REPL shows what a run printed (1) and the expressions you typed with their answers (2). You type in the last line (3).

The answer is also in the variable `ans`, for the next expression. A semicolon at the end hides it.

What you define here stays in the session. `h = h[1:100]` in the REPL changes `h` for the next cell you run too; run the script again to get the whole measurement back.

## Type less

| Key | What it does |
| --- | --- |
| {kbd}`Tab` | Completes a name. When several names fit, it writes what they have in common and lists them |
| `\pi` {kbd}`Tab` | Writes the symbol `π`. [[guides/write/edit-a-script#write-greek-letters-and-symbols\|All symbols]] work as in a script |
| {kbd}`Up`, {kbd}`Down` | Goes through what you typed before. Julix keeps the last 200 lines |

## Look at a figure

An expression that makes a figure shows it in the **Figure** panel. In the REPL the figure is a line such as **→ figure 2**. Click it to see that figure again.

## Clear the REPL

Type `clc()` to empty the panel. The variables stay. {kbd}`Ctrl J` hides the REPL, and shows it again.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *completions need the session: run something first* | Julia hasn't started. Run something, then press {kbd}`Tab` again. |
| Nothing happens after {kbd}`Enter` | Another run is still going, and the expression waits for it. {kbd}`Ctrl C` in the line stops that run. |

## See also

- **Topics:** [[guides/run/run-code|Run a script, a cell or a line]], [[guides/see-results/inspect-a-variable|Look at and change a variable]]
- **Functions:** [[reference/functions/clear-clc|clear, clc]]
