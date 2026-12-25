"""
    response(t, K, τ; start = 0)

The answer of a first-order system to a step at the time `start`: gain `K`, time constant `τ`.
"""
response(t, K, τ; start = 0) = t < start ? zero(K) : K * (1 - exp(-(t - start) / τ))
