# Fit a step response and compare two tries

In this tutorial you stop a fit inside its loop, then keep two fits side by side on a Board. It takes about twenty minutes.

## What you need

A copy of the 02 Notebook example in a folder of yours: see [Getting started](../getting-started.md), steps 1 to 4.

## 1. Run the example

Open `main.jl` and press {kbd}`F5`. The **Workspace** lists `K̂` and `τ̂`, the fitted gain and time constant (about 4.97 and 14.2), and `rms`, the error of the fit (about 0.0362).

## 2. Watch the fit work

Find the function `gauss_newton`. Put the cursor on the line `r = response(K, τ) .- h` and press {kbd}`F9`. Press {kbd}`Ctrl F5`.

The run stops at the breakpoint. In the **Debug** tab, add `K` and `τ` under **Watch**. Press {kbd}`F5` a few times: they move from the grid's values, 5.0 and 14.5, to the fit in the first step, and then barely change. Press {kbd}`Shift F5` to stop, then remove the breakpoint with {kbd}`F9`.

## 3. Put the fit on a Board

Run the script again with {kbd}`F5`. Then click in the cell that starts with `## The fit, as a figure` and press {kbd}`Ctrl Enter`, which draws the fit. In the **Workspace**, drag `K̂` out of the panel and drop it on the Board. Drag `rms` there too. From the **Figures** tab, drag the figure of the fit.

## 4. Keep this try

Press {kbd}`Alt B` to show the Board, and press the pin on the three cards.

## 5. Try the grid alone

Press {kbd}`Alt B` to go back. Change `steps = 10` to `steps = 0` in `gauss_newton`, so the fit is the coarse grid's, and press {kbd}`F5`. Run the fit's cell with {kbd}`Ctrl Enter` again. Drag `K̂`, `rms` and the new fit figure to the Board.

## What you have

The pinned cards show the refined fit (`K̂` about 4.97, `rms` about 0.0362) and the live cards the grid's (`K̂` 5.0, `rms` about 0.0386). Use **Arrange** to set them side by side.

> [!note] Picture: julix-compare-on-a-board-result
> **Shows:** the Board this tutorial ends with: two tries of a fit, each with its figure, its time constant and its error.
> **State:** the script `fit.jl` of this page, after the last section.
> **Labels:** 1 the pinned cards of the first try, 2 the live cards of the second.
> **Crop:** the Board.
> **Alt:** A Board with two rows of cards: a figure, a time constant and an error for each try.
> **Caption:** The finished Board: the first try pinned (1), the second one live (2).

## See also

- [Boards](../concepts/boards.md)
- [Debug a script](../guides/run/debug-a-script.md)
