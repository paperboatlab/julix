using JulixBase, JulixPlot
st = Station("cart-pole.pst")

## Feed it a signal from your script
push = Series([0, 5, 5.2], [0.0, 10.0, 0.0]; name = "push", unit = "N", interpolation = :hold)
r = simulate(st, "push.psf"; data = Dict("push" => push))
lines(r)

## What it recorded
recorded(r)
