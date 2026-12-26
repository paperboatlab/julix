# save_results

Write series, a table or a run to a results file, `.pbr`.

## Syntax

```julia
save_results(path, s)
save_results(path, [s1, s2, …])
save_results(path, table)
save_results(path, r)
save_results(…; name = value, …)
```

## Description

`save_results(path, s)` writes one [[reference/functions/series|Series]] with its name, its unit and its events.

`save_results(path, [s1, s2, …])` writes several series in one file. Each one needs a name. A tuple, a named tuple or a `Dict` of series works too, and then the keys are the names.

`save_results(path, table)` writes a table that has its times in a column `t`, such as a named tuple of vectors or a `DataFrame`. Every other column becomes a signal. For columns with different times give several tables, as `Dict("fast" => t1, "slow" => t2)`.

`save_results(path, r)` writes the result of [[reference/functions/simulate|simulate]], a [[reference/functions/system-run|SystemRun]] or a [[reference/functions/flow-run|FlowRun]]. The file then also says which station and which flow ran, with their parameters, the run settings that you gave, the messages, the packages and the computer.

`save_results(…; name = value, …)` adds a title, units and other facts.

A file that is already there is replaced. Folders in `path` that don't exist are made.

A results file is made to be passed on, so what looks like a password, a key or a token isn't written into it: `[removed]` stands in its place, and the log's last line says how many there were. This goes for the log, the parameters and run settings, the events, text in a column and what the file says about itself. A file among the `sources` that holds such a value is listed, but not copied.

## Examples

### Save two signals together

A pump was switched on after ten seconds. The level of the tank and the state of the pump belong together, although they were read at different times:

```julia
using JulixBase
level = Series([0, 10, 20, 30, 40], [1.1, 1.1, 2.9, 4.1, 4.8]; name = "level", unit = "cm")
pump = Series([0, 10], ["off", "on"]; name = "pump", interpolation = :hold)
save_results("pump-test.pbr", [level, pump]; title = "Pump switched on")
load_results("pump-test.pbr")
```

```text
Results("pump-test.pbr": 2 tables, 2 signals)
```

### Save a table with units and parameters

The columns of a table have no units, so the units come separately. `parameters` keeps the values that you worked with, one row for each:

```julia
K, τ = 4.97, 14.2
t = 0:60
fit = K .* (1 .- exp.(-t ./ τ))
save_results("fit.pbr", (t = t, level = fit);
    units = Dict("level" => "cm"),
    title = "Fit of the tank level",
    description = "Taken from the run of the morning, without the first minute.",
    parameters = [(name = "K", value = K, unit = "cm"), (name = "tau", value = τ, unit = "s")])
for p in load_results("fit.pbr").parameters
    println(p.name, " = ", p.value, " ", p.unit)
end
```

```text
K = 4.97 cm
tau = 14.2 s
```

### What is left out

A value is taken for a secret by its name, such as a parameter whose name ends in `password`, `token` or `api_key`, or by its look, such as the keys that many services give out:

```julia
save_results("rig.pbr", (t = 0:2, level = [0.0, 1.1, 2.0]);
    parameters = [(name = "gain", value = 4.97), (name = "db_password", value = "open-sesame")])
r = load_results("rig.pbr")
for p in r.parameters
    println(p.name, " = ", p.value)
end
println(r.log[end].text)
```

```text
gain = 4.97
db_password = [removed]
1 secret removed
```

### Keep a gap in the data

A sensor failed for a moment. Write `missing` for a sample that doesn't exist. The gap is still there when you read the file:

```julia
save_results("sensor.pbr", (t = 0:4, T = [20.5, 20.9, missing, 21.8, 22.1]);
    units = Dict("T" => "°C"))
load_results("sensor.pbr")["T"].value
```

```text
5-element Vector{Union{Missing, Float64}}:
 20.5
 20.9
   missing
 21.8
 22.1
```

> [!example]- Put the script and a note of the day into the file
> Months later you may ask how a number was made. `sources` copies text files into the results, and `log` keeps messages with their date:
>
> ```julia
> using Dates
> write("filter.jl", "smooth = [sum(raw[i-2:i]) / 3 for i in 3:length(raw)]\n")
> save_results("filtered.pbr", level;
>     sources = [(path = "filter.jl", text = read("filter.jl", String), role = "script")],
>     log = [(wall = DateTime(2026, 5, 4, 9, 30), level = "info", source = "lab",
>         text = "probe cleaned")])
> r = load_results("filtered.pbr")
> println(r.log[1].wall, " ", r.log[1].text)
> println(r.sources[1]["copied"])
> ```
>
> ```text
> 2026-05-04T09:30:00Z probe cleaned
> sources/filter.jl
> ```

> [!example]- Save a run of a station
> [[tutorials/simulate-and-save#get-the-station|Get the station]] says where `cart-pole.pst` comes from.
>
> ```julia
> st = Station("cart-pole.pst"; p = (pole_length = 2.0,))
> r = simulate(st; duration = 2)
> save_results("run.pbr", r; title = "A long pole falls")
> ```
>
> The file has the four outputs, and every parameter and starting value of the station with them:
>
> ```julia
> run = load_results("run.pbr")
> for p in run.parameters
>     println(rpad(p.kind, 8), p.name, " = ", p.value)
> end
> ```
>
> ```text
> prop    cart_mass = 1
> prop    pole_mass = 0.1
> prop    pole_length = 2
> prop    max_force = 25
> prop    x0 = 0
> prop    theta0 = 0.12
> initial x1 = 0
> initial x2 = 0
> initial x3 = 0.12
> initial x4 = 0
> ```

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `path` | text | The file to write. |
| `s` | [[reference/functions/series\|Series]] | One signal. |
| `table` | table | Columns of the same length, with the times in the column `t`. |
| `r` | [[reference/functions/system-run\|SystemRun]] or [[reference/functions/flow-run\|FlowRun]] | The result of `simulate`. |

Numbers are saved as they are: whole numbers, floating-point numbers, `true` and `false`, and text each have their type in the file.

## Keyword arguments

| Name | Values | Default | Description |
| --- | --- | --- | --- |
| `title` | text | none | The name of the run. |
| `description` | text | none | A note. |
| `units` | `Dict` of name to unit | none | The units of a table's columns. |
| `parameters` | rows | none | The values that the numbers were made with. |
| `events` | rows | none | What happened at which time. |
| `log` | rows | none | Messages; of a very long log the first 10,000 and the last 1,000 lines are kept. |
| `sources` | rows | none | Text files to copy into the results, up to 8 MiB together. |
| `manifest` | named tuple or `Dict` | none | Other entries for the file's manifest. |
| `copy_limit` | bytes | 8 MiB | For the result of `simulate`: how much of its source files is copied. |
| `form` | `:zip`, `:folder` | `:zip` | One file, or a folder with the parts. |

Rows are a list of named tuples. These are the names in each:

| Rows of | Names |
| --- | --- |
| `parameters` | `name` and `value`, and if you like `unit`, `kind`, `description` |
| `events` | `t`, `kind` and `name`, and if you like `value`, `note` |
| `log` | `wall` (date and time in UTC), `level`, `source`, `text`, and if you like `t` |
| `sources` | `path`, `text`, and `role`, such as `"script"` |

With the result of `simulate` you don't give `units`, `parameters`, `events` or `log`: the file takes the units, the parameters and the messages from the run.

## Output arguments

`save_results` gives the path back.

## Tips

- When the numbers come one after the other in a long calculation, write them row by row with a [[reference/functions/results-writer|ResultsWriter]].
- A single row still needs its square brackets: `parameters = [(name = "K", value = K)]`.
- When the parameters are in a `Dict` with the name `d`, make rows of it: `parameters = [(name = k, value = v) for (k, v) in d]`.
- The times of a table never go backwards. Two rows can have the same time, as at a jump.

## See also

- **Topics:** [[guides/share/save-results|Save results]], [[guides/share/write-files|Read and write files from a script]]
- **Functions:** [[reference/functions/load-results|load_results]], [[reference/functions/results-writer|ResultsWriter]], [[reference/functions/rewrite-results|rewrite_results]]
- **Reference:** [[reference/formats|File formats]]
