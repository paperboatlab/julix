# Stop a run or restart Julia

Use this to stop code that runs too long, or to throw away everything the session holds.

## Stop a run

1. Point at the run controls at the bottom of the script, or press {kbd}`Ctrl .`.
2. Press **Interrupt**.

## Restart

1. Press **Restart the Julia session** in the run controls, or choose {menu}`Kernel > Restart the Julia session`.

## What you see when it worked

An interrupted run stops with an `InterruptException`, the run controls say where it stopped, and the variables stay. A restarted session has no variables.

> [!note] Picture: julix-stop-or-restart-controls
> **Shows:** the run controls while a run goes on.
> **State:** the script of this page, `slow.jl`, in the folder `tank`, running for about ten seconds; the run controls opened with Ctrl .
> **Labels:** 1 Interrupt, 2 the time the run has taken, 3 Restart the Julia session, 4 the word that says what Julia is doing.
> **Crop:** the last lines of the script, the run controls and the first lines of the REPL.
> **Alt:** The run controls with Interrupt, a running time and the word Running.
> **Caption:** The run controls during a run: 1 interrupts it, 2 counts its time, 3 restarts Julia, 4 says that it runs.

## Variations

- The **runtimes** key in the bar restarts the session too.
- {kbd}`Ctrl C` in the **REPL**, or {menu}`Kernel > Interrupt`, also interrupts.
- **From a script:** `clear()` on a line of its own empties the session and the run goes on. See [clear, clc](../../reference/functions/clear-clc.md).
- **After a package update**, the notification offers **Restart session**, so the new version loads.

## If it doesn't work

- **The run does not stop:** Julia that does not answer within 3 seconds is restarted, and the variables are lost.

## See also

- [The folder and its session](../../concepts/folder-and-session.md)
