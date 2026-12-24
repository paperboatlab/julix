# Fit a step response and compare two tries

> [!note] Picture: julix-compare-on-a-board-result
> **Shows:** the Board this tutorial ends with: two tries of a fit, each with its figure and two numbers.
> **State:** the script `fit.jl` of this page in the folder `oven`. After the first run its figure, `τ` and `rms` on the Board and pinned; then the changed last line of the second cell, run again, and the same three on the Board once more. Arranged as the last section says: both figures XL, the first try at the left and the second at the right, `τ` and `rms` of each below its figure.
> **Labels:** 1 the pinned cards of the first try, 2 the cards of the second try.
> **Crop:** 16:10, the Board.
> **Place:** here, at the top. Also in tutorials/index.md, table *Tutorials*, row 1, column 1, and in index.md, table *Featured examples*, column 1.
> **Alt:** A Board with two plots side by side. In the left one a curve misses the measured points at the start, in the right one it goes through them. Below each stand two numbers.
> **Caption:** Two tries of a fit on one Board. The first one is pinned (1), the second one shows the last run (2).

You fit a model to the temperature of an oven, see where the model is wrong, and try a better one. A [[concepts/boards|Board]] keeps both tries side by side, so that you see what the change brought. This takes about fifteen minutes.

## Type the measurement

Open an empty folder, for example `oven`. Press {kbd}`Ctrl N`, type the name `fit.jl` and press **Create**. Replace the text in the script with this [[concepts/cells-and-runs|cell]]:

```julia
## The measurement
# How much warmer than the room the oven is, in °C, every 30 s after it is switched on
t = 0:30:450
T = [0, 13, 40, 66, 93, 115, 133, 146, 157, 165, 171, 176, 180, 183, 185, 186]
```

Press {kbd}`Ctrl Enter` to run the cell. `t` and `T` appear in the **Workspace**.

## Fit a first-order model

When a first-order system is switched on, its output follows

$$T(t) = K \left(1 - e^{-t/\tau}\right)$$

The gain $K$ is the temperature at which it ends. The time constant $\tau$ says how fast it gets there: after that time it has done 63 % of the way. Add a second cell, which finds the two numbers that fit the measurement best:

```julia
## Fit a model
# What the model does for a gain of 1; it can also wait for a while first
unit(t, τ, delay) = 1 - exp(-max(t - delay, 0) / τ)

function fit(t, T; delays = 0)
    best = (rms = Inf, K = 0.0, τ = 0, delay = 0)
    for delay in delays, τ in 1:400
        shape = unit.(t, τ, delay)
        K = (shape' * T) / (shape' * shape)
        rms = sqrt(sum(abs2, T - K * shape) / length(t))
        if rms < best.rms
            best = (; rms, K, τ, delay)
        end
    end
    best
end

(; rms, K, τ, delay) = fit(t, T)
```

```text
(rms = 7.503470139168192, K = 219.6378593985268, τ = 210, delay = 0)
```

`fit` tries all time constants from 1 to 400 seconds. For each one it computes the gain with the smallest squared error, which takes one division, because the model grows in proportion to its gain. The try with the smallest `rms` wins. That is the typical distance between the model and the measurement: here 7.5 °C, which is a lot.

## See where it is wrong

The third cell draws both:

```julia
## Draw both
using JulixPlot

s = 0:450
fig = Figure()
ax = Axis(fig[1, 1]; title = "Dead time $delay s, error $(round(rms; digits = 1)) °C",
    xlabel = "t (s)", ylabel = "above the room (°C)")
scatter!(ax, t, T; label = "measured")
lines!(ax, s, K .* unit.(s, τ, delay); label = "model")
axislegend(ax; position = :rb)
fig
```

![Measured temperatures as points and the model as a curve that starts too early and ends too high](../shots/julix-compare-on-a-board-first-light.webp)

The model starts to rise at once, but the oven doesn't: the heat needs some time to reach the thermometer. The fit makes up for it with a time constant that is too long, and so the curve still climbs where the oven has nearly come to rest.

## Keep the first try

1. In the **Workspace**, open the **Figures** tab and drag the figure out of the panel, over the Board that appears. Let go over a cell.
2. Open the **Variables** tab and drag `τ` and `rms` to the Board as well.
3. Press {kbd}`Alt B` to see the Board. Point at each card and press the pin in its corner.

A pinned card keeps what it shows, whatever you run next.

## Give the model a dead time

A *dead time* is the time a system waits before it answers. The function can fit it already. Press {kbd}`Alt B` to go back to the script, and change the last line of the second cell to this one, which also tries every dead time from 0 to 100 seconds:

```julia
(; rms, K, τ, delay) = fit(t, T; delays = 0:100)
```

```text
(rms = 2.80616771252977, K = 200.62178193132758, τ = 148, delay = 24)
```

Press {kbd}`F5` to run the whole script. The oven waits 24 seconds, and the error is 2.8 °C.

## Compare the two tries

Drag the new figure, `τ` and `rms` to the Board, beside the pinned ones, and press {kbd}`Alt B`. For the arrangement of the picture above, press **Arrange**, choose **XL** for both figures, and drag the numbers below their figure. **Done** ends arranging.

| | First try | With a dead time |
| --- | --- | --- |
| Error `rms` | 7.5 °C | 2.8 °C |
| Time constant `τ` | 210 s | 148 s |
| Gain `K` | 220 °C | 201 °C |
| Dead time `delay` | 0 s | 24 s |

The time constant is almost a third shorter. That matters when you design a controller for the oven, which has to know both how long the oven waits and how fast it warms up.

The cards of the second try follow the script. Change the model again, run, and compare the next try with the pinned one.

## See also

- **Topics:** [[guides/see-results/build-a-board|Build a Board of results]], [[guides/see-results/arrange-a-board|Arrange a Board and compare runs]], [[guides/see-results/draw-a-figure|Draw a figure]]
- **Concepts:** [[concepts/boards|Boards]], [[concepts/cells-and-runs|Cells and runs]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]]
