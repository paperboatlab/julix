# The JulixPlot this session loads, when it is older than {{NEEDS}}: its version, else nothing. Nothing too where there
# is none or it doesn't load: the line that follows says that itself, as it did. Asked before a line of Julix's own runs
# in it (server/session.ts drawMesh).
let id = Base.identify_package("JulixPlot")
  v = try
    id === nothing ? nothing : pkgversion(Base.require(id))
  catch
  end
  v !== nothing && v < v"{{NEEDS}}" && Base.print(v)
end;
