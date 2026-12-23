# SystemRun

What [simulate](simulate.md) returns for a station's system.

## Syntax

```julia
r = simulate(st; u = 1.0, duration = 3)
r.t
r.y
r["name"]
```

## Description

A table (Tables.jl) with a column `t` and one for each output, one row for each major step. In the **Workspace** it shows as a graph.

## Inputs or parameters

`r[name]` takes the name of an output; `keys(r)` lists `t` and the outputs.

## Outputs

| Field | Meaning |
| --- | --- |
| `t` | The times in seconds. |
| `y` | A matrix, a row for each time and a column for each output. |
| `r[name]` | A [Series](series.md) of one output, with its unit. |
| `system` | The `StationSystem` that ran. |
| `guaranteed` | `false` when a Julia function gave the inputs. |
| `messages` | What the run said. |
| `settings` | The run settings you gave. |
| `started`, `finished` | UTC times. |

## Example

`model.pst` stands for your own station package, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase, JulixPlot
st = Station("model.pst")
r = simulate(st; u = 1.0, duration = 3)
lines(r)            # needs using JulixPlot
save_results("run.pbr", r)
```

## See also

- [simulate](simulate.md)
- [save_results](save-results.md)
