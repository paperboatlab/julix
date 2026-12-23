# Delete or clear figures

Julix keeps every figure your scripts draw, also those of last week, and never deletes one by itself. When the list gets long, take away the figures you don't need any more, one by one or a whole run at once.

## Delete figures from the list

Open the **Figures** tab of the **Workspace**. The **×** on a figure deletes that figure, and the **×** on the line of a run deletes all figures of the run. With the keyboard, select a figure and press {kbd}`Delete`.

A notification offers **Undo**. When the figure is on a [[concepts/boards|Board]], Julix asks first and names the Board, because the card goes too. **Undo** brings back both.

## Clear the Figure panel

**Clear figure** at the top of the **Figure** panel, or {kbd}`Alt Delete`, takes away the figure you are looking at. It is gone from the list as well, and **Undo** brings it back.

Clearing never asks and leaves your Boards alone. A pinned card still has its figure, and a card that follows the script is grey until the script runs again.

## Know where they are

The figures lie in your folder, in `.julix/figures/`, one folder for each run. In a hub it is `.paperboat/julix/figures/`. They come along when you copy the folder. A JulixPlot figure is kept with all its points, so a figure of a long measurement can take many megabytes.

## See also

- **Topics:** [[guides/see-results/look-at-a-figure|Look at a figure]], [[guides/share/save-a-figure|Save a figure]]
- **Concepts:** [[concepts/figures|Figures]]
- **Reference:** [[reference/formats|File formats]]
