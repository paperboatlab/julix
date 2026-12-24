# Simulate a station and keep the results

![The angles of three poles of half a metre, one metre and two metres that fall over](../shots/julix-simulate-and-save-result-light.webp)

*Three poles fall over, each from nearly upright. The longest takes twice as long as the shortest.*

A pole stands on a cart and falls over. You take this model from Simplicial as a **station**, a compiled model in one file, and run it from a script. You find out how the length of the pole changes the fall, and save a run together with what it was made from. This takes about fifteen minutes.

## Before you start

- [[guides/run/install-julixbase|Install JulixBase]], the package that runs stations, once.
- The model is an example of [Simplicial](pb:simplicial/index), so Simplicial has to be installed. Paperboat compiles the model in a container, and needs Podman or Docker for it.

## Get the station

Type this in a terminal. It makes a folder, copies the example into it, and packs the example into one file:

```sh
mkdir cart-pole
cd cart-pole
paperboat example copy simplicial/02-cart-pole-cpp --to .
paperboat pack 02-cart-pole-cpp --out cart-pole.pst
```

The last command compiles the model, which takes about a minute. The first time, it downloads the compiler too.

## Load it

In Julix, open the folder `cart-pole` with {menu}`File > Open folder…`. Make a script `run.jl`, and start it with this [[concepts/cells-and-runs|cell]]:

```julia
## The station
using JulixBase, JulixPlot
st = Station("cart-pole.pst")
```

Press {kbd}`Ctrl Enter`. The first time, Julix needs some seconds to prepare the station for your computer. Then the REPL lists what it has:

```text
StationSystem("cart-pole" of 02-cart-pole-cpp: 4 states, 1 inputs, 4 outputs, ode)
  states: x1, x2, x3, x4
  inputs: force [N]
  outputs: x [m], v [m/s], theta [rad], omega [rad/s]
  parameters: cart_mass [kg], pole_mass [kg], pole_length [m], max_force [N], x0 [m], theta0 [rad]
```

The input is a force that pushes the cart. The outputs are the position and the speed of the cart, the angle of the pole from upright, and the speed of that angle.

## Let the pole fall

With no force on the cart, nothing keeps the pole up:

```julia
## No force
r = simulate(st; u = 0.0, duration = 3)
lines(r)
```

![Four plots under each other: position, speed, angle and angular speed over three seconds](../shots/julix-simulate-and-save-fall-light.webp)

[[reference/functions/simulate|simulate]] runs the station for three seconds, and `lines` gives each output a plot. The pole starts 0.12 rad from upright, which is about 7°. A second later it swings through the bottom, at 3.14 rad, and then up on the other side until it nearly stands again. The cart has no brakes, so the pole pulls it to and fro by some centimetres.

## Compare poles of three lengths

The parameters have the values from the station's file, unless you give others in `p`. A loop tries three lengths:

```julia
## Three lengths
fig = Figure(size = (640, 400))
ax = Axis(fig[1, 1]; xlabel = "t (s)", ylabel = "angle from upright (°)")
for len in (0.5, 1, 2)
    fall = simulate(st; p = (pole_length = len,), u = 0.0, duration = 1.2, dt = 0.01)["theta"]
    lines!(ax, fall.t, rad2deg.(fall.value); label = "$len m")
end
hlines!(ax, [90]; color = :gray, linestyle = :dash)
axislegend(ax; position = :lt)
fig
```

This draws the figure at the top of the page. `["theta"]` takes one output out of the run, as a [[concepts/time-series|time series]] with the times `t` and the values `value`.

A pole lies flat where its line crosses the dashed one: after 0.6, 0.85 and 1.2 seconds. Four times the length takes twice the time. That is why a broom is easy to balance on your hand, and a pencil isn't.

## Keep the run

```julia
## Save
save_results("run.pbr", r; title = "A pole of 1 m falls")
```

`run.pbr` appears in **Files**. This is a results file: it holds the outputs with their units, and also which station they came from and the values of its parameters. A script that you write months later reads all of it back:

```julia
## Read it again
old = load_results("run.pbr")
for p in old.parameters
    p.kind == "prop" && println(p.name, " = ", p.value, " ", p.unit)
end
old["theta"]
```

```text
cart_mass = 1 kg
pole_mass = 0.1 kg
pole_length = 1 m
max_force = 25 N
x0 = 0 m
theta0 = 0.12 rad
Series(theta: 58 samples, rad, linear, 0–3 s)
```

The run was made with a pole of 1 m, and nobody had to write that down. In [Simplicial](pb:simplicial/index) a flow can play an output of this file, and [Malachite](pb:malachite/index) draws it in a note.

The next tutorial keeps the pole up: [[tutorials/balance-a-cart-pole|Balance a cart-pole from a script]].

## See also

- **Topics:** [[guides/run/simulate-a-station|Simulate a station]], [[guides/share/save-results|Save results]], [Pack a station](pb:simplicial/guides/share/pack-a-station)
- **Functions:** [[reference/functions/station|Station]], [[reference/functions/simulate|simulate (station)]], [[reference/functions/save-results|save_results]], [[reference/functions/load-results|load_results]]
- **Concepts:** [[concepts/stations-in-julia|Stations in Julia]]
