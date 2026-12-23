# A single small read for the Workspace rows, without transferring their samples: a series' size, unit and span, and
# the series a flow run's To series blocks recorded.
let
  row(s) = (size=collect(size(s.value)), unit=s.unit, span=isempty(s.t) ? "" : string(first(s.t), "–", last(s.t), " s"))
  for (i, v) in enumerate(({{VARIABLES}},))
    T = typeof(v)
    jb = parentmodule(T)
    nameof(jb) === :JulixBase || continue
    if nameof(T) === :Series && hasproperty(v, :interpolation) && eltype(v.value) <: Union{Real, Missing}
      println(i, "\t", jb.JSON3.write(row(v)))
    elseif nameof(T) === :FlowRun && isdefined(jb, :recorded)
      recorded = [(name=name, row(s)...) for (name, s) in jb.recorded(v)]
      isempty(recorded) || println(i, "\t", jb.JSON3.write((recorded=recorded,)))
    end
  end
end;
