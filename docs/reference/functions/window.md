# window

The samples of a series between two times.

## Syntax

```julia
w = window(s, t1, t2)
w = window(s, t1, t2; exact = false, before = :hold, after = :hold)
```

## Description

Returns the samples with `t1 ≤ t ≤ t2`, with the events in that span. With `exact = true`, a sample is added at `t1` and at `t2` where there is none, read as `s(t)` reads it.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `s` | `Series` | | The series. |
| `t1`, `t2` | numbers, `t1 ≤ t2` | | The ends, in seconds. |
| `exact` | `true`, `false` | `false` | Add samples at the ends. |
| `before`, `after` | as in [s(t)](evaluate.md) | `:hold` | The values outside the series, for added samples. |

## Outputs

A `Series`.

## Example

```julia
using JulixBase
s = Series([0.0, 1.0, 2.0], [0.0, 2.0, 4.0])
window(s, 0.5, 1.5).t                  # [1.0]
window(s, 0.5, 1.5; exact = true).t    # [0.5, 1.0, 1.5]
```

## See also

- [findtime](findtime.md)
- [resample](resample.md)
