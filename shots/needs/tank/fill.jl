using Roots

level(t) = 5 * (1 - exp(-t / 14))
find_zero(t -> level(t) - 4, 20)
