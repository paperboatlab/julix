paperboat hub add "$PWD" >/dev/null 2>&1 || true
mkdir -p "$HOME/tank" "$HOME/cart-pole" "$HOME/plots"
mkdir -p .julix/boards
cat > .julix/boards/tank.toml <<'B'
name = "Tank"
columns = 6

[[card]]
id = "figure"
kind = "figure"
script = "tank/tank.jl"
figure = 1
size = "L"
at = [0, 0]
span = [4, 4]
B
