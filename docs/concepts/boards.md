# Boards

A Board is a page of cards that belongs to your folder. Each card shows one result: a figure, or the value of a variable. You choose the results once, and the Board shows them again after every run.

The panels of the window have everything about the last run. A Board has the few things you look at each time, such as the plot, the error and the time it took to settle.

## Live and pinned cards

A new card is **live**. It has nothing of its own: it shows the latest. The card of a figure follows its script. When you run `spring.jl` again, the card for its first figure shows the first figure of the new run. The card of a variable shows the value that the variable has in the [[concepts/folder-and-session|session]] now, whichever script set it.

A **pinned** card keeps one run. When you press the pin, Julix puts a copy of the figure or the value beside the Board. The card then stays as it is while you run the script again, restart Julia, or delete the figure itself.

![[diagrams/boards-1.diagram.svg]]

*One script, run twice. The pinned card keeps the first run, and the live card shows the latest.*

This is how two runs come to stand side by side: pin the card of the first, change the script, and run it again. [[guides/see-results/arrange-a-board|Arrange a Board and compare runs]] has an example.

A figure that you drew in the REPL has no script that can run again. Its card stays with that one figure.

## When a card turns grey

A live card can only show what is there. After you restart Julia, the variables are gone, so their cards turn grey and say why. The cards of figures stay, because figures are files. Run the script, and the grey cards fill again: you never have to build the Board a second time.

## Where a Board is kept

A Board is a small text file in the folder, such as `.julix/boards/board-1.toml`. In a [hub](pb:paperboat/concepts/hubs) it is in `.paperboat/julix/boards`. The copies that pinned cards keep are in a folder of the same name beside it. Three things follow:

- Whoever gets the whole folder gets the Boards too, with what is pinned on them. The live cards fill when that person runs the scripts.
- In a [[concepts/shared-hubs|shared hub]] everybody sees and changes the same Boards.
- The folder of an example can't be written to. Its Boards are kept in a temporary folder, which your system may clear. To keep one, copy the example first.

To give somebody only the numbers, save the Board as a [[guides/share/save-results|results file]].

## See also

- **Topics:** [[guides/see-results/build-a-board|Build a Board of results]], [[guides/see-results/arrange-a-board|Arrange a Board and compare runs]]
- **Tutorials:** [[tutorials/compare-on-a-board|Fit a step response and compare two tries]]
- **Reference:** [[reference/formats#board-files|File formats: Board files]], [[reference/interface#board|The Board]]
