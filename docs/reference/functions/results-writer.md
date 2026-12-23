# ResultsWriter

Write a results file while a run goes, row by row.

## Syntax

```julia
w = JulixBase.ResultsWriter(path, manifest)
rows = JulixBase.open_table(w, id, ["t", "x"])
push!(rows, [t, x])
close(w)
```

## Description

Until `close`, the file is a folder `.<name>.writing/` beside the target, which is itself a readable results file. A crash leaves it behind. `close` makes the zip and moves it to `path`.

## Inputs or parameters

| Name | Values | Meaning |
| --- | --- | --- |
| `path` | text | Where to write. |
| `manifest` | named tuple, `Dict` or `nothing` | Manifest keys, such as a title. |
| `id` | text | The table's name. |
| columns | names, `t` first | The table's columns. |

## Outputs

A writer. The file appears at `close`.

## Example

```julia
using JulixBase
w = JulixBase.ResultsWriter("log.pbr")
rows = JulixBase.open_table(w, "main", ["t", "x"])
for t in 0:0.1:1
    push!(rows, [t, t^2])
end
close(w)
length(load_results("log.pbr")["x"])   # 11
```

## See also

- [save_results](save-results.md)
