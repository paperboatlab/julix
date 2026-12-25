## A mass on a spring, pushed to a new place
using JulixPlot
ζ = 0.2   # the damping
ω = 2.0   # rad/s
t = 0:0.01:20
ωd = ω * sqrt(1 - ζ^2)
y = @. 1 - exp(-ζ * ω * t) * (cos(ωd * t) + ζ / sqrt(1 - ζ^2) * sin(ωd * t))

## How far it swings over, and when it stays within 2 %
overshoot = round(100 * (maximum(y) - 1); digits = 1)
settled = t[findlast(@. abs(y - 1) > 0.02) + 1]

fig = Figure()
ax = Axis(fig[1, 1]; title = "Step response, ζ = $ζ", xlabel = "t (s)", ylabel = "y")
hlines!(ax, [0.98, 1.02]; color = :gray, linestyle = :dash)
lines!(ax, t, y)
fig
