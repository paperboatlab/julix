# Examples

An example is a folder of scripts that comes with Julix or with a package. Julix opens it where it is, read-only.

## What it is

Paperboat lists the examples of every app. Julix's come with it; packages can bring more. Opening one opens its folder where it lies, in a new window, with a line that says it is read-only and offers a copy.

## Why it works this way

An example is the same for everyone and an update replaces it. Running it in place shows what it does with nothing to set up. Changing it needs a copy that is yours, which updates leave alone.

## What it means in practice

- **Nothing changes in it:** no typing, new files, rename, trash or save. With Vim or Helix keys, motions, visual mode, search, copy and scrolling still work; a key that would change the text does nothing and says *Read-only: save a copy to edit*.
- **Running writes nothing into it:** it runs in a copy in Julia's temporary folder, and its figures are kept outside. Code that writes into the example by its full path fails.
- **Figures still save**, to your Documents folder by default.
- **Save as…** saves a copy of a script somewhere else.
- **It is not remembered** in the recent list, and an example hub is not listed with your hubs.

## See also

- [Open an example](../guides/organise/open-an-example.md)
