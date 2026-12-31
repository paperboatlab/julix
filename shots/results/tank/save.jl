using JulixBase

t = 0:0.1:10
level = Series(t, 4.97 .* (1 .- exp.(-t ./ 1.42)); name = "level", unit = "cm")
flow = Series(t, 0.8 .* (t .> 1); name = "flow", unit = "l/min", interpolation = :hold)
save_results("tank.pbr", [level, flow]; title = "Tank level after a step")
