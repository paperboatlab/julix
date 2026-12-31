# Results

The content of a results file: its signals, and what the file says about them.

## Description

[[reference/functions/load-results|load_results]] gives a `Results`. You take single signals out of it, use it as a table, or look up how the numbers were made.

| Write | You get |
| --- | --- |
| `keys(r)` | The names of the signals |
| `haskey(r, "level")` | Whether the file has a signal of this name |
| `r["level"]` | One signal as a [[reference/functions/series\|Series]], with its unit and its events |
| `DataFrame(r)` | The times and the signals of the first table, for DataFrames and any other package that takes tables |
| `JulixBase.results_table(r, id)` | The table with the name `id`, as a named tuple of vectors |

Where a signal has no sample, its value is `missing`; `NaN` is a value like any other. A signal whose samples are vectors or matrices has a row for each time.

## Examples

### See what made a run

`balance.pbr` is a run that Simplicial saved, see [[reference/functions/load-results#read-a-run-that-simplicial-saved|load_results]]. The file knows the app, the settings of the run, and the value of every parameter:

```julia
using JulixBase
r = load_results("balance.pbr")
println(r.origin["app"], ", ", r.solver["name"], ", ", r.run["stop"], " s")
for p in first(r.parameters, 4)
    println(p.name, " = ", p.value, " ", p.unit)
end
```

```text
simplicial, rk45, 10.0 s
pole_length = 1 m
kp_theta = 45 N/rad
kd_theta = 9 N·s/rad
kp_x = 2.5 N/m
```

### Calculate with a parameter

The value of a parameter is text in the file, and its type stands beside it. `JulixBase.decode_cell` makes a number of it. From the length of the pole follows how many seconds one swing would take, if the pole hung down like a pendulum:

```julia
p = first(r.parameters)
len = JulixBase.decode_cell(p.value, p.type)
2π * sqrt(2len / 3 / 9.81)
```

```text
1.6379465859132758
```

### Read signals that have other times

A results file has a table for each set of times. In this one, the level was read twice a second, and the position of the valve only when somebody turned it:

```julia
level = Series([0, 0.5, 1, 1.5, 2], [0.0, 1.5, 2.6, 3.3, 3.8]; name = "level", unit = "cm")
valve = Series([0, 1.2], [100, 40]; name = "valve", unit = "%", interpolation = :hold)
save_results("fill.pbr", [level, valve])
r = load_results("fill.pbr")
for (id, table) in r.tables
    println(id, ": ", table["rows"], " rows")
end
```

```text
main: 5 rows
main2: 2 rows
```

`r["valve"]` finds its table by itself. When you want the bare columns, name the table:

```julia
JulixBase.results_table(r, "main2")
```

```text
(t = [0.0, 1.2], valve = [100, 40])
```

## Fields

| Field | Description |
| --- | --- |
| `title`, `description` | The name of the run and a note, or `nothing`. |
| `parameters` | A row for each parameter: `kind`, `name`, `value`, `type`, `unit`, `path`, `description`. |
| `events` | A row for each event of the run: `t`, `kind`, `name`, `value`, `note`. |
| `log` | A row for each message of the run: `wall` (date and time), `t`, `level`, `source`, `text`. |
| `origin` | The app that wrote the file, and its version. |
| `environment` | The computer the run was made on. |
| `sources` | The files the run was made from: scripts, flows, stations. |
| `components` | The versions of the packages and modules that took part. |
| `seeds` | The seeds of the random numbers. |
| `run` | When the run started and ended, and how. |
| `solver` | The run settings: the solver, its step and its tolerances. |
| `views` | The views that were saved with the run: which signals a viewer shows, and in which range. |
| `tables`, `signals` | What the file says about each table and each signal, by name. |
| `manifest` | Everything the file says about itself, in its order. |
| `hashes` | For each part, whether it fits its checksum: `:ok`, `:wrong`, or `:unchecked` when there is none. |
| `stopped` | `true` when the program that wrote the file stopped before it was done. |
| `edits` | The marks that changes of the file left, the oldest first: [[reference/functions/rewrite-results\|rewrite_results]] leaves one. |
| `edited` | `true` when the data was changed since the run. A new title or description doesn't count. |
| `unknown` | What a newer file has that this version of JulixBase doesn't know. |

The rows of `parameters`, `events` and `log` are named tuples. In them `t` is a number, every other cell is text, and an empty cell is `missing`.

## See also

- **Functions:** [[reference/functions/load-results|load_results]], [[reference/functions/save-results|save_results]], [[reference/functions/rewrite-results|rewrite_results]], [[reference/functions/series|Series]]
- **Reference:** [[reference/formats|File formats]]
