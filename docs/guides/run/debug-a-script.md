# Debug a script

Use this to stop a script at a line and look at its variables there.

## Steps

1. Click beside a line number, or put the cursor on the line and press {kbd}`F9`.
2. Press {kbd}`Ctrl F5`, or choose {menu}`Kernel > Start debugging`.
3. When the run stops, press {kbd}`F10` to step over, {kbd}`F11` to step into, or {kbd}`Shift F11` to step out.
4. Press {kbd}`F5` to continue, or {kbd}`Shift F5` to stop.

## What you see when it worked

A dot marks a breakpoint and an arrow the line the run waits at. The **Workspace** shows its **Debug** tab with the **Call stack**, the frame's **Locals**, **Watch** and every breakpoint. The run controls show the step keys.

> [!note] Screenshot placeholder: julix-debug-a-script-paused
> **Shows:** a debug run paused at a breakpoint.
> **State:** the 02 Notebook example copied to a folder; a breakpoint on the line in `gauss_newton` that computes `r`; paused there.
> **Label:** 1 breakpoint and arrow, 2 step keys in the run controls, 3 Call stack, 4 Locals, 5 Watch.
> **Crop:** whole window 1440x900. Light and dark.

## Variations

- **Start from the Debug tab:** **Start debugging** there runs the open script.
- **A condition** (a ring round the dot): right-click the breakpoint and choose **Add condition…**, or type in the breakpoint's **condition** field in the **Debug** tab. The condition is Julia code read where the run stops; it stops when it is true.
- **Turn one off** without removing it: **Disable breakpoint** in its menu, or clear its box in the **Debug** tab. A hollow dot marks it.
- **Pause a running debug run:** {kbd}`F6`, or **Pause** in the run controls.
- **Watch:** add an expression in the **Debug** tab. It is read in the frame each time the run stops.
- **Another frame:** click it in the **Call stack** for its locals. Double-click it to go to its line.
- **Changed breakpoints** are taken at once by the run that is going.

Breakpoints and watch expressions are kept in this browser until you remove them.

## If it doesn't work

- **Start debugging is off:** a debug run is already going, or the open file is not a `.jl` script.

## See also

- [Interface: Workspace](../../reference/interface.md#workspace)
- [Shortcuts](../../reference/shortcuts.md)
