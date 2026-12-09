# What a session keeps of its JulixPlot figures, to save one as SVG (or PNG from JulixPlot itself) later.
# Run once, after the warm-up (server/session.ts KEEP). {{KEPT}}: how many copies; {{KEPT_BYTES}}: their bytes, together.
isdefined(Main, :JulixKeep) || Core.eval(Main, :(module JulixKeep
using Base64
const FIGURE = MIME"application/vnd.paperboat.figure+json"()
const LIMIT = {{KEPT}}
const BUDGET = {{KEPT_BYTES}}   # bytes, all copies together: the session has a memory limit (4g)
const KEPT = Tuple{Int, String, Any, Int}[]
const SEQ = Ref(0)
function plotlib(x)   # the JulixPlot module a figure's type is from (its own, or a module's inside it), else another
    m = parentmodule(typeof(x))
    while nameof(m) !== :JulixPlot && parentmodule(m) !== m
        m = parentmodule(m)
    end
    m
end
isfig(x) = nameof(plotlib(x)) === :JulixPlot && showable(FIGURE, x)
function keep(x)
    isfig(x) || return 0
    SEQ[] += 1
    try
        P = plotlib(x)
        fig = x isa P.FigureAxisPlot ? x.figure : x
        size = Base.summarysize(fig)
        size > BUDGET && return SEQ[]   # too large to keep a copy of: it saves as PNG
        push!(KEPT, (SEQ[], P.figure_id(fig), deepcopy(fig), size))
        while length(KEPT) > LIMIT || sum(k -> k[4], KEPT) > BUDGET
            popfirst!(KEPT)
        end
    catch
    end
    return SEQ[]
end
struct Keeper <: AbstractDisplay end
function Base.display(::Keeper, x)
    isfig(x) && keep(x)
    throw(MethodError(display, (x,)))   # shown by the display below it: the runtime's
end
function render(seq::Integer, id::AbstractString, format::Symbol)
    i = findfirst(k -> k[1] == seq && k[2] == id, KEPT)
    i === nothing || print(base64encode(plotlib(KEPT[i][3]).render(KEPT[i][3]; format = format)))
    nothing
end
end)); isdefined(Main.JulixKeep, :ON) || (Core.eval(Main.JulixKeep, :(const ON = true)); pushdisplay(Main.JulixKeep.Keeper())); nothing
