# Results

What [load_results](load-results.md) returns.

## Syntax

```julia
r["signal"]
keys(r)
haskey(r, "signal")
table = JulixBase.results_table(r, id)
```

## Description

`r["signal"]` is a [Series](series.md) with its times, value and unit. A vector or matrix signal has a row for each time. A cell with no sample is `missing`; `NaN` is a value. `Results` is also a table (Tables.jl) of its first table.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `id` | text | the first table | Which table `results_table` returns. |

## Outputs

| Field | Meaning |
| --- | --- |
| `parameters`, `events`, `log` | Rows as named tuples. `t` is a number; other cells are text or `missing`. |
| `title`, `description` | The run's title and note. |
| `origin`, `environment`, `sources`, `components`, `seeds` | What made the run. |
| `run`, `solver`, `views` | The run's settings and saved views. |
| `tables`, `signals`, `manifest` | The manifest's entries. |
| `hashes` | `:ok`, `:wrong` or `:unchecked` for each part. |
| `unknown` | What a newer file has that this library does not know. |
| `stopped` | `true` for a run that stopped while it wrote. |

A parameter's value is text. `JulixBase.decode_cell(p.value, p.type)` reads it as its type.

## Example

```julia
using JulixBase
t = 0:0.01:1
save_results("step.pbr", (t = t, x = 1 .- exp.(-5t)); units = Dict("x" => "m"), title = "Step",
             parameters = [(kind = "gain", name = "k", value = 5.0)])

r = load_results("step.pbr")
r.title                    # "Step"
for p in r.parameters
    println(p.name, " = ", JulixBase.decode_cell(p.value, p.type))   # k = 5.0
end
all(==(:ok), values(r.hashes))   # true
```

## See also

- [load_results](load-results.md)
