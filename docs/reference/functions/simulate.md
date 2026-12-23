# simulate (station)

Run a station's system by itself, with inputs given in Julia.

## Syntax

```julia
r = simulate(st; u, p, duration, dt, solver, rtol, atol, max_step)
```

## Description

Runs the system from its initial state with the solvers and run loop inside the station's module. With numbers and tables for `u`, the result has the same bits as Simplicial's. With a Julia function for `u`, Julia computes the inputs and the result is not guaranteed. A setting you leave out is the station's own.

To run a flow file, with its steps and controllers, see [simulate with a flow file](simulate-flow.md).

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `st` | `StationSystem` | | From [Station](station.md). |
| `u` | number, vector, table or function `u(t)` | 0 | The inputs. |
| `p` | named tuple or `Dict` | the system's own | Parameters. |
| `duration` | number, 0 or more | the station's | Seconds to run. |
| `dt` | positive number | the station's | The step. |
| `solver` | `rk4`, `rk45`, `rk2`, `euler`, `discrete`, `cvode`, `ida` | the station's | As text or symbol. |
| `rtol`, `atol`, `max_step` | numbers | the station's | Solver options. |

A table `u` is `(t = times, u = values)`, where `values` is a vector for one input or a matrix with a row per time and a column per input. It is read linearly, or held with `interpolation = :hold`. The first and last rows are held outside the table.

## Outputs

A [SystemRun](system-run.md).

## Example

`model.pst` stands for your own station package, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase

st = Station("model.pst")
r = simulate(st; u = 1.0, duration = 3, dt = 0.001)
r.t
r[st.outputs[1]]
```

## See also

- [Simulate a station](../../guides/run/simulate-a-station.md)
- [SystemRun](system-run.md)
