# s(t)

The value of a series at a time.

## Syntax

```julia
y = s(t)
y = s(t; before = :hold, after = :hold)
y = s.(ts)
```

## Description

Reads `s` at time `t` by its interpolation. With `:linear`, a time between two samples gives the straight line between them. With `:hold`, it gives the earlier sample. With `:none`, a time that is not a sample gives `missing`. At a step, a time just before it gives the value before, and the time itself gives the value after.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `t` | number | | The time in seconds. |
| `before` | `:hold`, `:zero`, `:extrapolate`, `:repeat` | `:hold` | The value before the first sample. |
| `after` | the same | `:hold` | The value after the last sample. |

## Outputs

One sample: a number, a vector, a matrix, text, or `missing`. Linear interpolation of text throws an `ArgumentError`.

## Example

```julia
using JulixBase
s = Series([0.0, 1.0, 2.0], [0.0, 2.0, 4.0])
s(0.5)                  # 1.0
s(3.0; after = :zero)   # 0.0
s.(0:0.5:2)
```

## See also

- [Series](series.md)
- [resample](resample.md)
