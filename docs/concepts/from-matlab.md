# Julix for MATLAB users

If you know MATLAB, you know most of Julix already: scripts in sections, a workspace, a command line, figures and a debugger. The language is Julia, which looks familiar and does some things differently. This page says what is called what, and which differences you meet on the first day.

## The same script in both

This script draws how a tank fills, and prints the highest level. In MATLAB:

```matlab
%% Level of a tank after the valve opens
K = 4.97; tau = 14.2;
t = 0:0.5:60;
h = K * (1 - exp(-t / tau));

plot(t, h), xlabel('t (s)'), ylabel('h (cm)')
[top, i] = max(h);
fprintf('%.2f cm after %.0f s\n', top, t(i))
```

And in Julix:

```julia
## Level of a tank after the valve opens
using JulixPlot, Printf
K = 4.97; tau = 14.2
t = 0:0.5:60
h = K * (1 .- exp.(-t / tau))

display(lines(t, h; axis = (xlabel = "t (s)", ylabel = "h (cm)")))
top, i = findmax(h)
@printf("%.2f cm after %.0f s\n", top, t[i])
```

```text
4.90 cm after 60 s
```

Four things changed. The packages that the script uses are named at the top. A dot stands where a function or a sum works on each element of a vector. `t[i]` has square brackets, because round ones call a function. And `findmax` gives the largest value with its place, while `maximum` gives the value alone.

## What it is called here

| In MATLAB | In Julix |
| --- | --- |
| Section, `%%` | [[concepts/cells-and-runs\|Cell]], `##` |
| Command Window | [[guides/run/use-the-repl\|REPL]] |
| Workspace and Variables editor | [[guides/see-results/inspect-a-variable\|Workspace]], where a click opens a variable |
| Figure windows | The **Figure** panel, with [[guides/see-results/look-at-a-figure\|all figures in a list]] |
| Current folder | [[guides/organise/manage-files\|Files]] |
| Live script | A note with cells in [Malachite](pb:malachite/guides/run/run-cells) |
| Toolbox | [[guides/run/use-a-package\|Package]] |
| `timeseries` | [[concepts/time-series\|Series]] |
| `save` and `load` | [[guides/share/save-results\|save_results and load_results]], with `.pbr` files |
| Simulink model | A flow in [Simplicial](pb:simplicial/concepts/from-simulink) |
| `sim` | [[reference/functions/simulate-flow\|simulate]] |
| `linmod` | [[reference/functions/linearize\|linearize]] |
| `clear`, `clc` | [[reference/functions/clear-clc\|clear() and clc()]] |
| `doc sin` | {kbd}`F1` in the script, then type `sin` |

Most keys for running and debugging are the same, among them {kbd}`F5`, {kbd}`Ctrl Enter`, {kbd}`F10`, {kbd}`F11` and {kbd}`Shift F5`. Two are not: {kbd}`F9` sets a breakpoint, and {kbd}`Shift Enter` runs the selection or the line.

## How it is written

| In MATLAB | In Julia |
| --- | --- |
| `% note` | `# note` |
| `'text'` | `"text"`; `'a'` is one letter |
| `A(2, 1)`, `A(end, :)` | `A[2, 1]`, `A[end, :]` |
| `sin(t)` for a vector `t` | `sin.(t)` |
| `t + 1`, `t .^ 2` | `t .+ 1`, `t .^ 2` |
| `~done`, `a ~= b` | `!done`, `a != b` |
| `numel(A)` | `length(A)` |
| `zeros(3)` | `zeros(3, 3)`; `zeros(3)` is a vector |
| `x(end+1) = 5` | `push!(x, 5)` |
| `find(x > 3)` | `findall(x .> 3)` |
| `max(x)`, `max(a, b)` | `maximum(x)`, `max(a, b)` |
| `disp(x)` | `println(x)` |
| `@(x) x^2` | `x -> x^2` |

`A * B`, `A \ b` and `A'` mean the same in both. The first element has the index 1, and `x[x .> 3]` picks the elements above 3. A function can stand anywhere in the script before the line that first calls it.

A line needs no semicolon to stay quiet. The REPL shows the last value of a run and what you print, and nothing else.

## What can surprise you

**A missing dot is an error.** `[1, 2, 3] + 1` stops with *MethodError: no method matching +(::Vector{Int64}, ::Int64)*. The next line of the message has the cure: *use broadcasting with dot syntax: array .+ scalar*.

**Two names can mean one array.** An assignment gives the array another name. It doesn't copy it:

```julia
a = [1, 2, 3]
b = a
b[1] = 10
a
```

```text
3-element Vector{Int64}:
 10
  2
  3
```

Write `b = copy(a)` for an array of its own. For the same reason a function can change an array that you pass to it. Julia's functions that do so end in `!`, as `push!` does.

**Whole numbers stay whole.** `5` is a 64-bit integer, and `5.0` a floating-point number. `5 / 2` is 2.5 as you expect, but a large power runs over:

```julia
10^19, 10.0^19
```

```text
(-8446744073709551616, 1.0e19)
```

**A condition is true or false.** `if 1` is an error, and so is `if x > 0` when `x` is a vector. Write `if any(x .> 0)`.

**A vector isn't a matrix.** `[1, 2, 3]` is a vector, and `[1 2 3]` is a matrix with one row. `lines(t, h)` wants vectors. `vec(A)` makes one from a matrix.

## Where the functions are

Julia keeps many functions in packages. The first two come with Julia. The others you [[guides/run/use-a-package|add once]].

| In MATLAB | In Julia |
| --- | --- |
| `mean`, `std`, `median` | `using Statistics`, the same names |
| `eig`, `norm`, `rank` | `using LinearAlgebra`: `eigen`, `norm`, `rank` |
| `ode45` | the package OrdinaryDiffEq |
| `fzero` | `find_zero` of the package Roots |
| `fminsearch` | `optimize` of the package Optim |
| `quadprog`, `linprog`, `fmincon` | the same names, in the package JulixOptim |
| `readtable` | the packages CSV and DataFrames |
| `load data.mat` | `vars = matread("data.mat")` of the package MAT, then `vars["h"]` |

A row vector from a `.mat` file arrives as a matrix with one row, so write `vec(vars["h"])`.

JulixOptim is part of the Paperboat package `optimization`, which one command installs: `paperboat package install optimization`. `fmincon` takes the function and its constraints as text, with `x(1)` and `x(2)` as in MATLAB. This finds the radius and the height of the can that holds 330 cm³ and needs the least metal:

```julia
using JulixOptim
can = fmincon("2*pi*x(1)^2 + 2*pi*x(1)*x(2)", [3, 10];
    lb = [0.1, 0.1], nonlcon = (ceq = ["pi*x(1)^2*x(2) - 330"],))
round.(can.x; digits = 2)
```

```text
2-element Vector{Float64}:
 3.74
 7.49
```

The best can is as high as it is wide.

## See also

- **Topics:** [[guides/run/debug-a-script|Debug a script]], [[guides/see-results/draw-a-figure|Draw a figure]]
- **Concepts:** [Simplicial for Simulink users](pb:simplicial/concepts/from-simulink)
- **Tutorials:** [[getting-started|Getting started with Julix]]
- **Reference:** [[reference/shortcuts|Keyboard shortcuts]], [[reference/functions/index|Functions]]
