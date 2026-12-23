# simulate with a flow file

Run a flow (`.psf`) on a station.

## Syntax

```julia
r = simulate(st, psf; p, data, duration, dt, solver, rtol, atol, max_step)
r = simulate(JulixBase.load_station(path), psf; ...)
```

## Description

Runs the flow's own blocks with the station inside its module, so the result has the same bits as Simplicial's. The flow's station object of `st`'s type takes `st`'s parameters, and `p` over them. The keywords replace the flow's run settings.

A From series block reads its file, relative to the flow's folder, or takes a series you give in `data`. A To series block records into the result; if it names a file, that file is written when the run ends.

For a station with no objects, or with several types, use the second form.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `st` | `StationSystem` | | From [Station](station.md). |
| `psf` | path or text of a flow | | The flow. |
| `p` | named tuple or `Dict` | | Parameters of the station's objects. |
| `data` | `Dict("from-1" => series)` | | A [Series](series.md) for a From series block, by the block's id. |
| `duration`, `dt`, `solver`, `rtol`, `atol`, `max_step` | as in [simulate](simulate.md) | the flow's | Run settings. |

## Outputs

A [FlowRun](flow-run.md).

## Example

`model.pst` and `control.psf` stand for your own station package and flow, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase
st = Station("model.pst")
r = simulate(st, "control.psf"; solver = :rk4, duration = 3)
keys(r)
r["scope-x.a"]      # a monitor input of your flow, by its name
```

## See also

- [Run a flow on a station](../../guides/run/run-a-flow.md)
- [FlowRun](flow-run.md)
