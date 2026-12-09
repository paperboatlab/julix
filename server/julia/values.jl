# A variable's numbers (the Workspace plot, the variable editor): prints s<scalar>, v<vector> or m<columns>;<rows>.
# {{VARIABLE}}: the variable, read from the session's namespace.
let v = {{VARIABLE}}
  if v isa Real
    print("s", Float64(v))
  elseif v isa AbstractVector{<:Real} && length(v) <= 100_000
    print("v", join(Float64.(v), ","))
  elseif v isa AbstractMatrix{<:Real} && all(<=(400), size(v))
    print("m", size(v, 2), ";", join(Float64.(vec(permutedims(v))), ","))
  end
end;
