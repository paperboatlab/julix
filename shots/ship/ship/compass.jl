## A ship turns around, from west over north to east
# What its compass says, in degrees, once a second
k = 0:59
measured = mod.(275 .+ 3 .* k .+ 4 .* sin.(2 .* k), 360)

## Smooth the readings
# Every second the heading goes a third of the way to the new reading
function smooth(measured; gain = 1 / 3)
    heading = measured[1]
    out = [heading]
    for reading in measured[2:end]
        gap = reading - heading
        heading += gain * gap
        push!(out, heading)
    end
    out
end
smoothed = smooth(measured)

## The way it went, at 5 m/s
using JulixPlot
east(heading) = 5 * cumsum(sind.(heading))
north(heading) = 5 * cumsum(cosd.(heading))

fig = Figure(size = (640, 400))
ax = Axis(fig[1, 1]; xlabel = "east (m)", ylabel = "north (m)")
scatter!(ax, east(measured), north(measured); label = "compass")
lines!(ax, east(smoothed), north(smoothed); label = "smoothed")
axislegend(ax; position = :rc)
fig
