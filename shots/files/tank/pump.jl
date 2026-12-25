## The flow of a pump
# Litres per minute at three speeds, in turns per minute
speed = [1200, 1500, 1800]
flow = 0.012 .* speed

## Where the pump and the pipe meet
# Pressure in bar over the flow Q in litres per minute
using JulixPlot
Q = 0:0.3:30
pump(Q, n) = 2.43 * (n / 1500)^2 - 0.0025Q^2
pipe(Q) = 0.005Q^2

fig = Figure()
ax = Axis(fig[1, 1]; title = "Pressure over flow", xlabel = "Q (l/min)", ylabel = "p (bar)")
for n in speed
    lines!(ax, Q, pump.(Q, n); label = "pump at $n/min")
end
lines!(ax, Q, pipe.(Q); label = "pipe", color = :black, linestyle = :dash)
ylims!(ax, 0, 6)
axislegend(ax; position = :lt)
display(fig)

## The power that reaches the water
# 1 bar times 1 litre per minute is 1/0.6 W
power = pipe.(flow) .* flow ./ 0.6
barplot(1:3, power; axis = (ylabel = "P (W)", xticks = (1:3, ["$n/min" for n in speed])))
