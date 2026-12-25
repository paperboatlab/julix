## Fill times of ten tanks
times = Float64[]
for τ in 5:5:50
    sleep(1)                # in place of a long calculation
    push!(times, τ * log(20))
    println("τ = $τ s: 95 % full after $(round(times[end]; digits = 1)) s")
end
