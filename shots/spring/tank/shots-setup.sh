mkdir -p .julix/boards
cat > .julix/boards/spring.toml <<'B'
name = "Spring"
columns = 6

[[card]]
id = "figure"
kind = "figure"
script = "spring.jl"
figure = 1
size = "L"
at = [0, 0]
span = [4, 4]

[[card]]
id = "over"
kind = "variable"
name = "overshoot"
show = "number"
size = "S"
at = [4, 0]
span = [1, 1]

[[card]]
id = "settled"
kind = "variable"
name = "settled"
show = "number"
size = "S"
at = [5, 0]
span = [1, 1]

[[card]]
id = "y"
kind = "variable"
name = "y"
show = "table"
size = "S"
at = [4, 1]
span = [2, 3]
B
