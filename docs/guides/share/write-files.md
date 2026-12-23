# Read and write files from a script

Use this to have a script save a figure, a table or any file.

## Steps

1. In the script, write to a plain name or a path relative to the script:

   ```julia
   using JulixPlot, DelimitedFiles
   t = 0:0.1:10
   x = sin.(t)
   fig = lines(t, x)
   save("figure.svg", fig)
   writedlm("results.csv", [t x], ',')
   ```

2. Run the script.

## What you see when it worked

The file appears beside the script in **Files**, and it is yours.

## Variations

- **A subfolder:** `mkpath("out")` first, then `"out/results.csv"`.
- **A results file** every Paperboat app reads: [Save results to a file](save-results.md).

## If it doesn't work

- **In an example** nothing is written into the example: the run works on a copy in Julia's temporary folder. Copy the example first.

## See also

- [The folder and its session](../../concepts/folder-and-session.md)
