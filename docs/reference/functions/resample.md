# resample

A series on new times.

## Syntax

```julia
r = resample(s, ts)
r = resample(s; dt)
r = resample(s, ts; interpolation = s.interpolation, before = :hold, after = :hold)
```

## Description

Reads `s` at each of the times `ts`, or at even steps `dt` from its first time to at most its last.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `s` | `Series` | | The series. |
| `ts` | times that never decrease | | The new times. |
| `dt` | positive number | | The step of an even grid. |
| `interpolation` | `:linear`, `:hold`, `:none` | the series' own | How to read between samples. The result has this interpolation. |
| `before`, `after` | as in [s(t)](evaluate.md) | `:hold` | The values outside the series. |

## Outputs

A `Series`.

## Example

```julia
using JulixBase
s = Series([0.0, 1.0, 3.0], [0.0, 1.0, 3.0]; name = "x")
resample(s; dt = 0.5)
```

## See also

- [synchronize](synchronize.md)
- [s(t)](evaluate.md)
