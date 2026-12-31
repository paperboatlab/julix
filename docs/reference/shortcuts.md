# Keyboard shortcuts

Every key of Julix. The window has the same list: press {kbd}`Ctrl /` outside the script, or choose {menu}`Help > Keyboard shortcuts`.

## Commands with a key

```reference keys
```

## In the script

| Keys | What they do |
| --- | --- |
| {kbd}`Ctrl Space` | Opens the list of names that fit |
| {kbd}`Tab` | Takes the name that is offered, turns `\tau` into `τ`, or moves the line in |
| {kbd}`Shift Tab` | Moves the line out |
| {kbd}`Ctrl D` | Selects the word, and then its next match too |
| {kbd}`Ctrl Shift L` | Selects every match of the selected text |
| {kbd}`Ctrl Alt Up`, {kbd}`Ctrl Alt Down` | Puts another cursor in the line above, or below |
| {kbd}`Ctrl` and a click | Puts another cursor there |
| {kbd}`Alt L` | Selects the line |
| {kbd}`Alt Up`, {kbd}`Alt Down` | Moves the line up, or down |
| {kbd}`Shift Alt Up`, {kbd}`Shift Alt Down` | Copies the line above, or below |
| {kbd}`Ctrl Shift K` | Deletes the line |
| {kbd}`F3`, {kbd}`Shift F3` | Goes to the next match of what you search, or the one before |
| {kbd}`Ctrl Alt G` | Goes to the line whose number you type |
| {kbd}`Ctrl Home`, {kbd}`Ctrl End` | Goes to the first line, or the last |
| {kbd}`Esc` | Closes the list or the search, and goes back to one cursor |

With the [[reference/settings#editor|keys of Vim or Helix]], the script takes theirs. The keys that run your code and those of the debugger stay the same.

## In the REPL

| Keys | What they do |
| --- | --- |
| {kbd}`Enter` | Runs the line |
| {kbd}`Up`, {kbd}`Down` | Bring back what you typed before |
| {kbd}`Tab` | Completes a name, or turns `\tau` into `τ` |
| {kbd}`Ctrl C` | Interrupts what runs, while no text is selected |

## In a figure

These work in figures of JulixPlot with two axes. Click the plot first.

| Keys | What they do |
| --- | --- |
| {kbd}`C` | Shows two upright lines to measure between, or hides them |
| {kbd}`Z` | Zooms to the box that you drag next |
| {kbd}`G` | Shows or hides the grid |
| {kbd}`A` | Goes back to the view that the script drew |
| {kbd}`Esc` | Lets a marked point go |

In a plot with three axes, the arrow keys turn it, and {kbd}`+` and {kbd}`-` zoom. {kbd}`A` or {kbd}`Home` goes back to the view that the script drew, and {kbd}`G` shows or hides the grid.

## In a table of values

The table opens when you [[guides/see-results/inspect-a-variable|edit a variable]].

| Keys | What they do |
| --- | --- |
| The arrow keys, {kbd}`Tab`, {kbd}`Shift Tab` | Go to another cell |
| {kbd}`Enter`, {kbd}`F2` | Change the value in the cell |
| A digit, {kbd}`-` or {kbd}`.` | Begins a new value |
| {kbd}`Del` | Sets the value to 0 |
| {kbd}`Ctrl C`, {kbd}`Ctrl V` | Copies the value, and pastes rows from a spreadsheet |

## In Files, and on a Board

**Files** has the same keys in every Paperboat app: [the tree of files](pb:paperboat/reference/shortcuts#the-tree-of-files). On a Board, {kbd}`Tab` goes through the cards and their buttons, {kbd}`Del` takes a card off, and {kbd}`Ctrl Z` brings it back. After you press **Arrange**, the arrow keys move the card.

## One key in several places

A few keys do what fits the place where you are.

| Key | Where | What it does |
| --- | --- | --- |
| {kbd}`Ctrl /` | In the script | Turns lines into comments, or back |
| | Elsewhere | Shows the list of keys |
| {kbd}`F5` | At most times | Runs the script |
| | While a debug run waits | Goes on to the next breakpoint |
| {kbd}`F1` | In the script or the REPL | Opens [[reference/interface#help\|Julia's docs]] |
| | In a panel or a dialog | Opens [[reference/interface#julix-docs\|Julix's docs]] at its section |
| | In no panel | Opens Julix's docs at the page you left, or closes them |
| {kbd}`Ctrl Z` | In the script | Takes back what you typed |
| | In **Files** | Takes back the last move, new name or deletion |
| {kbd}`Del` | In **Files** | Moves the file to the trash |
| | In **Figures** | Deletes the figure |

## Tips

- In a browser, {kbd}`Ctrl W`, {kbd}`Ctrl N` and a few others belong to the browser. A Paperboat window has them all.
- A desktop can keep keys for itself. GNOME keeps {kbd}`Ctrl Alt Up` and {kbd}`Ctrl Alt Down` for its workspaces. Hold {kbd}`Ctrl` and click in the script instead, and you get another cursor.
- In an example, the keys that move, select, search and copy work. A key that would change the text says that the file is read-only.
- The commands for screenshots have no key. Press {kbd}`Ctrl K` and type `screenshot`.

## See also

- **Topics:** [[guides/write/edit-a-script|Edit a script]], [[guides/run/run-code|Run a script, a cell or a line]], [[guides/run/debug-a-script|Debug a script]]
- **Reference:** [[reference/commands|Commands]], [Keyboard shortcuts of every app](pb:paperboat/reference/shortcuts)
