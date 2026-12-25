# Run a flow on a station

A **flow** is a block diagram that Simplicial draws and keeps in a `.psf` file: a station with controllers, sources and graphs around it. Run one from a script when you want to try many values, feed it a signal that you computed, or go on with its results in Julia.

[[guides/run/install-julixbase|Install JulixBase]] once before you start. The examples use the station `cart-pole.pst` and its flow `balance.psf`, in which two controllers keep a pole upright on a cart. [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]] says how to get both files.

## Run it

```julia
using JulixBase, JulixPlot
st = Station("cart-pole.pst")
r = simulate(st, "balance.psf")
```

```text
FlowRun(balance.psf: 564 samples in 4 series)
```

The run has a time series for each signal that a **Graph**, a **Scope** or another monitor of the flow shows. The name is the one of the block; a block with several inputs adds the name of the input:

```julia
keys(r)
```

```text
4-element Vector{String}:
 "graph-theta"
 "graph-x"
 "scope-1.a"
 "scope-1.b"
```

Draw them with `lines(r)`, or take one out with `r["graph-theta"]`. The run is the one that Simplicial does, block for block and to the last digit.

## Change the run

The length and the solver come from the flow file. Give others to change them for one run:

```julia
simulate(st, "balance.psf"; duration = 30, solver = :rk4, dt = 0.005)
```

```text
FlowRun(balance.psf: 24004 samples in 4 series)
```

## Change a value of the flow

Blocks can take their values from variables of the flow or of its station. [[reference/functions/set-variable|set_variable!]] writes a new value into the file, and the next run uses it. This tries three gains for the angle of the pole and says how far the cart rolls:

```julia
cp("balance.psf", "try.psf"; force = true)
for gain in (40, 60, 80)
    set_variable!("try.psf", "kp_theta", gain; station = true)
    x = simulate(st, "try.psf")["graph-x"]
    println(gain, " N/rad: ", round(100 * maximum(abs, x.value); digits = 1), " cm")
end
```

```text
40 N/rad: 33.5 cm
60 N/rad: 37.7 cm
80 N/rad: 42.4 cm
```

`station = true` is for a variable that the station brings. Leave it out for a variable of the flow itself. The script works on a copy, because `set_variable!` changes the file.

## Feed it a signal from your script

The block **From series** plays a recorded signal into a flow. With `data` you give it one from your script, under the name that the block has in the flow file. In this flow, the block `push` pushes the cart, on top of the two controllers:

![[push.psf]]

```julia
push = Series([0, 5, 5.2], [0.0, 10.0, 0.0]; name = "push", unit = "N", interpolation = :hold)
r = simulate(st, "push.psf"; data = Dict("push" => push))
lines(r)
```

![The angle of the pole and the position of the cart over ten seconds, with a jump at five seconds that dies out](../../shots/julix-run-a-flow-push-light.webp)

At five seconds, a push of 10 N tips the pole by 8°. The controllers bring it back, and the cart rolls 70 cm to do so.

## Record a signal

A monitor shows a signal. The block **To series** records one under a name that you choose, with its unit. The flow above has two of them, `theta` and `x`. [[reference/functions/flow-run|recorded]] gives you all that a run recorded:

```julia
recorded(r)
```

```text
OrderedCollections.OrderedDict{String, Series} with 2 entries:
  "theta" => Series(theta: 171 samples, rad, linear, 0–10 s)
  "x"     => Series(x: 171 samples, m, linear, 0–10 s)
```

`r.theta` is one of them. In the **Workspace**, they stand under the run, and a click opens one:

> [!note] Picture: julix-run-a-flow-workspace
> **Shows:** the result of a flow run in the Variables tab, with the recorded series listed under it.
> **State:** a script `push.jl` with the cells of the section *Feed it a signal from your script* (with `using JulixBase, JulixPlot` and `st = Station("cart-pole.pst")` before them), in the folder `cart-pole` beside `cart-pole.pst` and `push.psf` (the file is beside this page), run; the row `r` open, and the series `theta` under it open on its graph.
> **Labels:** 1 the run, 2 its series, 3 the graph of one of them.
> **Crop:** the Workspace panel.
> **Alt:** The Variables tab with a flow run and the series it recorded, one of them as a graph.
> **Caption:** A flow run (1) with the series it recorded (2). A click opens one (3).

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *the flow file can't be read* | The file isn't in the session's folder, or it isn't a flow. Check the name, or give the whole path. |
| *pick a results file (.pbr) and a signal* | A **From series** block has nothing to play. Give it a series with `data`, or choose a file in Simplicial. |
| The run goes on and on | The length of the flow is 0 in Simplicial, so nothing ends it. Press **Interrupt**, and give `simulate` a `duration`. |
| *the flow has no From series block …* | The name in `data` isn't the name of the block. Simplicial calls the first one that you add `from_series-1` and the next `from_series-2`. A flow shown in a [Malachite](pb:malachite/index) note has the names below its blocks. |
| *two variables are called …* | You set a variable of the station without `station = true`, so the flow got a second one with this name. Take it out in Simplicial, and set it again with `station = true`. |
| *… lists no objects* or *… has several object types* | `Station` can't tell which model you mean. Run the flow on the whole station: `simulate(JulixBase.load_station("file.pst"), "flow.psf")`. |

## See also

- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [[guides/see-results/inspect-a-time-series|Look at and edit a time series]], [Record and play back signals](pb:simplicial/guides/see-results/record-and-play-signals)
- **Functions:** [[reference/functions/simulate-flow|simulate (flow)]], [[reference/functions/set-variable|set_variable!]], [[reference/functions/flow-run|FlowRun, recorded]]
- **Tutorials:** [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]]
