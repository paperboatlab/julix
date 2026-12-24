# FlowRun, recorded

The result of a run of a flow: the signals that its monitors showed and that it recorded.

## Syntax

```julia
s = r[name]
s = r.name
all = recorded(r)
```

## Description

[[reference/functions/simulate-flow|simulate(st, "flow.psf")]] gives a `FlowRun`.

`s = r[name]` takes one signal out of it as a [[reference/functions/series|Series]]. A **Graph**, a **Scope** or another monitor is found by the name of its block, such as `"graph-x"`. A block with several inputs adds the name of the input: `"scope-1.a"`.

`s = r.name` is a signal that a **To series** block recorded, by the name that you gave it there.

`all = recorded(r)` gives all recorded signals by their names.

## Examples

### Take the signals out of a run

`balance.psf` is a flow with two graphs and a scope. [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]] says how to get it and its station.

```julia
using JulixBase
st = Station("cart-pole.pst")
r = simulate(st, "balance.psf")
for name in keys(r)
    println(rpad(name, 12), length(r[name]), " samples")
end
```

```text
graph-theta 141 samples
graph-x     141 samples
scope-1.a   141 samples
scope-1.b   141 samples
```

### Use what a flow recorded

A graph shows a signal, and a **To series** block keeps one with its unit. `push.psf`, the flow of the page [[guides/run/run-a-flow#feed-it-a-signal-from-your-script|Run a flow on a station]], records the angle and the position:

```julia
push = Series([0, 5, 5.2], [0.0, 10.0, 0.0]; interpolation = :hold)
r = simulate(st, "push.psf"; data = Dict("push" => push))
for (name, s) in recorded(r)
    println(name, " in ", s.unit, ": from ", round(minimum(s.value); digits = 3), " to ", round(maximum(s.value); digits = 3))
end
```

```text
theta in rad: from -0.147 to 0.12
x in m: from -0.685 to 0.487
```

`r.theta` is the first of them:

```julia
r.theta
```

```text
Series(theta: 171 samples, rad, linear, 0–10 s)
```

## Fields

| Field | Description |
| --- | --- |
| `flow` | The path of the flow file |
| `flow_text` | The text of the flow as it ran |
| `station`, `system` | The [[reference/functions/station\|station]] |
| `objects` | The station's objects in the flow, with their parameters |
| `variables` | The variables of the flow |
| `inputs` | What the **From series** blocks played |
| `records` | Every sample of every monitor, in the order in which they came |
| `guaranteed` | Whether the run is the same as in Simplicial. For a flow it is `true`. |
| `messages` | What the station and the blocks said during the run |
| `settings` | The run settings |
| `started`, `finished` | When the run was made, in UTC |

## Tips

- A recorded signal whose name is also a field, such as `inputs`, is found with `r["inputs"]` only.
- `lines(r)` draws all signals that are numbers. `save_results("run.pbr", r)` keeps them in a file, with the flow and the station they came from.
- In the **Workspace**, the recorded signals stand under the run.

## See also

- **Functions:** [[reference/functions/simulate-flow|simulate (flow)]], [[reference/functions/lines|lines, lines!]], [[reference/functions/save-results|save_results]]
- **Topics:** [[guides/run/run-a-flow#record-a-signal|Record a signal]], [Record and play back signals](pb:simplicial/guides/see-results/record-and-play-signals)
