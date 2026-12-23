# Run a script, a cell or a line

Use this to send code to the folder's Julia session.

## Steps

1. Open the script and put the cursor where you want to run.
2. Press the key for what to run:
   - {kbd}`F5` or {kbd}`Ctrl Shift Enter`: the whole script.
   - {kbd}`Ctrl Enter`: the cell at the cursor, or the selection.
   - {kbd}`Shift Enter`: the line, or the selection. The cursor moves to the next line.

## What you see when it worked

The lines that run are outlined, with a spinner at the first. The **REPL** shows what the run printed and its last value. A line that assigned a value shows it at its right end. When the run ends, the run controls say how long it took.

> [!note] Screenshot placeholder: julix-run-code-after-run
> **Shows:** the window after a run of `main.jl`, with values at the line ends, the REPL output and the open run controls.
> **State:** the 02 Notebook example copied to a folder, run with F5.
> **Label:** 1 a value at a line's end, 2 the REPL entry `run main.jl`, 3 the run controls with the run's time.
> **Crop:** whole window 1440x900. Light and dark.

## Variations

- **The run controls:** point at the bottom edge of the script, or press {kbd}`Ctrl .`. They have **Run**, **Run cell**, **Interrupt** and **Restart the Julia session**.
- **From Files:** right-click a `.jl` file and choose **Run**.
- **From the menu:** {menu}`Kernel > Run the script` or {menu}`Kernel > Run cell`.
- **While Julia starts:** the run waits, and the **REPL** says *waiting for Julia to start*.
- **Several runs:** they queue and run one after another.
- **Julia starts with your first run** in a folder that has not been run on this computer: see [The folder and its session](../../concepts/folder-and-session.md).

## If it doesn't work

- **The run failed:** the run controls show the error with its line. Click it to go to the line. The **REPL** shows the error and the trace in your files.
- **Run is off:** the open file is not a `.jl` script.
- **Julia didn't start:** the notification says why. Press **Retry** or {kbd}`F5`. See [Julia didn't start](../../reference/messages.md#julix.msg.julia-not-started).

## See also

- [Cells and runs](../../concepts/cells-and-runs.md)
- [Stop a run or restart Julia](stop-or-restart.md)
