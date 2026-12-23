# Boards

A Board is a page of cards, kept with the folder, that shows the results you chose side by side.

## What it is

The Board takes the place of the script, the Figure panel and the REPL. A card holds a variable or a figure. A folder can have several Boards, each a file in `.julix/boards/`.

A card is **live** or **pinned**. A live card follows the latest run of its script (a figure from the REPL keeps its run). A pinned card keeps the run it was pinned from, in a copy beside the Board.

## Why it works this way

The window's panels show what is current. A Board keeps what matters, so you can change the script and watch the same few results, or compare them with an earlier run.

## What it means in practice

- **A card shows as what it is:** a number as Julia prints it, a vector or matrix as a table, a series as a small graph, a figure as itself.
- **A card with nothing to show is greyed** and says why, for example that the variable was cleared. Run the script and it fills again.
- **Sizes** are S, M, L and XL. A new card is L for a figure, M for a vector, matrix or series, else S.
- **The files belong to the folder:** copy the folder and its Boards come along.
- **Export** to a `.pbr` results file to give the numbers to someone else.
- **An example's Boards** are kept in a temporary folder outside it, which the system may clear.

## See also

- [Build a Board](../guides/see-results/build-a-board.md)
- [Formats](../reference/formats.md#board-files)
