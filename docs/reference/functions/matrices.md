# matrices

The A, B, C and D of a linear station.

## Syntax

```julia
A, B, C, D = matrices(st)
```

## Description

Gives the exact state-space matrices of a station whose `kind` is `:linear`. For any other station it throws an `ArgumentError`: use [linearize](linearize.md).

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `st` | `StationSystem` | A linear station's system. |

## Outputs

Four matrices `(A, B, C, D)`.

## Example

`model.pst` stands for your own station package, made in Simplicial: none comes with Julix or JulixBase.

```julia
using JulixBase
st = Station("model.pst")
if st.kind === :linear
    A, B, C, D = matrices(st)
end
```

## See also

- [linearize](linearize.md)
