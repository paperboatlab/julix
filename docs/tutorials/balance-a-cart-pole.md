# Balance a cart-pole from a script

![A map of 180 pairs of gains, and the position of the cart with the first and with the best pair](../shots/julix-balance-a-cart-pole-result-light.webp)

*Left: how long the cart needs to come to rest, for 180 pairs of gains. Right: the cart with the gains it came with, and with the best pair.*

Two controllers keep a pole upright on a cart. The pole stands, but the cart rolls to and fro for a long time. A script tries 180 pairs of gains, draws a map of them, and writes the best pair into the flow that Simplicial runs. This takes about twenty minutes.

## Before you start

You need the folder `cart-pole` with the file `cart-pole.pst` from [[tutorials/simulate-and-save|Simulate a station and keep the results]], and [Simplicial](pb:simplicial/index), where that station comes from.

## Save the station's flow

A **flow** is a block diagram that says what drives a station. This station brings one.

1. In Simplicial, open the folder `cart-pole` with {menu}`File > Open folder…`, then `cart-pole.pst` with {menu}`File > Open file…`.
2. Click **Flow**. You see the cart-pole and two controllers.
3. Choose {menu}`File > Save as…` and save the flow as `balance.psf`, beside the station.

![[balance.psf]]

One controller turns the angle of the pole into a force, the other one the position of the cart. The sum of both pushes the cart. Two variables say how strongly: `kp_theta` for the angle and `kp_x` for the position.

## Run it as it comes

In Julix, make the script `balance.jl` in the same folder. `simulate` with a station and a flow runs the whole diagram, without a window:

```julia
## The flow as it comes
using JulixBase, JulixPlot
st = Station("cart-pole.pst")
before = simulate(st, "balance.psf")
```

```text
FlowRun(balance.psf: 564 samples in 4 series)
```

Every block that shows a signal in the flow gives a [[concepts/time-series|time series]] with its name. `before["graph-x"]` is the position of the cart in metres, over ten seconds.

## Say what good means

To look for the best gains, the script needs a number for each try. Take the time after which the cart stays within a centimetre of the middle:

```julia
## How long until the cart rests
function rests_after(run)
    x = run["graph-x"]
    i = findlast(>(0.01), abs.(x.value))
    i == length(x) ? NaN : x.t[i + 1]
end
rests_after(before)
```

```text
NaN
```

`NaN`, not a number, says that the cart didn't come to rest within the ten seconds.

## Try 180 pairs

[[reference/functions/set-variable|set_variable!]] writes a value into a flow file. With `station = true` it is one of the variables that the station brings. The script works on a copy, so that `balance.psf` stays as it is until you know what you want in it:

```julia
## Try 180 pairs
cp("balance.psf", "try.psf"; force = true)
function try_gains(kp_theta, kp_x)
    set_variable!("try.psf", "kp_theta", kp_theta; station = true)
    set_variable!("try.psf", "kp_x", kp_x; station = true)
    simulate(st, "try.psf")
end

kp_theta, kp_x = 20:10:100, 1:20
times = [rests_after(try_gains(a, b)) for a in kp_theta, b in kp_x]
count(isfinite, times)
```

```text
68
```

This runs the flow 180 times and takes about ten seconds. In 68 of the runs the cart comes to rest. `times` has a row for each `kp_theta` and a column for each `kp_x`: click it in the **Workspace** to see all values.

## Take the best pair

```julia
## The best pair
i, j = Tuple(argmin(replace(times, NaN => Inf)))
kp_theta[i], kp_x[j], times[i, j]
```

```text
(60, 20, 2.42317065)
```

With 60 and 20, the cart rests after 2.4 seconds. Write them into the flow, and run it once more:

```julia
## Write it into the flow
set_variable!("balance.psf", "kp_theta", kp_theta[i]; station = true)
set_variable!("balance.psf", "kp_x", kp_x[j]; station = true)
after = simulate(st, "balance.psf")
```

## Draw the map

```julia
## The map, and before and after
fig = Figure(size = (640, 400))
left = Axis(fig[1, 1]; title = "rests after (s)",
    xlabel = "kp_theta (N/rad)", ylabel = "kp_x (N/m)")
colours = heatmap!(left, kp_theta, kp_x, times)
Colorbar(fig[1, 2], colours)
right = Axis(fig[1, 3]; title = "cart (cm)", xlabel = "t (s)")
for (name, run) in ("before" => before, "after" => after)
    lines!(right, run["graph-x"].t, 100 .* run["graph-x"].value; label = name)
end
axislegend(right; position = :rt)
fig
```

This draws the figure at the top of the page. The map says more than the best pair does:

- At the upper left, the push for the position is stronger than the one for the angle can bear, and the pole falls.
- At the lower right, the pole stands, but the cart swings too slowly to rest within the ten seconds. The single yellow squares are carts that cross the middle just as the run ends.
- The best pair lies at the upper edge, because the station allows no `kp_x` above 20. A finer search near it finds 58 and 20, which is only a little faster: 2.26 seconds.

## See it in Simplicial

Open `balance.psf` in Simplicial and press {kbd}`Ctrl R`. **Variables** shows 60 and 20, the graphs show the cart come to rest, and the numbers are the same as in Julix to the last digit, because both run the same compiled station.

## See also

- **Topics:** [[guides/run/run-a-flow|Run a flow on a station]], [Use variables](pb:simplicial/guides/write/use-variables), [[with-other-apps|Work with other apps]]
- **Functions:** [[reference/functions/simulate-flow|simulate (flow)]], [[reference/functions/set-variable|set_variable!]], [[reference/functions/linearize|linearize]]
- **Concepts:** [[concepts/stations-in-julia|Stations in Julia]]
