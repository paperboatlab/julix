# save_results

Write a results file (`.pbr`).

## Syntax

```julia
save_results(path, series)
save_results(path, table; units, title, description, ...)
save_results(path, run; title, description, sources, manifest, copy_limit, form)
```

## Description

Writes a series, several series, a table with a column `t`, or a station's run.

- **Series:** one `Series`, a vector or tuple of them, or a named tuple or `Dict` of them. In a vector of several, each needs a name. Series with the same times share a table.
- **Table:** any Tables.jl table with a column `t`, such as a named tuple of vectors or a DataFrame. Every other column is a signal. `Dict("main" => t1, "ctrl" => t2)` writes one table per time base.
- **Run:** a [SystemRun](system-run.md) or [FlowRun](flow-run.md), with its settings, parameters, messages, packages and the machine.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `path` | text | | Where to write. |
| `units` | `Dict` of name to unit | | Units of the columns. |
| `title`, `description` | text | | Name and note. |
| `sources` | list of `(path, text, role)` | | Files to copy into the results, plain text, up to 8 MiB in all. |
| `events`, `parameters`, `log` | rows | | Extra parts. The log keeps its first 10,000 and last 1,000 lines. |
| `manifest` | named tuple or `Dict` | | Other manifest keys. |
| `form` | `:zip`, `:folder` | `:zip` | One file or a folder of files. |

A signal's type is `f64` for real numbers, `i64` for integers, `bool` or `text`. Use `missing` where there is no sample.

## Outputs

The path.

## Example

```julia
using JulixBase

t = 0:0.01:1
save_results("step.pbr", (t = t, x = 1 .- exp.(-5t));
             units = Dict("x" => "m"), title = "Step")
```

## See also

- [Save results to a file](../../guides/share/save-results.md)
- [load_results](load-results.md)
