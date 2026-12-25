## The measurement
# How much warmer than the room the oven is, in °C, every 30 s after it is switched on
t = 0:30:450
T = [0, 13, 40, 66, 93, 115, 133, 146, 157, 165, 171, 176, 180, 183, 185, 186]

## Fit a model
# What the model does for a gain of 1; it can also wait for a while first
unit(t, τ, delay) = 1 - exp(-max(t - delay, 0) / τ)

function fit(t, T; delays = 0)
    best = (rms = Inf, K = 0.0, τ = 0, delay = 0)
    for delay in delays, τ in 1:400
        shape = unit.(t, τ, delay)
        K = (shape' * T) / (shape' * shape)
        rms = sqrt(sum(abs2, T - K * shape) / length(t))
        if rms < best.rms
            best = (; rms, K, τ, delay)
        end
    end
    best
end

(; rms, K, τ, delay) = fit(t, T)

## Draw both
using JulixPlot

s = 0:450
fig = Figure()
ax = Axis(fig[1, 1]; title = "Dead time $delay s, error $(round(rms; digits = 1)) °C",
    xlabel = "t (s)", ylabel = "above the room (°C)")
scatter!(ax, t, T; label = "measured")
lines!(ax, s, K .* unit.(s, τ, delay); label = "model")
axislegend(ax; position = :rb)
fig
