# Build a Board of results

A [[concepts/boards|Board]] is a page of cards, and each card shows a figure or a variable. Put on it what you look at after every run, such as one plot and two numbers. The cards change with each run, so you see at a glance what your last change did.

## Put results on it

This script works out how a mass on a spring moves when it is pushed to a new place: how far it swings over, in percent, and when it has settled, in seconds.

```julia
## A mass on a spring, pushed to a new place
using JulixPlot
ζ = 0.2   # the damping
ω = 2.0   # rad/s
t = 0:0.01:20
ωd = ω * sqrt(1 - ζ^2)
y = @. 1 - exp(-ζ * ω * t) * (cos(ωd * t) + ζ / sqrt(1 - ζ^2) * sin(ωd * t))

## How far it swings over, and when it stays within 2 %
overshoot = round(100 * (maximum(y) - 1); digits = 1)
settled = t[findlast(@. abs(y - 1) > 0.02) + 1]

fig = Figure()
ax = Axis(fig[1, 1]; title = "Step response, ζ = $ζ", xlabel = "t (s)", ylabel = "y")
hlines!(ax, [0.98, 1.02]; color = :gray, linestyle = :dash)
lines!(ax, t, y)
fig
```

1. Run it with {kbd}`F5`.
2. In the **Workspace**, open the **Figures** tab and drag the figure out of the panel. As soon as the pointer leaves the panel, a Board takes the place of the script.
3. Let go over a cell of the Board. You are back at your script, and a notification says *Figure 1 added to Board 1*.
4. Open the **Variables** tab, and drag the rows `overshoot` and `settled` to the Board in the same way.

Press {kbd}`Alt B`, or **Board** at the top right, to see the Board. The same key brings you back to the script.

> [!note] Picture: julix-build-a-board-cards
> **Shows:** a Board with a figure, two numbers and the values of a vector.
> **State:** the script of this page as `spring.jl` in the folder `tank`, run; the figure, `overshoot`, `settled` and `y` dragged to the Board, the figure large at the left and the other cards beside it.
> **Labels:** 1 the Board button, 2 the card of a figure, 3 the card of a number, 4 the card of a vector, 5 Arrange, 6 the ⋯ menu of the Board.
> **Crop:** the Board with the right end of the bar above it.
> **Alt:** A Board with a plot of a swing that dies away, the numbers 52.7 and 9.81, and a table of values.
> **Caption:** The results of one script on a Board. With little damping, the mass swings over by 52.7 percent and needs 9.81 seconds to settle.

## Watch it follow the script

Change `ζ = 0.2` to `ζ = 0.5` and run again. On the Board, `overshoot` now says 16.3 and `settled` 4.04, and the figure has the new curve.

A figure's card always shows the latest run of its script, and a variable's card the present value. To keep a run and see the next one beside it, [[guides/see-results/arrange-a-board|pin the card]].

## What a card shows

| You drop | The card shows |
| --- | --- |
| A number or a text | Its value, as Julia prints it |
| A vector or a matrix | A table of its values |
| A [[concepts/time-series\|time series]] | A small graph over its times |
| A figure | The figure. You zoom in it and read values as in the **Figure** panel. |

The variable has to be in the **Workspace**: to put a part of a matrix on a Board, give it a name of its own first, such as `first_row = A[1, :]`.

## Have more than one Board

**New board** in the **⋯** menu at the top of the Board starts another one. With two or more, each has a tab. While you drag something, hold it over a tab to go to that Board, or let go over **New board**.

The same menu renames a Board and removes it. Boards are files in your folder, so whoever gets the folder gets them too.

## Take a card off

Press the **×** of the card, or {kbd}`Delete` while it is selected. The variable or the figure itself stays where it is. {kbd}`Ctrl Z` on the Board brings the card back.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| A card is grey | It has nothing to show now, for example after a restart, and says why. Run the script, and the card fills again. |
| *y is on Board 1 already* | A variable has one card on a Board that follows it. To have it twice, pin the first card, and then drag the variable again. |
| You dragged the wrong thing | Press {kbd}`Esc` before you let go, or let go over the strip at the top of the Board. Nothing is added. |
| The card shows a newer figure than the one you dragged | It follows the script, so it shows the figure of the latest run. |

## See also

- **Topics:** [[guides/see-results/arrange-a-board|Arrange a Board and compare runs]], [[guides/see-results/look-at-a-figure|Look at a figure]]
- **Concepts:** [[concepts/boards|Boards]]
- **Reference:** [[reference/formats#board-files|File formats: Board files]]
