# rewrite_results

Write a results file again with another title, description or views.

## Syntax

```julia
JulixBase.rewrite_results(source, target; title, description, views, add_view, form)
```

## Description

Keeps every part, key and column as it was, those this library does not know included.

## Inputs or parameters

| Name | Values | Default | Meaning |
| --- | --- | --- | --- |
| `source`, `target` | paths | | The file read and the file written; they may be the same. |
| `title`, `description` | text | unchanged | New title or note. |
| `views` | list | unchanged | Replaces all views. |
| `add_view` | one view | | Adds a view. |
| `form` | `:zip`, `:folder` | `:zip` | One file or a folder. |

## Outputs

The target path.

## Example

```julia
JulixBase.rewrite_results("step.pbr", "step.pbr"; title = "Step, tuned")
```

## See also

- [load_results](load-results.md)
