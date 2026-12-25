## The level over one minute
t = 0:10:60
h = 5 .* (1 .- exp.(-t ./ 14))
println("After a minute: ", round(h[end]; digits = 2), " cm")

## The time to half the level
half = 14 * log(2)
