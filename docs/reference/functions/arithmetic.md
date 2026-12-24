# Arithmetic on series

Calculate with whole series: add them, scale them, and use any function on their values.

## Syntax

```julia
a + b    a - b    -a
k * a    a / k
a .* b   a ./ b   a .^ 2
f.(a)    f.(a, b)
```

## Description

`a + b` and `a - b` add and subtract two [[concepts/time-series|series]] sample by sample. Both need the same times and the same unit.

`k * a` and `a / k` scale a series by a number.

`a .* b`, `a ./ b` and `a .^ 2`, with a dot, multiply, divide and take powers sample by sample.

`f.(a)` calls the function `f` with each value. The function can be one of yours. With a dot, a number can stand anywhere: `a .+ 1`.

The result is a series at the same times. It has the events of all series in the calculation.

## Examples

### Work out the power from voltage and current

```julia
using JulixBase
t = [0.0, 0.1, 0.2, 0.3]
u = Series(t, [0.0, 12.0, 12.0, 12.0]; name = "u", unit = "V")
i = Series(t, [0.0, 0.5, 1.4, 1.9]; name = "i", unit = "A")
p = u .* i
```

```text
Series(4 samples, V·A, linear, 0–0.3 s)
```

The unit is worked out too, and so is that of the resistance that voltage and current make together:

```julia
(u ./ i).unit
```

```text
"V/A"
```

### See how far a controller is off

A setpoint and a measurement give the control error. From it comes the largest error, or the mean of the squares:

```julia
setpoint = Series(0:5, fill(5.0, 6); unit = "cm")
level = Series(0:5, [0.0, 2.6, 4.1, 5.3, 5.1, 5.0]; unit = "cm")
e = setpoint - level
maximum(abs, e.value), sum(abs2, e.value) / length(e)
```

```text
(5.0, 5.278333333333333)
```

The level begins 5 cm below the setpoint and goes a little over it once:

![[arithmetic-level.csv]]

> [!example]- Use a function of your own
> A pump takes between 0 and 10 volts. `clamp` cuts off the rest, and a function of your own says what flows then:
>
> ```julia
> want = Series(0:4, [-2.0, 3.0, 8.0, 12.0, 9.0]; name = "pump", unit = "V")
> pump = clamp.(want, 0, 10)
> flow(volts) = 0.35 * sqrt(volts)
> flow.(pump).value
> ```
>
> ```text
> 5-element Vector{Float64}:
>  0.0
>  0.606217782649107
>  0.9899494936611666
>  1.1067971810589328
>  1.0499999999999998
> ```

> [!example]- When the times don't match
> ```julia
> fast = Series(0:0.5:5, ones(11); unit = "cm")
> fast + level
> ```
>
> ```text
> ArgumentError: Series times do not match (11 vs 6 samples); call synchronize first
> ```
>
> [[reference/functions/synchronize|synchronize]] gives both the same times.

## Units

A unit is a text, such as `"m/s"`. JulixBase compares and combines these texts. It doesn't convert centimetres to metres.

| Calculation | Unit of the result |
| --- | --- |
| `a + b`, `a - b`, `min.(a, b)`, `max.(a, b)`, `clamp.(a, b, c)` | The common unit. Two different ones are an error. |
| `k * a`, `a / k`, `a .+ 1` | The unit of `a` |
| `a .* b`, `a ./ b` | The units multiplied or divided; what is above and below the line cancels |
| `a .^ 2` | The unit to this power, for whole numbers up to 10 |
| `abs.(a)`, `round.(a)`, `floor.(a)`, `ceil.(a)`, `trunc.(a)` | The unit of `a` |
| every other function, such as `sqrt.(a)` or your own | None |

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `a`, `b` | [[reference/functions/series\|Series]] | Series with the same times. |
| `k` | number | A factor. |
| `f` | function | Any function of one value, or of one value from each series. |

## Output arguments

A [[reference/functions/series|Series]]. It keeps the name when all series in the calculation have the same one. When one of them has the interpolation `:hold` and another `:linear`, the result has `:linear`.

## Tips

- `a * b` and `a + 1` without a dot are errors, because they aren't clear for a whole signal. Write `a .* b` and `a .+ 1`.
- To give the result a unit, make a series of it: `Series(q.t, q.value; name = "flow", unit = "cm3/s")`.

## See also

- **Functions:** [[reference/functions/synchronize|synchronize]], [[reference/functions/series|Series]], [[reference/functions/resample|resample]]
- **Concepts:** [[concepts/time-series#series-together|Series together]]
