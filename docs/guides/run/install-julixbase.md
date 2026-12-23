# Install JulixBase

Use this before your scripts work with time series, stations or results files. JulixBase is Julix's library; it does not come with Julix.

## Steps

1. In a terminal, run `paperboat package add julia https://github.com/paperboatlab/JulixBase.jl`.
2. In a script, write `using JulixBase` and run it.

## What you see when it worked

The run ends without an error, and `Series([1.0, 2.0]; dt = 0.1)` shows a series.

## Variations

- **A fixed version:** add `@<commit>` or `@<tag>` to the address.
- **With plots:** `using JulixBase, JulixPlot` gives [lines](../../reference/functions/lines.md) for series and runs.

## If it doesn't work

- **The install fails:** it needs the network on your computer. See [Use a Julia package](use-a-package.md).

## See also

- [Functions](../../reference/functions/index.md)
