# load_results

Read a results file, `.pbr`, with all its signals.

## Syntax

```julia
r = load_results(path)
```

## Description

`r = load_results(path)` reads a file and gives its content as [[reference/functions/results|Results]]: the signals, the events, the parameters, the log, and what the file says about the run. The file can come from a script, from [Simplicial](pb:simplicial/index), from [Articula](pb:articula/index) or from Python.

`path` can also be a folder. A results file is a zip, and it reads the same when it is unpacked.

## Examples

### Read a run that Simplicial saved

Simplicial saves the signals of a flow with {menu}`Run > Save results…`. Here it saved a run of `balance.psf`, the flow of the tutorial [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]]:

```julia
using JulixBase
r = load_results("balance.pbr")
keys(r)
```

```text
4-element Vector{String}:
 "graph-theta"
 "graph-x"
 "scope-1.a"
 "scope-1.b"
```

Take a signal out by its name. From then on it is a [[concepts/time-series|time series]] like any other:

```julia
θ = r["graph-theta"]
```

```text
Series(graph-theta: 141 samples, linear, 0–10 s)
```

### Compare all runs of a folder

A tank was filled three times, each time with the valve opened less. Every run has its own file:

```julia
t = 0:0.5:90
for (i, τ) in enumerate([14.2, 21.3, 42.6])
    level = Series(t, 4.97 .* (1 .- exp.(-t ./ τ)); name = "level", unit = "cm")
    save_results("runs/valve-$i.pbr", level; title = "Valve position $i")
end
```

A loop over the folder reads them again and draws the level of each one, with the title of the file in the legend:

```julia
using JulixPlot
fig = Figure()
ax = Axis(fig[1, 1]; xlabel = "t (s)", ylabel = "level (cm)")
for file in readdir("runs"; join = true)
    run = load_results(file)
    lines!(ax, run["level"]; label = run.title)
end
axislegend(ax; position = :rb)
fig
```

![Three curves of a filling level that rise to the same height, the first one fast and the third one slowly](../../../shots/julix-load-results-compare-light.webp)

> [!example]- See whether somebody changed a file
> Beside each part, a results file keeps a checksum. This script saves a file as a folder, and then changes a number in its table by hand:
>
> ```julia
> save_results("tank", (t = [0, 1, 2], level = [0.0, 2.6, 3.7]); form = :folder)
> csv = read("tank/tables/main.csv", String)
> write("tank/tables/main.csv", replace(csv, "2.6" => "2.9"))
> load_results("tank").hashes
> ```
>
> ```text
> OrderedCollections.OrderedDict{String, Symbol} with 1 entry:
>   "tables/main.csv" => :wrong
> ```
>
> The file is read all the same. A part that nobody touched has `:ok`.

## Input arguments

| Argument | Type | Description |
| --- | --- | --- |
| `path` | text | The results file, or the folder with its parts. |

## Output arguments

| Argument | Type | Description |
| --- | --- | --- |
| `r` | [[reference/functions/results\|Results]] | The content of the file. |

## Tips

- A click on a results file in **Files** writes the call for you. The **Workspace** lists the signals of the file below the variable, also when your own script loaded it: [[guides/see-results/look-at-a-results-file|Look at a results file]].
- A file that isn't there, or that isn't a results file, stops the script. [[reference/functions/errors|Errors]] shows how to go on with the next file.
- The whole file is read into memory. When you need only one short piece of a very long run, let Simplicial save that piece.

## See also

- **Functions:** [[reference/functions/results|Results]], [[reference/functions/save-results|save_results]], [[reference/functions/lines|lines, lines!]]
- **Topics:** [[guides/share/save-results|Save results]], [[guides/see-results/look-at-a-results-file|Look at a results file]]
- **Reference:** [[reference/formats|File formats]]
