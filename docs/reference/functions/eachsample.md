# eachsample

Loop over the samples of a series.

## Syntax

```julia
for (t, y) in eachsample(s)
end
```

## Description

Gives each sample with its time, in order.

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `s` | `Series` | The series. |

## Outputs

An iterator of `(t, sample)` pairs.

## Example

```julia
using JulixBase
s = Series([0.0, 1.0], [10, 20])
for (t, y) in eachsample(s)
    println(t, " ", y)
end
```

## See also

- [Series](series.md)
