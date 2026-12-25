# SystemRun

The result of a run of a station: its times, its outputs, and what was run.

## Description

[[reference/functions/simulate|simulate(st; …)]] gives a `SystemRun`. You can take single outputs out of it, use it as a table, draw it, and save it.

| Write | You get |
| --- | --- |
| `r["theta"]` | One output as a [[reference/functions/series\|Series]], with its name and unit |
| `keys(r)` | The names of the columns: `"t"` and the outputs |
| `r.t` | The times in seconds |
| `r.y` | All outputs as a matrix: a row for each time, a column for each output |
| `DataFrame(r)` | A table with the times and all outputs, for the package DataFrames and every other that takes tables |
| `lines(r)` | [[reference/functions/lines\|A figure]] with an axis for each output |
| `save_results("run.pbr", r)` | [[reference/functions/save-results\|A results file]] with the outputs, the parameters and the station it came from |

## Examples

### Take values out of a run

A pole on a cart falls over. [[tutorials/simulate-and-save#get-the-station|Get the station]] says where `cart-pole.pst` comes from.

```julia
using JulixBase
st = Station("cart-pole.pst")
r = simulate(st; duration = 3)
θ = r["theta"]
```

```text
Series(theta: 58 samples, rad, linear, 0–3 s)
```

How fast did the pole turn at most, and when? `findmax` gives the largest value and its place:

```julia
ω = r["omega"]
top, i = findmax(abs.(ω.value))
top, ω.t[i]
```

```text
(7.925480133369473, 1.0799424422033108)
```

> [!example]- Go on with a data frame
> ```julia
> using DataFrames
> first(DataFrame(r), 3)
> ```
>
> ```text
> 3×5 DataFrame
>  Row │ t          x            v             theta     omega
>      │ Float64    Float64      Float64       Float64   Float64
> ─────┼───────────────────────────────────────────────────────────
>    1 │ 0.0         0.0          0.0          0.12      0.0
>    2 │ 0.01       -4.26166e-6  -0.000852439  0.120094  0.0188897
>    3 │ 0.0454941  -8.84202e-5  -0.00389709   0.12196   0.0863776
> ```

## Fields

| Field | Description |
| --- | --- |
| `t` | The times in seconds, one for each step of the solver |
| `y` | The outputs, a row for each time |
| `system` | The [[reference/functions/station\|station]] that ran, with its parameters |
| `guaranteed` | `false` when a Julia function gave the inputs, else `true` |
| `messages` | What the station said during the run |
| `settings` | The run settings that you gave |
| `started`, `finished` | When the run was made, in UTC |

## Tips

- In the **Workspace**, a click on the run shows its outputs as a graph.
- To compare two runs sample by sample, put their series on the same times first: [[reference/functions/synchronize|synchronize]].

## See also

- **Functions:** [[reference/functions/simulate|simulate (station)]], [[reference/functions/flow-run|FlowRun, recorded]], [[reference/functions/save-results|save_results]]
- **Topics:** [[guides/run/simulate-a-station#take-the-results-out|Take the results out]]
