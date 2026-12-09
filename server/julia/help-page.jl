# Help (F1): a name's docstring as HTML. {{MODULE}} and {{NAME}}: Julia string literals.
let mods = unique!([@__MODULE__, Base, Core, values(Base.loaded_modules)...]), i = findfirst(m -> string(nameof(m)) == {{MODULE}}, mods)
  i === nothing || print(sprint(show, MIME"text/html"(), Base.Docs.doc(Base.Docs.Binding(mods[i], Symbol({{NAME}})))))
end;
