# Tutorials and examples

Worked tutorials to type along with, and finished examples to open, run and change.

A tutorial starts from an empty folder and ends with the result in its picture. Each takes 10 to 20 minutes. Do [[getting-started|Getting started with Julix]] first: they build on what you learn there.

## Tutorials

```toctree hidden
[[tutorials/compare-on-a-board]]
[[tutorials/find-a-wrong-value]]
[[tutorials/measured-signal]]
[[tutorials/simulate-and-save]]
[[tutorials/balance-a-cart-pole]]
```

| | ![The way of a ship that turns around, as points, with one line that has a hook in it and one that follows the points](../shots/julix-find-a-wrong-value-result-light.webp) | ![A measured level with false readings and the clean line through it](../shots/julix-measured-signal-result-light.webp) |
| --- | --- | --- |
| **[[tutorials/compare-on-a-board\|Fit a step response and compare two tries]]** | **[[tutorials/find-a-wrong-value\|Find a wrong value]]** | **[[tutorials/measured-signal\|Clean a measured signal]]** |
| Fit a model to a measurement, and keep two tries side by side on a Board. | Stop a script where a value goes wrong, and watch how it gets there. | Read a signal from a CSV file, take out what is wrong, and save it. |
| ![The angles of three poles that fall over](../shots/julix-simulate-and-save-result-light.webp) | ![A map of 180 pairs of gains, and the position of a cart before and after](../shots/julix-balance-a-cart-pole-result-light.webp) | |
| **[[tutorials/simulate-and-save\|Simulate a station and keep the results]]** | **[[tutorials/balance-a-cart-pole\|Balance a cart-pole from a script]]** | |
| Run a compiled model from a script, and save the run with what it was made from. | Try 180 pairs of gains on a model, and write the best pair into its flow. | |

## Examples

These scripts come with Julix. Press {kbd}`Ctrl K` and type the name of one to open it, then {kbd}`F5` to run it. An example is read-only; its **Copy to a folder…** button makes a copy to change. [[guides/organise/open-an-example|Open an example]] says more.

> [!note] Picture: julix-tutorials-numerics
> **Shows:** a script with values at the ends of its lines, and the REPL below.
> **State:** the example 01 Numerics, run with F5.
> **Crop:** 16:10, a cell of the script with values at the line ends, and some lines of the REPL.
> **Place:** table *Examples*, row 1, column 1.
> **Alt:** A script that computes with matrices, with the values of its lines.
> **Caption:** none, the table has the text.

> [!note] Picture: julix-tutorials-notebook
> **Shows:** a script in cells beside the figure it drew.
> **State:** the example 02 Notebook, run with F5; the figure of the fit shown.
> **Crop:** 16:10, some lines of the script and the Figure panel.
> **Place:** table *Examples*, row 1, column 2.
> **Alt:** A script in cells beside a figure of the fitted step response.
> **Caption:** none, the table has the text.

> [!note] Picture: julix-tutorials-julixplot
> **Shows:** a figure with several plots, one of them a surface.
> **State:** the example 03 JulixPlot, run with F5.
> **Crop:** 16:10, the plots in the Figure panel.
> **Place:** table *Examples*, row 1, column 3.
> **Alt:** A figure with line plots and a surface.
> **Caption:** none, the table has the text.

> [!note] Picture: julix-tutorials-swing-up
> **Shows:** the solution of the swing-up as a figure.
> **State:** the example 04 Cart-Pole Swing-Up, run with F5 (its first run installs CasADi, which takes some minutes).
> **Crop:** 16:10, the plots in the Figure panel.
> **Place:** table *Examples*, row 2, column 1.
> **Alt:** The position, the angle and the force of a cart-pole that swings up.
> **Caption:** none, the table has the text.

| **01 Numerics** | **02 Notebook** | **03 JulixPlot** |
| --- | --- | --- |
| Linear algebra and a damped pendulum, with Julia's standard library alone. | A notebook in ten cells: a step response, a model fitted to it, and figures. | A fit with its residual and its cost surface, in flat and 3D axes. |
| **04 Cart-Pole Swing-Up** | | |
| Optimal control with CasADi: the force that swings a pole up in two seconds. | | |

## Related information

- [[guides/organise/open-an-example|Open an example]]: where examples come from, and how to copy one
- [Tutorials and examples](pb:paperboat/tutorials/index) in the Paperboat guide: examples of every app, and work that crosses them
