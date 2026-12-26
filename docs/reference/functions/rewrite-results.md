# rewrite_results

Change the title, the description or the views of a results file, and keep the rest as it is. The file notes what was changed.

## Syntax

```julia
JulixBase.rewrite_results(source, target; title, description, note)
JulixBase.rewrite_results(source, target; views)
JulixBase.rewrite_results(source, target; add_view)
JulixBase.rewrite_results(source, target; form)
```

## Description

`JulixBase.rewrite_results(source, target; title, description)` reads the file `source` and writes it again as `target` with a new title or a new description. Both may be the same file. Every signal, every copied script and all other entries stay, also those that JulixBase doesn't know.

`JulixBase.rewrite_results(source, target; views)` replaces the views of the file. A view says which signals a viewer shows first, and in which range.

`JulixBase.rewrite_results(source, target; add_view)` adds one view to those that are there.

`JulixBase.rewrite_results(source, target; form)` changes between the two forms of a results file, the zip and the folder.

A change of the title, the description or the views leaves a *mark* in the file: when it was made, by whom, by which app, what changed, your `note`, and the values from before. [[reference/functions/results|Results]] lists the marks in `edits`. Changes in a row by the same app and person make one mark, which keeps the oldest values. When nothing would change, nothing is written. An empty text as `title` or `description`, or an empty list of views, takes that entry away.

A file that a run is still writing, or one whose run stopped half-way, can't be changed.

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

### See what was changed

Change the same file once more, and say why. Both changes are yours and in a row, so there is one mark:

```julia
JulixBase.rewrite_results("step.pbr", "step.pbr";
    description = "Gain raised from 30 to 45.", note = "after the lab meeting")
for mark in load_results("step.pbr").edits
    println(mark["summary"], ": ", mark["note"])
end
```

```text
Changed title, description: after the lab meeting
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
| `note` | text | none | Your own words about the change, kept in the mark. |
| `app`, `app_version` | text | `"script"`, none | The app that the mark names. A script leaves them as they are. |
| `form` | `:zip`, `:folder` | `:zip` | One file, or a folder with the parts. |

A view is a named tuple, such as `(name = "Level", signals = ["level"])`.

The function gives nothing back.

## Tips

- A mark names its maker by the account and the computer, such as `mei@lab-pc`. It goes with the file to whoever gets it.
- `rewrite_results` copies the parts of a file as they are, so a password in an old file stays in it. [[reference/functions/save-results#what-is-left-out|Save the run again]] to leave it out.

## See also

- **Functions:** [[reference/functions/save-results|save_results]], [[reference/functions/load-results|load_results]], [[reference/functions/results|Results]]
- **Reference:** [[reference/formats|File formats]]
