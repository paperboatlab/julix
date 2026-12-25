# simulate (flow)

Run a flow, a block diagram from Simplicial, on its station.

## Syntax

```julia
r = simulate(st, psf)
r = simulate(st, psf; duration, solver, dt, rtol, atol, max_step)
r = simulate(st, psf; p)
r = simulate(st, psf; data)
r = simulate(JulixBase.load_station(path), psf)
```

## Description

`r = simulate(st, psf)` runs the flow in the file `psf` with the [[reference/functions/station|station]] `st` in it. The run is the one that [Simplicial](pb:simplicial/index) does, block for block, and you get every signal that a monitor of the flow shows or records.

`simulate(st, psf; duration, …)` changes the run settings of the flow for this run.

`simulate(st, psf; p)` gives other values to the parameters of the station.

`simulate(st, psf; data)` feeds signals from your script into the **From series** blocks of the flow.

`simulate(JulixBase.load_station(path), psf)` is for a station that holds several models, or none of its own. The flow then says which ones it uses.

## Examples

The examples use the station `cart-pole.pst` and its flow `balance.psf`, in which two controllers keep a pole upright. [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]] says how to get both.

### Run a flow and draw a signal

```julia
using JulixBase, JulixPlot
st = Station("cart-pole.pst")
r = simulate(st, "balance.psf")
```

```text
FlowRun(balance.psf: 564 samples in 4 series)
```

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

`lines(r; names = ["graph-x"])` draws one of them. `r["graph-x"]` is its [[concepts/time-series|time series]], here with the position of the cart at the end, in metres:

```julia
r["graph-x"].value[end]
```

```text
0.06703393912652758
```

### Try the controllers on another pole

The controllers were made for a pole of one metre. A longer pole falls more slowly, but the cart has to roll further to catch it, and its track ends 1.5 metres from the middle:

```julia
for len in (1, 2, 4, 8)
    run = simulate(st, "balance.psf"; p = (pole_length = len,), duration = 30)
    way = round(maximum(abs, run["graph-x"].value); digits = 2)
    upright = abs(run["graph-theta"].value[end]) < 0.1
    println(len, " m: the cart rolls ", way, " m, the pole ", upright ? "stands" : "falls")
end
```

```text
1 m: the cart rolls 0.34 m, the pole stands
2 m: the cart rolls 0.42 m, the pole stands
4 m: the cart rolls 0.86 m, the pole stands
8 m: the cart rolls 1.52 m, the pole falls
```

### Feed a signal into the flow

The flow `push.psf` has a **From series** block with the name `push`, which adds a force to that of the controllers. Give it a series, and it plays that instead of a file:

```julia
push = Series([0, 5, 5.2], [0.0, 10.0, 0.0]; name = "push", unit = "N", interpolation = :hold)
r = simulate(st, "push.psf"; data = Dict("push" => push))
lines(r)
```

![The angle of the pole and the position of the cart over ten seconds, with a jump at five seconds that dies out](../../../shots/julix-run-a-flow-push-light.webp)

[[guides/run/run-a-flow#feed-it-a-signal-from-your-script|Run a flow on a station]] shows the flow and has it as a file.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `st` | [[reference/functions/station\|StationSystem]] | The station that the flow was made for. |
| `psf` | text | The flow file. The text of a flow works too. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `duration`, `solver`, `dt`, `rtol`, `atol`, `max_step` | as in [[reference/functions/simulate\|simulate (station)]] | the flow's | The run settings. |
| `p` | named tuple or `Dict` | those of `st` | Parameters of the station, by name. They count more than the flow's own. |
| `data` | `Dict("name" => series)` | | A [[reference/functions/series\|Series]] for each **From series** block that should not read its file, by the name of the block. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `r` | [[reference/functions/flow-run\|FlowRun]] | The signals of the monitors and what was recorded. |

## Tips

- A **From series** block without `data` reads its results file, from the folder of the flow. A **To series** block that names a file writes it when the run ends.
- A flow whose length is 0 in Simplicial goes on until somebody stops it, and a script would wait for it without an end. Give such a flow a `duration`.
- To change a gain between two runs, write it into the flow with [[reference/functions/set-variable|set_variable!]].
- *the flow has no From series block …* means that no block has this name. Simplicial calls the first one `from_series-1`.

## See also

- **Topics:** [[guides/run/run-a-flow|Run a flow on a station]], [Run settings](pb:simplicial/guides/run/change-run-settings) in Simplicial
- **Functions:** [[reference/functions/flow-run|FlowRun, recorded]], [[reference/functions/set-variable|set_variable!]], [[reference/functions/simulate|simulate (station)]]
- **Tutorials:** [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]]
