# timeinfo, isuniform

Facts about the times of a series.

## Syntax

```julia
info = timeinfo(s)
tf = isuniform(s)
```

## Description

`timeinfo` gives the first and last time, the number of samples, the step and the date. `isuniform` says whether the steps between samples are all the same, within a relative tolerance of `1e-12`.

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `s` | `Series` | The series. |

## Outputs

`timeinfo` returns a named tuple `(start, stop, length, dt, isuniform, start_date)`. `dt` is the step the series was made with, else `nothing`. `isuniform` returns `true` or `false`.

## Example

```julia
using JulixBase
s = Series([1.0, 2.0, 3.0]; dt = 0.1)
timeinfo(s).length   # 3
isuniform(s)         # true
```

## See also

- [Series](series.md)
