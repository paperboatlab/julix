Use a Julia package
===================

Add a package from Julia's General registry, or from a Paperboat package, and use it in your scripts.

1. Open the Paperboat Launcher's **Packages** page, or **Runtimes › julia › Packages**, and add the package. In a
   terminal: ``paperboat package add julia <name>``.
2. In a script, write ``using <Name>`` and run it.

A notification in Julix says the package is ready, for example *ControlSystems 1.10.2 is ready · from control
0.3.1*. There is no restart: ``using`` finds it in the open session, and the editor's and the console's completions
know it. A package installed for you is there in every folder.

Variations
----------

- **An update** takes effect after a session restart: Julia keeps the version it already loaded. The notification
  says so and offers **Restart session**.
- **A removed package** stays loaded in a session that already used it, until the session restarts.
- **A folder whose** ``Manifest.toml`` **lists packages** gets them before its first session, at the versions it
  records.
- **JulixPlot**, Julix's figures, comes with Julix: before a folder's first session Julix installs the ``julixplot``
  package for you, once, when your package indexes have it. Otherwise it adds JulixPlot to the folder's project. To
  install it yourself, from its repository at a release (Paperboat 0.5.0 or later)::

     paperboat package add julia https://github.com/paperboatlab/JulixPlot.jl@v0.2.0

Julix has no package manager of its own: **Kernel › Julia packages…** is greyed and says where packages are
managed, and **Kernel › Manage runtimes…** opens the Launcher's **Runtimes** page.

If it doesn't work
------------------

- *Julia's package manager stopped*: :pb:`what it means and what to do <julix/reference/messages#julix-msg-package-manager-stopped>`.
- Installing, adding and removing packages: :pb:`Install a package <paperboat/guides/install-a-package>` in Paperboat's docs.
