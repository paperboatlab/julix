# load_results

Read a results file (`.pbr`).

## Syntax

```julia
r = load_results(path)
```

## Description

Reads the zip form or the folder form: every table, the events, the parameters and the log, and checks each part's hash. Any Paperboat app's run can be read.

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `path` | text | The `.pbr` file or folder. |

## Outputs

A [Results](results.md).

A file that breaks the container's rules throws `PbrRefused`. A file of another kind, or results of a newer major version, throws `PbrError`. See [Errors](errors.md).

## Example

```julia
using JulixBase
t = 0:0.01:1
save_results("step.pbr", (t = t, x = 1 .- exp.(-5t)); units = Dict("x" => "m"), title = "Step")

r = load_results("step.pbr")
keys(r)        # ["x"]
x = r["x"]     # a Series
```

## See also

- [Results](results.md)
- [save_results](save-results.md)
