# rhs, output

The state derivatives and the outputs of a station's system.

## Syntax

```julia
dx = rhs(st, t, x)
dx = rhs(st, t, x, u)
y = output(st, t, x)
y = output(st, t, x, u)
```

## Description

`rhs` is `f(t, x, u)` and `output` is `g(t, x, u)`, both computed by the station's module.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `st` | `StationSystem` | | From [Station](station.md). |
| `t` | number | | The time in seconds. |
| `x` | vector, one per state | | The state, in the order of `st.states`. |
| `u` | vector, one per input | empty | The inputs, in the order of `st.inputs`. |

A vector of the wrong length throws a `DimensionMismatch`.

## Outputs

A `Vector{Float64}`: one value per state for `rhs`, one per output for `output`.

## Example

`model.pst` stands for your own station package, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase
st = Station("model.pst")
u = zeros(length(st.inputs))
dx = rhs(st, 0.0, st.x0, u)
y = output(st, 0.0, st.x0, u)
```

## See also

- [linearize](linearize.md)
