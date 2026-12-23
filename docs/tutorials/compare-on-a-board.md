# Fit a model and compare two tries on a Board

In this tutorial you stop a fit inside its loop, then keep two fits side by side on a Board. It takes about twenty minutes.

## What you need

A copy of the 02 Notebook example in a folder of yours: see [Getting started](../getting-started.md), steps 1 to 4.

## 1. Run the example

Open `main.jl` and press {kbd}`F5`. The **Workspace** lists `K̂` and `τ̂`, the fitted gain and time constant, and `rms`, the error of the fit.

## 2. Watch the fit work

Find the function `gauss_newton`. Put the cursor on the line `r = response(K, τ) .- h` and press {kbd}`F9`. Press {kbd}`Ctrl F5`.

The run stops at the breakpoint. In the **Debug** tab, add `K` and `τ` under **Watch**. Press {kbd}`F5` a few times and watch them settle. Press {kbd}`Shift F5` to stop, then remove the breakpoint with {kbd}`F9`.

## 3. Put the fit on a Board

Run the script again with {kbd}`F5`. In the **Workspace**, drag `K̂` out of the panel and drop it on the Board. Drag `rms` there too. From the **Figures** tab, drag the figure of the fit.

## 4. Keep this try

Press {kbd}`Alt B` to show the Board, and press the pin on the three cards.

## 5. Try fewer steps

Press {kbd}`Alt B` to go back. Change `steps = 10` to `steps = 1` in `gauss_newton` and press {kbd}`F5`. Drag `K̂`, `rms` and the new fit figure to the Board.

## What you have

The pinned cards show the ten-step fit and the live cards the one-step fit. Use **Arrange** to set them side by side.

> [!note] Screenshot placeholder: julix-compare-on-a-board-result
> **Shows:** a Board with pinned cards on one row and live cards on the next.
> **State:** after step 5.
> **Label:** 1 the pinned cards, 2 the live cards, 3 Arrange.
> **Crop:** whole window 1440x900. Light and dark.

## See also

- [Boards](../concepts/boards.md)
- [Debug a script](../guides/run/debug-a-script.md)
