# eachsample

Go through the samples of a series one by one, each with its time.

## Syntax

```julia
for (t, y) in eachsample(s)
    …
end
```

## Description

`eachsample(s)` gives the pairs of time and value of the [[concepts/time-series|series]] `s`, in the order of the times. Use it in a `for` loop, or wherever Julia takes a list.

## Examples

### Find when a level is reached

A tank fills. Which is the first sample above four centimetres?

```julia
using JulixBase
level = Series([0, 10, 20, 40, 60], [0.0, 2.52, 3.78, 4.67, 4.90]; name = "level", unit = "cm")
for (t, y) in eachsample(level)
    if y > 4
        println(y, " cm at ", t, " s")
        break
    end
end
```

```text
4.67 cm at 40.0 s
```

> [!example]- Collect what you need from the samples
> A series with several channels gives a vector for each time. Here are the lengths of three speeds, one after the other:
>
> ```julia
> v = Series([3.0 4.0; 0.0 2.0; 6.0 8.0]; dt = 0.1, unit = "m/s", labels = ["x", "y"])
> [hypot(y...) for (t, y) in eachsample(v)]
> ```
>
> ```text
> 3-element Vector{Float64}:
>   5.0
>   2.0
>  10.0
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `s` | [[reference/functions/series\|Series]] | The series. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `t` | number | The time of a sample in seconds. |
| `y` | the kind of the samples | Its value: a number, a text, or a vector or matrix when the series has several channels. |

## Tips

- For one calculation on all values, [[reference/functions/arithmetic|write it on the whole series]], as in `abs.(s)`.

## See also

- **Functions:** [[reference/functions/series|Series]], [[reference/functions/findtime|findtime]], [[reference/functions/evaluate|s(t)]]
