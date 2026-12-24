# rewrite_results

Change the title or the description of a results file, and keep the rest as it is.

## Syntax

```julia
JulixBase.rewrite_results(source, target; title, description)
JulixBase.rewrite_results(source, target; views)
JulixBase.rewrite_results(source, target; add_view)
JulixBase.rewrite_results(source, target; form)
```

## Description

`JulixBase.rewrite_results(source, target; title, description)` reads the file `source` and writes it again as `target` with a new title or a new description. Both may be the same file. Every signal, every copied script and all other entries stay, also those that JulixBase doesn't know.

`JulixBase.rewrite_results(source, target; views)` replaces the views of the file. A view says which signals a viewer shows first, and in which range.

`JulixBase.rewrite_results(source, target; add_view)` adds one view to those that are there.

`JulixBase.rewrite_results(source, target; form)` changes between the two forms of a results file, the zip and the folder.

## Examples

### Name a run after you have seen it

Often the good title comes to mind after the run:

```julia
using JulixBase
t = 0:0.1:5
save_results("step.pbr", (t = t, x = 1 .- exp.(-2t)); title = "Test 7")
JulixBase.rewrite_results("step.pbr", "step.pbr"; title = "Step, controller retuned")
load_results("step.pbr").title
```

```text
"Step, controller retuned"
```

### Unpack a results file

As a folder, every table of the file is a CSV file that any program opens:

```julia
JulixBase.rewrite_results("step.pbr", "step"; form = :folder)
print(join(first(readlines("step/tables/main.csv"), 4), "\n"))
```

```text
t,x
0,0
0.1,0.18126924692201818
0.2,0.3296799539643607
```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `source` | text | The results file to read. |
| `target` | text | The results file to write. |

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `title` | text | unchanged | The new title. |
| `description` | text | unchanged | The new note. |
| `views` | list of views | unchanged | All views, in the place of the old ones. |
| `add_view` | a view | none | One more view. |
| `form` | `:zip`, `:folder` | `:zip` | One file, or a folder with the parts. |

A view is a named tuple, such as `(name = "Level", signals = ["level"])`.

The function gives nothing back.

## See also

- **Functions:** [[reference/functions/save-results|save_results]], [[reference/functions/load-results|load_results]], [[reference/functions/results|Results]]
- **Reference:** [[reference/formats|File formats]]
