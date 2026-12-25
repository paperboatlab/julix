# Open an example

Julix comes with [[tutorials/index#examples|examples]]: finished scripts that you open, run, and take apart. An example can't be spoiled, because you work on it read-only until you make a copy.

## Run an example

1. Press {kbd}`Ctrl K` and type `example`.
2. Choose **Open example: 02 Notebook**. It opens in a window of its own.
3. Press {kbd}`F5`. The script fits a model to the level of a water tank, cell by cell, and draws the result.

> [!note] Picture: julix-open-an-example-banner
> **Shows:** an example open in place, with the line that says it is read-only.
> **State:** the example 02 Notebook opened from Ctrl K, and run.
> **Labels:** 1 the line, 2 its button that copies the example.
> **Crop:** the Script panel with the line above it.
> **Alt:** The script of an example below a line that says it is read-only.
> **Caption:** An example runs where it is. The button at the end of the line (2) makes a copy you can change.

Everything that doesn't change the example works as in a folder of your own: you run it and its cells, use the REPL, look at the variables, and put results on a Board. The script runs in a temporary copy, so the files it writes don't end up in the example.

You can't type in it, or add, rename or delete files.

## Make it your own

Press **Copy to a folder…** at the end of the line, and choose where the copy goes. When you came from a folder, the button names it, for example **Copy to ~/work**. The copy opens in its own window. It is an ordinary folder, and you change it as you like.

To keep only the script, use {menu}`File > Save as…`.

## Find more examples

The list also holds the examples of packages. The ones you have show the package's name beside them. The others stand below **Examples in packages to install**: choose one, and Julix says what the package adds before it installs it and opens the example.

The same from a terminal:

```sh
paperboat example list --app julix
paperboat example open julix/02-notebook
paperboat example copy julix/02-notebook --to ~/work
```

The folder that takes the copy, here `~/work`, has to be there already.

[Open an example](pb:paperboat/guides/packages/examples) in the Paperboat guide has more on the examples of all apps. In a shared hub, an example is copied into a new folder of the hub: see [[guides/share/share-a-hub|Work in a shared hub]].

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| No examples are listed | Julix asks the `paperboat` command for them, and it isn't there. Open Julix from the [Launcher](pb:paperboat/guides/launcher/index). |
| *Read-only: save a copy to edit* | You pressed a key that changes the text, with the Vim or Helix keys. Copy the example first. |
| Your changes are gone after an update | An update replaces an example, and never your copy of it. Look in the folder that you copied it to. |

## See also

- **Tutorials:** [[tutorials/index|Tutorials and examples]], [[getting-started|Getting started with Julix]]
- **Topics:** [[guides/organise/open-a-folder|Open a folder or a hub]]
