# vcat

Append one series after another.

## Syntax

```julia
s = vcat(a, b, ...)
```

## Description

Joins the samples in order and keeps the events of all. Each series must start no earlier than the one before ends. All need the same name, unit, element shape, and the same `start` date where they have one.

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `a, b, …` | `Series` | The series, earliest first. |

## Outputs

A `Series`. It keeps `dt` when the joined times are still even.

## Example

```julia
using JulixBase
a = Series([1.0, 2.0]; dt = 1.0, name = "x")
b = Series([3.0, 4.0]; dt = 1.0, t0 = 2.0, name = "x")
vcat(a, b).t   # [0.0, 1.0, 2.0, 3.0]
```

## See also

- [Series](series.md)
