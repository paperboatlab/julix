# The variables another app can take: a line per variable, name<TAB>kind<TAB>value (server/session.ts parseShared).
# {{NAMES}}: the names, as symbols; {{LIVE_LIMIT}}: the most values one is shared with.
let out = IOBuffer()
  for s in ({{NAMES}},)
    isdefined(@__MODULE__, s) || continue
    v = getfield(@__MODULE__, s)
    if v isa Bool
      print(out, s, "\tb\t", v, "\n")
    elseif v isa Real && isfinite(v)
      print(out, s, "\tn\t", Float64(v), "\n")
    elseif v isa AbstractString && length(v) <= 500 && !any(c -> c in "\t\n\r", v)
      print(out, s, "\tt\t", v, "\n")
    elseif v isa AbstractVecOrMat{<:Real} && !isempty(v)
      if length(v) > {{LIVE_LIMIT}}
        print(out, s, "\tbig\t", join(size(v), "×"), "\t", length(v), "\n")
      elseif all(isfinite, v)
        m = v isa AbstractVector ? reshape(v, :, 1) : v
        print(out, s, "\tm\t", join((join(Float64.(m[i, :]), " ") for i in axes(m, 1)), "; "), "\n")
      end
    end
  end
  print(String(take!(out)))
end;
