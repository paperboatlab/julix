# Which of the packages a script names this session could load: Base.find_package finds one without loading it.
# {{NAMES}}: the names, as Julia string literals.
for n in [{{NAMES}}]
  Base.find_package(n) === nothing || Base.println(n)
end
Base.println("JULIX-DONE");
