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

| ![A Board with two plots side by side, each with two numbers below it](../shots/julix-compare-on-a-board-result-light.webp) | ![The way of a ship that turns around, as points, with one line that has a hook in it and one that follows the points](../shots/julix-find-a-wrong-value-result-light.webp) | ![A measured level with false readings and the clean line through it](../shots/julix-measured-signal-result-light.webp) |
| --- | --- | --- |
| **[[tutorials/compare-on-a-board\|Fit a step response and compare two tries]]** | **[[tutorials/find-a-wrong-value\|Find a wrong value]]** | **[[tutorials/measured-signal\|Clean a measured signal]]** |
| Fit a model to a measurement, and keep two tries side by side on a Board. | Stop a script where a value goes wrong, and watch how it gets there. | Read a signal from a CSV file, take out what is wrong, and save it. |
| ![The angles of three poles that fall over](../shots/julix-simulate-and-save-result-light.webp) | ![A map of 180 pairs of gains, and the position of a cart before and after](../shots/julix-balance-a-cart-pole-result-light.webp) | |
| **[[tutorials/simulate-and-save\|Simulate a station and keep the results]]** | **[[tutorials/balance-a-cart-pole\|Balance a cart-pole from a script]]** | |
| Run a compiled model from a script, and save the run with what it was made from. | Try 180 pairs of gains on a model, and write the best pair into its flow. | |

## Examples

These scripts come with Julix. Press {kbd}`Ctrl K` and type the name of one to open it, then {kbd}`F5` to run it. An example is read-only; its **Copy to a folder…** button makes a copy to change. [[guides/organise/open-an-example|Open an example]] says more.

| ![A script that computes with matrices, with the values of its lines.](../shots/julix-tutorials-numerics-light.webp) | ![A script in cells beside a figure of the fitted step response.](../shots/julix-tutorials-notebook-light.webp) | ![A figure with line plots and a surface.](../shots/julix-tutorials-julixplot-light.webp) |
| --- | --- | --- |
| **01 Numerics** | **02 Notebook** | **03 JulixPlot** |
| Linear algebra and a damped pendulum, with Julia's standard library alone. | A notebook in ten cells: a step response, a model fitted to it, and figures. | A fit with its residual and its cost surface, in flat and 3D axes. |
| ![The position, the angle and the force of a cart-pole that swings up.](../shots/julix-tutorials-swing-up-light.webp) | | |
| **04 Cart-Pole Swing-Up** | | |
| Optimal control with CasADi: the force that swings a pole up in two seconds. | | |

## Related information

- [[guides/organise/open-an-example|Open an example]]: where examples come from, and how to copy one
- [Tutorials and examples](pb:paperboat/tutorials/index) in the Paperboat guide: examples of every app, and work that crosses them
