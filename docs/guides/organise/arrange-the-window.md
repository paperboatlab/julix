# Arrange the window

The script stands in the middle of the window, and four panels lie around it. Show the ones you need for what you are doing, and give the rest of the room to the script.

## Show and hide the panels

| Panel | Key | You need it to |
| --- | --- | --- |
| **Files** | {kbd}`Ctrl B` | Open scripts and data |
| **Figure** | {kbd}`Ctrl Alt F` | See what the script drew |
| **REPL** | {kbd}`Ctrl J` | Read what the script printed, and type single lines |
| **Workspace** | {kbd}`Ctrl Alt B` | Look at variables, figures of earlier runs, and the debugger |

The same key hides the panel again. **Files** and the **Workspace** leave a slim bar with their name; click it, and the panel is back. The **View** menu and the **Panels** button at the top right show and hide them too.

> [!note] Picture: julix-arrange-the-window-panels
> **Shows:** the window with two panels closed to slim bars, and the Panels button pressed.
> **State:** `tank.jl` from the page *Getting started with Julix*, run; Files and the Workspace closed; the Panels button at the top right pressed, so that its four small windows show.
> **Labels:** 1 the Panels button, 2 a closed panel, 3 the edge between two panels, which you drag.
> **Crop:** the whole window.
> **Alt:** Julix with the script and its figure side by side, two panels closed to slim bars, and a small picture of the window for each panel.
> **Caption:** Files and the Workspace are closed to slim bars (2), so the script and the figure have the room. The Panels button (1) shows and hides each panel.

## Give a panel more room

Drag the edge between the script and a panel. A double click on the edge brings back the usual width. Julix remembers the widths, and which panels show, for the next time.

## See only the script

{kbd}`Ctrl Shift F`, or {menu}`View > Focus mode`, folds all four panels away. The same key brings them back as they were, with their sizes. This is good for reading a long script, or for writing one.

{kbd}`Ctrl Shift E` goes the other way: it shows **Files** and puts the keyboard there, wherever you are.

## Work in a small window

The script never gets narrower than 320 pixels. When a window is too small for everything, the panels at the sides fold to slim bars, and the one you opened last stays open the longest. Click a folded panel to see it for a moment, over the script; a click in the script folds it again. When you widen the window, the panels come back by themselves.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| There is no **Figure** panel | It comes with the first figure of the folder. |
| A panel doesn't stay open | The window is too narrow for it. Widen the window, or hide another panel. |
| The script is gone, and cards are in its place | You are on the Board. {kbd}`Alt B` brings you back to the script. |

## See also

- **Topics:** [[guides/see-results/build-a-board|Build a Board of results]]
- **Reference:** [[reference/interface|Interface]], [[reference/shortcuts|Keyboard shortcuts]]
