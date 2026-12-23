# See results

Look at variables, time series and figures, and compare runs on a Board.

What a run made stays in the session, and Julix shows it in three places. The **Workspace** lists the variables: you open one to read its values, and change them there. The **Figure** panel shows what your code drew, and you pan, zoom and turn it with the mouse. A *Board* is a page you put together from both: drag figures and variables on it, and they follow your next runs, or pin one to keep it as it is and compare.

> [!note] Picture: julix-see-results-panels
> **Shows:** the Figure panel and the Workspace side by side.
> **State:** `tank.jl` from the page *Getting started with Julix*, run with F5; in the Workspace the tab **Variables** with the row `h` open to its values.
> **Crop:** the Figure panel and the Workspace.
> **Alt:** A figure of a tank's level, and beside it the list of variables with the vector h open.
> **Caption:** The figure a script drew, and the variables it left. The row `h` is open to its values.

## Topics

### Variables and time series

```toctree
[[guides/see-results/inspect-a-variable]]
[[guides/see-results/inspect-a-time-series]]
```

### Figures

```toctree
[[guides/see-results/draw-a-figure]]
[[guides/see-results/look-at-a-figure]]
[[guides/organise/delete-figures]]
```

### Boards

```toctree
[[guides/see-results/build-a-board]]
[[guides/see-results/arrange-a-board]]
```

## Functions

| Function | What it does |
| --- | --- |
| [[reference/functions/series\|Series]] | Make a time series from times and values |
| [[reference/functions/lines\|lines, lines!]] | Plot a series or the outputs of a run |

## Examples

| Example | What it shows |
| --- | --- |
| [[tutorials/compare-on-a-board\|Fit a step response and compare two tries]] | Two tries side by side on a Board |
| [[tutorials/measured-signal\|Clean a measured signal]] | A series from a CSV file, looked at, cleaned and saved |

## Related information

- [[concepts/figures|Figures]]: where a figure comes from, and how long it is kept
- [[concepts/boards|Boards]]: cards that follow your runs, and cards that don't
- [[reference/interface#workspace|Interface: Workspace]]: every part of the panel
