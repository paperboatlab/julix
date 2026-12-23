# Arithmetic on series

Add, subtract, scale and apply functions to series.

## Syntax

```julia
a + b    a - b    -a    a * k    k * a    a / k
f.(a)    a .* b   a ./ b  a .^ 2
```

## Description

The series in one expression need the same times; otherwise an `ArgumentError` tells you to call [synchronize](synchronize.md). The result is a series on those times, with the events of all.

Units are worked out from the text of the unit:

| Operation | Unit of the result |
| --- | --- |
| `+`, `-`, `min`, `max` of two series | the same unit; different units throw an `ArgumentError` |
| `*` or `/` with a number | the series' unit |
| `.*`, `./` of two series | the units multiplied or divided, common factors cancelled |
| `.^` with an integer | the unit to that power, up to 10 |
| `abs`, `round`, `floor`, `ceil`, `trunc`, `real`, `imag`, `conj` | the series' unit |
| other functions, such as `sin.(a)` | no unit |

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `a`, `b` | `Series` | Series on the same times. |
| `k` | number | A scale factor. |

## Outputs

A `Series`.

## Example

```julia
using JulixBase
t = [0.0, 1.0, 2.0]
v = Series(t, [1.0, 2.0, 3.0]; unit = "V")
i = Series(t, [0.1, 0.2, 0.3]; unit = "A")
p = v .* i        # unit "V·A"
2v
```

## See also

- [synchronize](synchronize.md)
- [Series](series.md)
