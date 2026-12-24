# Clean a measured signal

![The measured level of a tank as points with a few far off the rest, and a clean line through them](../shots/julix-measured-signal-result-light.webp)

*The level of a tank as a sensor measured it, and the same signal after this tutorial.*

A sensor measured the level of a tank, with noise, in uneven steps, and with some readings that can't be true. You read them from a CSV file, take out what is wrong, and save the clean signal with its unit. This takes about fifteen minutes.

## Before you start

The time series of this tutorial come from the package JulixBase. [[guides/run/install-julixbase|Install it]] once.

## Get a measurement

A small script stands in for the sensor. Open an empty folder, press {kbd}`Ctrl N`, type the name `logger.jl`, press **Create**, and replace the text in it with this:

```julia
# Stands in for a sensor and its data logger: writes the file level.csv
using DelimitedFiles

n = 120
times = cumsum(0.5 .+ 0.15 .* sin.(7 .* (1:n)))
h = @. 20 + 8 * (times > 20) * (1 - exp(-(times - 20) / 6)) + 0.2 * sin(11 * times)
h[[12, 47, 48, 77, 101]] = [26.1, 17.4, 17.9, 22.6, 31.2]
writedlm("level.csv", [["t" "level"]; round.([times h]; digits = 2)], ',')
```

Press {kbd}`F5`, and `level.csv` appears in **Files**. It has a time in seconds and a level in centimetres on each line:

```text
t,level
0.6,20.06
1.25,20.18
1.87,20.2
```

## Read it as a time series

Make a second script, `signal.jl`, and start it with this [[concepts/cells-and-runs|cell]]:

```julia
## Read the file
using DelimitedFiles, JulixBase
data, names = readdlm("level.csv", ','; header = true)
raw = Series(data[:, 1], data[:, 2]; name = "level", unit = "cm")
```

Press {kbd}`Ctrl Enter` to run it:

```text
Series(level: 120 samples, cm, linear, 0.6–60.2 s)
```

A [[concepts/time-series|time series]] keeps the values together with their times, their name and their unit. Click the row `raw` in the **Workspace** to see its graph. The level rises after 20 seconds, when a valve opens. Now and then a reading lies far from its neighbours: the sensor listens for an echo from the water, and sometimes it hears a wrong one.

## Leave out the false readings

A level can't jump by some centimetres and be back a second later. So compare every reading with the median of the five around it. One or two wild values among five don't move the median:

```julia
## Leave out the false readings
using Statistics
usual(v, i) = median(v[max(i - 2, 1):min(i + 2, end)])
good = [abs(raw.value[i] - usual(raw.value, i)) < 1.5 for i in 1:length(raw)]
clean = raw[good]
```

```text
Series(level: 115 samples, cm, linear, 0.6–60.2 s)
```

`good` has a `true` or a `false` for each reading, and `raw[good]` is the series of those with `true`. Five readings are gone.

## Put it on even steps

The sensor measured about twice a second, but not exactly. Filters, spectra and controllers want equal steps. This cell takes a value every half second: the mean of the readings within a second before and after it, which also takes away most of the noise.

```julia
## Even steps, less noise
around(t) = mean(window(clean, t - 1, t + 1).value)
steps = 1:0.5:59
level = Series(steps, around.(steps); name = "level", unit = "cm")
addevent!(level, 20, "valve opens")
```

[[reference/functions/window|window]] cuts a part out of a series by its times. [[reference/functions/events|addevent!]] writes a note at a time into the series, where it stays, in figures and in files.

## Compare it with the measurement

```julia
## Compare
using JulixPlot
fig = Figure(size = (640, 400))
ax = Axis(fig[1, 1]; xlabel = "t (s)", ylabel = "level (cm)")
scatter!(ax, raw.t, raw.value; label = "measured", markersize = 6)
lines!(ax, level; label = "cleaned")
axislegend(ax; position = :rb)
fig
```

This draws the figure at the top of the page. The mark at 20 seconds is the event.

## Read the time constant off it

The clean signal answers questions that the measurement doesn't. How long after the valve opens has the level done 63 % of its rise? That is the time constant of the tank.

```julia
## Time constant
rise = level(59) - level(19)
i = findfirst(>(level(19) + 0.632 * rise), level.value)
level.t[i] - 20
```

```text
6.5
```

A series is called with a time, as in `level(19)`, and gives its value there. If you use `raw.value` and `raw.t` in the last two lines, you get −13.6 seconds: the first false reading is already high enough, long before the valve opens.

## Save it

```julia
## Save
save_results("level.pbr", level; title = "Tank level, cleaned")
```

`level.pbr` appears in **Files**. This results file has the series with its name, its unit and its event. In another script, `load_results("level.pbr")["level"]` gives you the same series, and in [Simplicial](pb:simplicial/index) the block **From series** plays it in a flow.

## See also

- **Topics:** [[guides/see-results/inspect-a-time-series|Look at and edit a time series]], [[guides/share/write-files|Read and write files from a script]], [[guides/share/save-results|Save results]]
- **Functions:** [[reference/functions/series|Series]], [[reference/functions/window|window]], [[reference/functions/resample|resample]], [[reference/functions/save-results|save_results]]
- **Tutorials:** [[tutorials/simulate-and-save|Simulate a station and keep the results]]
