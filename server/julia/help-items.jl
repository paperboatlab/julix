# Help (F1): names that match in the session and the modules it loaded, a line each: module<TAB>name<TAB>kind.
# {{QUERY}}: what was typed, a Julia string literal.
let q = lowercase({{QUERY}}), n = 0, mods = unique!([@__MODULE__, Base, Core, values(Base.loaded_modules)...])
  hits = Tuple{Int, String, String, String}[]
  for m in mods
    # A person's own functions and types aren't exported: the session's module is read whole, but for its variables.
    own = m === @__MODULE__
    for s in names(m; all = own)
      t = string(s)
      (occursin(q, lowercase(t)) && isdefined(m, s) && !startswith(t, "#")) || continue
      v = getfield(m, s)
      kind = v isa Module ? "module" : v isa Function ? "function" : v isa Type ? "type" : "value"
      own && (kind == "value" || s in (:eval, :include)) && continue
      push!(hits, (startswith(lowercase(t), q) ? (length(t) == length(q) ? 0 : 1) : 2, string(nameof(m)), t, kind))
    end
  end
  for (_, m, t, kind) in first(sort!(unique!(hits)), 60)
    println(m, "\t", t, "\t", kind)
  end
end;
