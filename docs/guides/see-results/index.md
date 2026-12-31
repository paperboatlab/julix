# See results

Look at variables, time series and figures, and compare runs on a Board.

What a run made stays in the session, and Julix shows it in three places. The **Workspace** lists the variables: you open one to read its values, and change them there. The **Figure** panel shows what your code drew, and you pan, zoom and turn it with the mouse. A *Board* is a page you put together from both: drag figures and variables on it, and they follow your next runs, or pin one to keep it as it is and compare.

A run that was saved to a results file, `.pbr`, opens in the **Workspace** too, signal by signal.

![A figure of a tank's level, and beside it the list of variables with the vector h open.](../../shots/julix-see-results-panels-light.webp)

*The figure a script drew, and the variables it left. The row `h` is open to its values.*

## Topics

### Variables and time series

```toctree hidden
[[guides/see-results/inspect-a-variable]]
[[guides/see-results/inspect-a-time-series]]
[[guides/see-results/look-at-a-results-file]]
```

- [[guides/see-results/inspect-a-variable|Look at and change a variable]]: read all its numbers, and try another value without editing the script
- [[guides/see-results/inspect-a-time-series|Look at and edit a time series]]: see a measurement as a graph, and correct a sample by hand
- [[guides/see-results/look-at-a-results-file|Look at a results file]]: open a saved run, plot its signals and export a picture for a report

### Figures

```toctree hidden
[[guides/see-results/draw-a-figure]]
[[guides/see-results/look-at-a-figure]]
[[guides/organise/delete-figures]]
```

- [[guides/see-results/draw-a-figure|Draw a figure]]: make lines, points, bars, maps and surfaces, with labels
- [[guides/see-results/look-at-a-figure|Look at a figure]]: zoom in, read values off a curve, and measure between two points
- [[guides/organise/delete-figures|Delete or clear figures]]: take away the figures you don't need any more

### Boards

```toctree hidden
[[guides/see-results/build-a-board]]
[[guides/see-results/arrange-a-board]]
```

- [[guides/see-results/build-a-board|Build a Board of results]]: keep the plots and numbers you watch on one page that follows your runs
- [[guides/see-results/arrange-a-board|Arrange a Board and compare runs]]: pin a run, see the next one beside it, and place the cards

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
