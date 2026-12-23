# ODEProblem

A station's system as a SciML problem.

## Syntax

```julia
using JulixBase, SciMLBase

prob = ODEProblem(st; u, p, tspan, x0)
```

## Description

Builds the problem `dx/dt = f(t, x, u(t))` over `tspan`, with `f` computed by the station's module. SciML's integrator takes the steps, so results are **not guaranteed** to match Simplicial's. Use [simulate](simulate.md) for that. You need a SciML solver package installed to solve it.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `st` | `StationSystem` | | The system. |
| `u` | as in [simulate](simulate.md) | zeros | The inputs. |
| `p` | named tuple or `Dict` | the system's own | Parameters. |
| `tspan` | `(t0, t1)` | | The time span. |
| `x0` | vector | `st.x0` | The initial state. |

## Outputs

A SciML `ODEProblem`.

## Example

`model.pst` stands for your own station package, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase, OrdinaryDiffEq

st = Station("model.pst")
prob = ODEProblem(st; u = 1.0, tspan = (0, 3))
sol = solve(prob, Tsit5())
```

## See also

- [simulate](simulate.md)
