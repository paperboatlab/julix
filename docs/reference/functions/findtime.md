# findtime

The index of a time in a series.

## Syntax

```julia
i = findtime(s, t)
i = findtime(s, t; nearest = false, atol = 0.0, side = :right)
```

## Description

Returns the index of the sample at time `t`, or `nothing`. By default the time must match exactly.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `s` | `Series` | | The series. |
| `t` | number | | The time in seconds. |
| `nearest` | `true`, `false` | `false` | Take the closest sample. Of two equally close, the earlier. |
| `atol` | number, 0 or more | `0.0` | Accept a sample at most this far from `t`. |
| `side` | `:left`, `:right` | `:right` | At a step (two samples at one time), which one. |

## Outputs

An `Int`, or `nothing`.

## Example

```julia
using JulixBase
s = Series([0.0, 1.0, 2.0], [0, 1, 4])
findtime(s, 1.0)                   # 2
findtime(s, 1.2; nearest = true)   # 2
findtime(s, 1.2)                   # nothing
```

## See also

- [s(t)](evaluate.md)
- [window](window.md)
