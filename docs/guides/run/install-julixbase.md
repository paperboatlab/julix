# Install JulixBase

JulixBase is Julix's own library for Julia. It adds [[concepts/time-series|time series]] with units, runs [[concepts/stations-in-julia|stations]] and flows from a script, and reads and writes results files. It doesn't come with Julix: install it once, and the scripts of every folder can use it.

1. In a terminal, run:

   ```sh
   paperboat addon add julia-package https://github.com/paperboatlab/JulixBase.jl
   ```

2. In Julix, run these lines in a script or in the REPL:

   ```julia
   using JulixBase
   Series([0.0, 1.2, 1.9]; dt = 0.1, name = "speed", unit = "m/s")
   ```

The second line answers with a short description of the series, which says that JulixBase works:

```text
Series(speed: 3 samples, m/s, linear, 0–0.2 s)
```

To plot series and runs, load JulixPlot beside it: `using JulixBase, JulixPlot`. JulixPlot comes with Julix.

## Tips

- To stay on one version, add a tag or a commit of the repository to the address: `…/JulixBase.jl@<commit>`. Write all 40 characters of the commit.
- [[reference/functions/index|Functions]] lists everything JulixBase brings, with examples.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The command stops while it downloads | It needs the network of your computer. Check the connection and run it again. |
| *Package JulixBase not found in current path* | The command hasn't finished, or it failed. Run it again and read what it says. |

## See also

- **Topics:** [[guides/run/use-a-package|Use a Julia package]], [[guides/run/simulate-a-station|Simulate a station]]
- **Concepts:** [[concepts/time-series|Time series]]
