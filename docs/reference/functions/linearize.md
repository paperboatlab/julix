# linearize

The state-space model of a station at an operating point.

## Syntax

```julia
A, B, C, D = linearize(st)
A, B, C, D = linearize(st; x, u, p, t)
```

## Description

Returns matrices such that `dx/dt ≈ AΔx + BΔu` and `y ≈ CΔx + DΔu` about the point. A linear station gives its exact matrices. Any other gives central differences through the module, taken in a fixed order, so the matrices are the same bits on every platform.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `st` | `StationSystem` | | The system. |
| `x` | vector, one per state | `st.x0` | The state. |
| `u` | number or vector, one per input | zeros | The inputs. |
| `p` | named tuple or `Dict` | the system's own | Parameters that replace the system's. |
| `t` | number | `0.0` | The time. |

## Outputs

Four matrices `(A, B, C, D)`.

## Example

`model.pst` stands for your own station package, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase
st = Station("model.pst")
A, B, C, D = linearize(st)
```

## See also

- [matrices](matrices.md)
- [set_variable!](set-variable.md)
