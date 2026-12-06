The Julia session
=================

Julix holds one Julia session per folder, on a lease from ``paperboatd``: the runtime runs in a
container and pulls its image the first time. Run without the Launcher, Julix finds ``paperboatd`` on
``PATH`` (the ``paperboat-cli`` package) or at ``$PAPERBOATD``.

A package installed while Julix is open
---------------------------------------

A Julia package installed anywhere (Paperboat Launcher › **Packages**, ``paperboat package install`` in a
terminal, another app) is ready in the running session, with no restart: ``using`` finds it, and the
editor's and the console's completions know it. A notification says so, for example *ControlSystems
1.10.2 is ready · from control 0.3.1*. An update is different: Julia keeps a package it already loaded,
so the new version takes effect after a session restart, and the notification offers **Restart session**
(*ControlSystems updated to 1.10.2 · takes effect after a session restart*). A package removed stays loaded
in a session that already used it, until the session restarts. A package Julix installs says *from Julix* in the Launcher's notifications.

.. note:: Not written yet: restarting the session, what survives a restart.
