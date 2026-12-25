mkdir -p .julix/boards
cat > .julix/boards/damping.toml <<'B'
name = "Damping"
columns = 6

[[card]]
id = "figure-1"
kind = "figure"
script = "spring.jl"
figure = 1
size = "L"
at = [0, 0]
span = [3, 3]

[[card]]
id = "over-1"
kind = "variable"
name = "overshoot"
show = "number"
size = "S"
at = [0, 3]
span = [3, 1]

[[card]]
id = "settled-1"
kind = "variable"
name = "settled"
show = "number"
size = "S"
at = [0, 4]
span = [3, 1]
B
