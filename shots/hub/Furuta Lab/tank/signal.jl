## Read the file
using DelimitedFiles, JulixBase
data, names = readdlm("level.csv", ','; header = true)
raw = Series(data[:, 1], data[:, 2]; name = "level", unit = "cm")

## Leave out the false readings
using Statistics
usual(v, i) = median(v[max(i - 2, 1):min(i + 2, end)])
good = [abs(raw.value[i] - usual(raw.value, i)) < 1.5 for i in 1:length(raw)]
clean = raw[good]

## Even steps, less noise
around(t) = mean(window(clean, t - 1, t + 1).value)
steps = 1:0.5:59
level = Series(steps, around.(steps); name = "level", unit = "cm")
addevent!(level, 20, "valve opens")
