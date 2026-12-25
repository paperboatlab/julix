## Load the measurement
# The level of a tank in cm, after its valve opens at t = 5 s
t = collect(0:0.3:60)
h = @. 4.97 * (1 - exp(-max(t - 5, 0) / 14.2)) + 0.05 * sin(37t + cos(11t))

## Fit a first-order model
# The gain K and time constant τ with the smallest sum of squared errors
response(K, τ) = @. K * (1 - exp(-max(t - 5, 0) / τ))
cost(K, τ) = sum(abs2, h - response(K, τ))
K, τ = argmin(p -> cost(p...), Iterators.product(4:0.01:6, 10:0.1:20))
println("K = $K cm, τ = $τ s")

## Compare the model with the measurement
using JulixPlot
fig = Figure()
ax = Axis(fig[1, 1]; title = "Tank level after a step", xlabel = "t (s)", ylabel = "h (cm)")
scatter!(ax, t, h; label = "measured", markersize = 5)
lines!(ax, t, response(K, τ); label = "fitted")
axislegend(ax; position = :rb)
fig
