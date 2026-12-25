# How a results file of the folder is loaded as a variable of the session: the name it gets, a tab, and its path from the
# folder the Console is in. The name is the first of {{NAMES}} that Julia reads as one and that nothing has yet (a function
# such as `step` or `run` neither). {{FILE}}: its path in the folder, or in the copy an example's session works in.
let at = joinpath(get(ENV, "JULIX_SCRATCH", ENV["PAPERBOAT_PROJECT"]), {{FILE}}), names = ({{NAMES}},)
  free(name) = Meta.parse(name; raise=false) isa Symbol && !isdefined(@__MODULE__, Symbol(name))
  print(names[something(findfirst(free, names), 1)], "\t", relpath(at, pwd()))
end;
