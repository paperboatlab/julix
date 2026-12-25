"""
    fit_response(t, y; start = 0)

The gain is the last sample; the time constant is the time until 63.2 % of it is reached.
"""
function fit_response(t, y; start = 0)
    K = y[end]
    reached = findfirst(>=(0.632K), y)
    τ = t[reached] - start
    (; K, τ)
end
