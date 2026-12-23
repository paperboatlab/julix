# Arrange the panels

Use this to show the panels you need and give the script room.

## Steps

1. Press {kbd}`Ctrl B` for **Files**, {kbd}`Ctrl Alt F` for the **Figure**, {kbd}`Ctrl J` for the **REPL**, {kbd}`Ctrl Alt B` for the **Workspace**.
2. Drag the edge between the script and the **Figure** to share the width.

## What you see when it worked

The panel shows or hides. A hidden side panel keeps a slim bar with its name; click it to show the panel.

> [!note] Screenshot placeholder: julix-arrange-the-window-panels
> **Shows:** the window with some panels hidden as slim bars and the View menu open.
> **State:** 02 Notebook run; Files hidden.
> **Label:** 1 the View menu, 2 the panels key, 3 a slim bar, 4 the edge to drag.
> **Crop:** whole window 1440x900. Light and dark.

## Variations

- **The same from the bar:** the **View** menu and the panels key at the top right.
- **Focus mode:** {kbd}`Ctrl Shift F`, or {menu}`View > Focus mode`, folds **Files**, the **Figure**, the **REPL** and the **Workspace**. The same key brings them back as they were, sizes included; opening each by hand ends it too. It works in the script with Standard, Vim and Helix keys, and {kbd}`Escape` does not leave it.
- **A narrow window:** the script keeps at least 320 px. The side panels fold to slim bars, the **Figure** kept longest, then **Files**, then the **Workspace**; a panel you open counts as last opened and is kept first. A folded panel opened again takes its place if it fits, folding the others, and otherwise lies over the script; a click in the script or {kbd}`Escape` folds it again. Widen the window and the panels come back.
- **Show Files and focus it:** {kbd}`Ctrl Shift E`.

Julix remembers which panels show in this browser.

## If it doesn't work

- **No Figure panel:** it appears once there is a figure.

## See also

- [Interface](../../reference/interface.md)
