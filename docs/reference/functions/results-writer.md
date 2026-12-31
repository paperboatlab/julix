# ResultsWriter

Write a results file row by row, while a calculation or a measurement goes on.

## Syntax

```julia
w = JulixBase.ResultsWriter(path)
w = JulixBase.ResultsWriter(path, manifest)
rows = JulixBase.open_table(w, id, names)
push!(rows, row)
flush(rows)
close(w)
```

## Description

[[reference/functions/save-results|save_results]] needs all numbers at once. A `ResultsWriter` takes them one row after the other, so a long calculation doesn't have to keep them, and what it has written is safe when it stops half-way.

`w = JulixBase.ResultsWriter(path)` begins a results file.

`w = JulixBase.ResultsWriter(path, manifest)` also gives the title, and the units of the signals.

`rows = JulixBase.open_table(w, id, names)` opens a table in the file. `names` are its columns, with `"t"` as the first.

`push!(rows, row)` writes a row, with one value for each column.

`flush(rows)` makes sure that the rows so far are on the disk.

`close(w)` finishes the file. Until then the rows are in a folder beside it, named `.<file name>.writing`. This folder can be read like a results file.

`JulixBase.write_log!`, `write_events!` and `write_parameters!` add their rows to those before, so you can call them as often as something happens while the run goes on. Of a very long log, the first 10,000 and the last 1,000 lines are kept.

## Examples

### Write a long calculation as it goes

A ball falls and slows down in the air. Each step of the loop writes the time and the speed:

```julia
using JulixBase
w = JulixBase.ResultsWriter("fall.pbr")
rows = JulixBase.open_table(w, "main", ["t", "v"])
v, dt = 0.0, 0.01
for i in 0:500
    push!(rows, [i * dt, v])
    global v += dt * (9.81 - 0.05 * v^2)
end
close(w)
load_results("fall.pbr")["v"]
```

```text
Series(v: 501 samples, linear, 0–5 s)
```

### Give the signals units and a title

The second argument describes the file. `signal` has a row for each signal, with the name of its table:

```julia
about = (title = "Oven warms up",
    results = (signal = [
        (id = "T", table = "main", unit = "°C"),
        (id = "on", table = "main", type = "bool", interpolation = "hold")],))
w = JulixBase.ResultsWriter("oven.pbr", about)
rows = JulixBase.open_table(w, "main", ["t", "T", "on"])
T = 20.0
for t in 0:10:120
    push!(rows, (t, T, T < 60))
    global T += T < 60 ? 5.0 : -0.4
end
close(w)
load_results("oven.pbr")["T"]
```

```text
Series(T: 13 samples, °C, linear, 0–120 s)
```

A row is a tuple here, in round brackets. In square brackets Julia would make a number of `true`.

### Keep messages and events as they happen

Each reading adds a line to the log, and each turn of the valve an event:

```julia
using JulixBase, Dates
w = JulixBase.ResultsWriter("fill.pbr")
rows = JulixBase.open_table(w, "main", ["t", "level"])
JulixBase.write_events!(w, [(t = 0, kind = "mark", name = "valve open")])
for t in 0:10:30
    push!(rows, [t, 5 * (1 - exp(-t / 14))])
    JulixBase.write_log!(w,
        [(wall = now(UTC), level = "info", source = "rig", text = "read at $t s")])
end
JulixBase.write_events!(w, [(t = 30, kind = "mark", name = "valve closed")])
close(w)
r = load_results("fill.pbr")
for line in r.log
    println(line.text)
end
println(length(r.events), " events")
```

```text
read at 0 s
read at 10 s
read at 20 s
read at 30 s
2 events
```

### Read what a stopped script left

This writer is never closed, as if the script had failed after the third row:

```julia
w = JulixBase.ResultsWriter("night.pbr")
rows = JulixBase.open_table(w, "main", ["t", "x"])
for t in 0:2
    push!(rows, [t, t^2])
end
flush(rows)
```

`night.pbr` doesn't exist, but its folder does. `stopped` says that the end is missing:

```julia
r = load_results(".night.pbr.writing")
println(r.stopped)
r["x"].value
```

```text
true
3-element Vector{Float64}:
 0.0
 1.0
 4.0
```

The next run of the same script refuses to write over this folder. When you have what you need, remove it with `rm(".night.pbr.writing"; recursive = true)`. **Files** doesn't show it, because its name begins with a dot.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `path` | text | The file to write. |
| `manifest` | named tuple or `Dict` | What the file says about itself, such as `title`, `description` and the signals. |
| `id` | text | The name of the table. |
| `names` | list of text | The columns, `"t"` first. |
| `row` | vector or tuple | A value for each column, in the same order. |

## Functions of the writer

`JulixBase.` stands before each name except `close` and `flush`.

| Function | Description |
| --- | --- |
| `open_table(w, id, names)` | Opens a table to write row by row. |
| `write_table!(w, id, columns)` | Writes a whole table at once, `t` first. |
| `write_parameters!(w, rows)` | Adds parameters, rows as in [[reference/functions/save-results#keyword-arguments\|save_results]]. |
| `write_events!(w, rows)` | Adds events. |
| `write_log!(w, rows)` | Adds messages. |
| `add_source!(w, path, data; role)` | Copies a text file into the results. |
| `close(w; form = :zip)` | Finishes the file; with `form = :folder` it stays a folder with the parts. |
| `abort!(w)` | Stops without a file and removes the folder. |

What looks like a password, a key or a token is [[reference/functions/save-results#what-is-left-out|left out]] here as with `save_results`.

## See also

- **Functions:** [[reference/functions/save-results|save_results]], [[reference/functions/load-results|load_results]], [[reference/functions/results|Results]]
- **Reference:** [[reference/formats|File formats]]
