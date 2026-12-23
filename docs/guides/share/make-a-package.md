# Make a package

Use this to turn `.jl` files into a Julia package that you can load with `using`.

## Steps

1. Choose the files in **Files** with {kbd}`Ctrl` click or {kbd}`Shift` click.
2. Right-click one and choose **Make a package from these…**.
3. Check what each file becomes, the package's **Name**, **Licence** and **Where**. Leave **Install it for me now** on.
4. Press **Make package**.

## What you see when it worked

A notification says the package was made and installed, with **Show in Packages** and **Save as .pbpkg…**.

> [!note] Picture: julix-make-a-package-dialog
> **Shows:** the dialog **Make a package** for two scripts.
> **State:** the folder `tank` with the files `response.jl` and `fit.jl` of this page; both chosen in Files with Ctrl click; the menu's **Make a package from these…** chosen; the name `tank-models` typed.
> **Labels:** 1 the files and what each becomes, 2 Name, 3 Licence, 4 where the package goes, 5 Install it for me now.
> **Crop:** the dialog.
> **Alt:** The dialog Make a package with two scripts, a name and a licence.
> **Caption:** **Make a package** for two scripts: 1 says what each file becomes.

## Variations

- **What it makes:** a package whose module name capitalises each part, so `my-tools` is `MyTools`. It includes your files in their names' order and exports their top-level functions. Name them so that a file that uses another's function comes after it.
- {kbd}`Ctrl K` has the command too.
- **In a hub** it goes into the hub's `packages/<name>`; otherwise into a folder you choose.
- Files are copied, not moved. Folders are left out: choose the files in them.

The dialog is the same in every app: [Make a package](pb:paperboat/guides/packages/make).

## If it doesn't work

- **The menu entry is greyed:** no files are chosen.
- **The install is refused:** every package your files `using` must be installed. The notification names what is missing. The package stays where it was made, marked as not installed.

## See also

- [Use a Julia package](../run/use-a-package.md)
