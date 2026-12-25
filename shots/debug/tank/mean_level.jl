# The level of a tank in cm, one reading a second
levels = [4.0, 4.5, -99.0, 4.25, 4.25]

function mean_level(levels)
    total, n = 0.0, 0
    for level in levels
        total += level
        n += 1
    end
    total / n
end

mean_level(levels)
