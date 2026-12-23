# Read and write files from a script

A script reads and writes files with Julia's own functions. The files lie in your folder, beside the script, where you see them in **Files** and where other programs find them.

## Write a table and read it back

A CSV file is a table as text: one row on each line, with commas between the values. This cell writes one with two columns and their names:

```julia
using DelimitedFiles

t = 0:0.5:5
level = @. round(3 * (1 - exp(-t / 1.5)); digits = 2)
writedlm("level.csv", [["t" "level"]; [t level]], ',')
```

`level.csv` appears beside the script. It begins like this:

```text
t,level
0.0,0.0
0.5,0.85
1.0,1.46
```

To read it, say that its first line holds the names. You get the numbers as a matrix, and take the columns out of it:

```julia
data, names = readdlm("level.csv", ','; header = true)
t, level = data[:, 1], data[:, 2]
maximum(level)
```

```text
2.89
```

For large tables, or columns with words and dates, the packages CSV and DataFrames do more. [[guides/run/use-a-package|Add them]] once, and `CSV.read("level.csv", DataFrame)` gives you a table with named columns.

## Save a figure

Give `save` a name and a figure. The ending says what kind of file it is:

```julia
using JulixPlot

fig = lines(t, level; axis = (xlabel = "t (s)", ylabel = "level (cm)"))
save("level.svg", fig)
```

[[guides/share/save-a-figure|Save a figure]] has the kinds of file, and the way that needs no code.

## Keep settings in a text file

Values that you change now and then, or that another script needs too, are easier to find in a small text file of their own. Julia reads and writes TOML files, which have one name and one value on a line:

```julia
using TOML

open("tank.toml", "w") do file
    TOML.print(file, Dict("K" => 4.97, "tau" => 14.2))
end
settings = TOML.parsefile("tank.toml")
settings["tau"]
```

```text
14.2
```

[Articula](pb:articula/index) reads such a file into the parameters of a model, so a script can compute a gain and the model takes it from there.

## Read MATLAB's files

The package MAT reads and writes `.mat` files. Add it once, and `matread` gives you the variables of the file by their names:

```julia
using MAT

old = matread("level.mat")
level = old["level"]
```

MATLAB knows only matrices, so a column may arrive as a matrix with one column. `vec(level)` makes a vector of it.

## Know where the files go

A name without a folder means the folder of the script, whichever way you run it. For a subfolder, make it first:

```julia
mkpath("out")
writedlm("out/level.csv", [t level], ',')
```

In the REPL, a name means the top folder, the one that is open in **Files**.

Julia runs in a container that has the open folder and nothing else of your computer. To use a file that lies somewhere else, copy it into the folder first.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| *Cannot open 'level.csv': not a file* | There is no file of that name in the folder of the script. When the file is in a subfolder, write it with the name: `"data/level.csv"`. |
| The file isn't in **Files** | The folder is an example. A run there works in a temporary copy. [[guides/organise/open-an-example\|Copy the example]] first. |
| The numbers come back as words | One of the columns holds text, so `readdlm` can't make numbers of the table. Use the package CSV. |

## See also

- **Topics:** [[guides/share/save-results|Save results]] with names and units, [[guides/organise/manage-files|Manage files]]
- **Tutorials:** [[tutorials/measured-signal|Clean a measured signal]]
- **Concepts:** [[concepts/folder-and-session|The folder and its session]]
