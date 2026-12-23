# 02 Notebook

A script as a notebook: `##` cells that fit a step response, a type that draws itself as an SVG figure, a loop to interrupt and an error to follow back to its line. No packages. One of Julix's examples, for [Paperboat Julix](https://github.com/paperboatlab/julix).

**Docs:** <https://paperboatlab.org/apps/julix/>

## Run

```sh
paperboat app open julix .
```

Open `main.jl` and run it (F5), or a cell at a time (Ctrl Enter). Without Julix:
`julia --project=. -e 'import Pkg; Pkg.instantiate()'`, then `julia --project=. main.jl`.

## Check

```sh
paperboat example check .
```

The script writes `out/results.toml`; the check compares it with `golden.json`.
