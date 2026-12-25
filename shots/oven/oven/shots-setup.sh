mkdir -p .julix/boards
cat > .julix/boards/two-tries.toml <<'B'
name = "Two tries"
columns = 6

[[card]]
id = "figure-1"
kind = "figure"
script = "fit.jl"
figure = 1
size = "L"
at = [0, 0]
span = [3, 3]

[[card]]
id = "tau-1"
kind = "variable"
name = "τ"
show = "number"
size = "S"
at = [0, 3]
span = [1, 1]

[[card]]
id = "rms-1"
kind = "variable"
name = "rms"
show = "number"
size = "S"
at = [1, 3]
span = [1, 1]
B
