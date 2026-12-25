# Arrange a Board and compare runs

The cards of a [[guides/see-results/build-a-board|Board]] follow your script. To compare two runs, pin the card of the first one. It keeps what it shows, and a second card shows the next run beside it.

## Keep a run and compare it with the next

Take the script of the page [[guides/see-results/build-a-board|Build a Board of results]], with its figure and its two numbers on a Board. It has run with the damping `ζ = 0.2`.

1. Press {kbd}`Alt B` to see the Board, and point at the figure's card.
2. Press the pin in its corner. The card now says which run it keeps, by its time.
3. Do the same for `overshoot` and `settled`, and go back to the script with {kbd}`Alt B`.
4. Change the damping to `ζ = 0.5` and run the script.
5. Drag the new figure, `overshoot` and `settled` to the Board, each below or beside its pinned card.

![Two step responses side by side on a Board, the left one pinned, each with its two numbers below it.](../../shots/julix-arrange-a-board-compare-light.webp)

*Two values of the damping. The pinned cards (3) keep the first run, and the others (4) follow the script: 52.7 percent and 9.81 seconds became 16.3 percent and 4.04 seconds.*

Every further run changes only the cards that aren't pinned, so you can go on trying values against the first one. Press the pin again, and the card follows the script again.

## Set the size and the place

Press **Arrange** at the top of the Board. Now you can:

- drag a card to another cell. The other cards make room for it.
- choose its size (2): **S** is one cell, **M** two side by side, **L** two by two, and **XL** three by three.
- drag its lower right corner, for any size between them.

With the keyboard, press {kbd}`Tab` until the card is selected, and move it with the arrow keys. **Reset layout** puts all cards back in the order in which they came. **Done** (1) ends arranging.

## Show the plots of a figure apart

A figure with several plots makes one card. **Split into separate plots** in the card's **⋮** menu turns it into one card for each plot, each with its own size and place. A notification offers **Undo**.

## Give the Board to someone

**Save board as…** in the Board's **⋮** menu writes a results file, `.pbr`, with the numbers behind every card: the lines of the figures, the values of the variables, and the scripts they came from. **Export…** in the menu of one card writes that card alone. In a [[guides/share/share-a-hub|shared hub]] you give the file a name, and it goes into the hub. The page [[guides/share/save-results|Save results]] says what reads such a file.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The pin can't be pressed | The card has nothing to show now. Run the script first. |
| *The Board is narrower than its layout* | The window is too small for the six columns of a Board. Make it wider, and then arrange the cards. |
| A variable isn't added a second time | Its card on the Board isn't pinned yet, so it shows the new value already. Pin it before you run again. |

## See also

- **Topics:** [[guides/see-results/build-a-board|Build a Board of results]], [[guides/share/save-results|Save results]]
- **Concepts:** [[concepts/boards|Boards]]
- **Tutorials:** [[tutorials/compare-on-a-board|Fit a step response and compare two tries]]
