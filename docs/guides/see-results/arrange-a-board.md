# Arrange a Board and compare runs

Use this to set the size and place of cards, and to keep an old run beside a new one.

## Steps

1. Open the Board with {kbd}`Alt B`.
2. Press **Arrange**.
3. Drag a card to a cell, choose its size (S, M, L or XL), or drag its corner.
4. To keep the run a card shows, press its pin.
5. Change your script and run it. Drag the new figure to the Board too.

## What you see when it worked

The pinned card keeps its run, and says when that run was. The other cards follow the latest run.

> [!note] Picture: julix-arrange-a-board-compare
> **Shows:** a Board while you arrange it, with a pinned figure beside the live one.
> **State:** `tank.jl` from the page *Getting started with Julix*, run; its figure on the Board and pinned; `K, τ = argmin(…)` in the script followed by a line `τ = 10.0`, run again, and the new figure added beside the pinned one; **Arrange** on.
> **Labels:** 1 Arrange, 2 the sizes of a card, 3 the pinned card with its date, 4 the live card.
> **Crop:** the Board.
> **Alt:** Two figures side by side on a Board, the left one pinned.
> **Caption:** Two tries side by side. The pinned card (3) keeps the first one; the live card (4) follows the script.

## Variations

- **Separate plots:** for a figure with several plots, its **⋯** has **Split into separate plots**. A notification offers **Undo**.
- **Without a mouse:** in **Arrange**, focus a card and use the arrow keys.
- **Back to the automatic order:** the button in **Arrange**.
- **Keep the whole Board:** **Save board as…** in the Board's **⋯** writes a `.pbr` results file. **Export…** in a card's **⋯** writes that card alone.
- **Follow the script again:** **Unpin** in the card's **⋯**, or press the pin again.

## If it doesn't work

- **The pin is greyed:** the card has nothing to show now. Run the script.

## See also

- [Build a Board](build-a-board.md)
- [Formats](../../reference/formats.md#board-files)
