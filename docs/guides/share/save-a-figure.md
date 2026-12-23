# Save a figure

Use this to keep the figure shown as an SVG or PNG file.

## Steps

1. Show the figure in the **Figure** panel.
2. Press **Save the figure…** in the panel's head.
3. Choose where and the name. End it with `.svg` or `.png`.

## What you see when it worked

A notification says what was saved, for example *Saved main-figure-2.svg*.

> [!note] Screenshot placeholder: julix-save-a-figure-dialog
> **Shows:** the save dialog for a figure, with its default name.
> **State:** 02 Notebook run; Save the figure… pressed.
> **Label:** 1 the name `main-figure-2.svg`, 2 the format.
> **Crop:** the dialog. Light and dark.

## Variations

- **A JulixPlot figure** is drawn by JulixPlot as the script drew it, not with your pan or zoom. The session keeps the newest 20, up to 512 MB together, for SVG. An older one, or one from before a restart, saves as PNG.
- **A picture** saves as it came.
- **A name with no ending** gets the first format offered.
- **An example's figure** saves too; the dialog opens in your Documents folder.
- **In a browser** you type the whole path. In a shared hub the figure downloads.
- **From code:** `save("figure.svg", fig)`.

## If it doesn't work

- [Not saved as that format](../../reference/messages.md#julix.msg.figure-format-refused)
- [Only the newest figures save as SVG](../../reference/messages.md#julix.msg.figure-svg-not-kept)

## See also

- [Look at a figure](../see-results/look-at-a-figure.md)
