# A single small read for the Workspace rows, without transferring their samples: a series' size, unit and span, the
# series a flow run's To series blocks recorded, and which file of the folder results were loaded from.
let
  row(s) = (size=collect(size(s.value)), unit=s.unit, span=isempty(s.t) ? "" : string(first(s.t), "–", last(s.t), " s"))
  same(a, b) = isfile(b) && filesize(a) == filesize(b) <= 2^25 && read(a) == read(b)
  # `file` by its path in the project, "/" between its parts; none when it isn't there. An example's session works in a
  # copy of it: there it is the example's file while the two are the same
  function in_project(file)
    ispath(file) || return nothing
    at, project = realpath(file), realpath(ENV["PAPERBOAT_PROJECT"])
    path_in(root) = startswith(at, joinpath(root, "")) ? splitpath(relpath(at, root)) : nothing
    parts = path_in(project)
    if parts === nothing && haskey(ENV, "JULIX_SCRATCH")
      parts = path_in(realpath(ENV["JULIX_SCRATCH"]))
      parts === nothing || same(at, joinpath(project, parts...)) || return nothing
    end
    parts === nothing ? nothing : join(parts, '/')
  end
  for (i, v) in enumerate(({{VARIABLES}},))
    T = typeof(v)
    jb = parentmodule(T)
    nameof(jb) === :JulixBase || continue
    if nameof(T) === :Series && hasproperty(v, :interpolation) && eltype(v.value) <: Union{Real, Missing}
      println(i, "\t", jb.JSON3.write(row(v)))
    elseif nameof(T) === :FlowRun && isdefined(jb, :recorded)
      recorded = [(name=name, row(s)...) for (name, s) in jb.recorded(v)]
      isempty(recorded) || println(i, "\t", jb.JSON3.write((recorded=recorded,)))
    elseif nameof(T) === :Results && hasproperty(v.container, :path)
      results = in_project(v.container.path)
      results === nothing || println(i, "\t", jb.JSON3.write((results=results,)))
    end
  end
end;
