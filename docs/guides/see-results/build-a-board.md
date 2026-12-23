# Build a Board of results

Use this to put the figures and variables that matter side by side, in place of the script.

## Steps

1. Run your script, so there are variables and figures.
2. In the **Workspace**, drag a variable's row, or a figure from the **Figures** tab, out of the panel. The Board appears.
3. Drop it on a cell.
4. Press {kbd}`Alt B` to see the Board again.

## What you see when it worked

The card shows on the Board. You go back to the script, and a notification says it was added, with **Show** and **Undo**.

> [!note] Picture: julix-build-a-board-cards
> **Shows:** a Board with a figure, two numbers and the values of a vector.
> **State:** `tank.jl` from the page *Getting started with Julix*, run; the figure, `K`, `τ` and `h` dragged to the Board, the figure large at the left and the other cards beside it.
> **Labels:** 1 the Board key, 2 the card of a figure, 3 the card of a variable, 4 Arrange, 5 the ⋯ menu of the Board.
> **Crop:** the Board with the right end of the bar above it.
> **Alt:** A Board with a figure, two numbers and a table of values.
> **Caption:** A Board with results of one script. Cards follow the script: run it again and they change.

## Variations

- **Open the Board:** press **Board** at the top right, or {menu}`View > Board`, or {kbd}`Alt B`. Again, to go back.
- **Choose a Board while dragging:** hold over a tab to switch to it, or drop on **New board**.
- **Cancel a drag:** release on the strip at the top, or press {kbd}`Esc`.
- **New, rename or remove a Board:** the Board's **⋯** menu. Removing offers **Undo**.
- **Remove a card:** its **×**, {kbd}`Delete`, or **Remove** in its **⋯** menu. {kbd}`Ctrl Z` on the Board brings back the last one removed.
- **The same figure twice:** allowed. A live variable card that is on the Board already is not added again.

## If it doesn't work

- **A card is greyed:** its variable or figure is not there now, for example after a restart. Run the script and the card fills again.

## See also

- [Arrange a Board](arrange-a-board.md)
- [Boards](../../concepts/boards.md)
