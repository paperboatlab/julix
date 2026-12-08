:orphan:

Julix's internals
=================

For contributors: how Julix is built, and how its docs stay right. The full map is ``ARCHITECTURE.md`` in the
repository.

The server and the page
-----------------------

Julix is an app server (Node, ``server/``) and a page (React on ``@paperboatlab/ui``, ``client/``). ``julix
[<folder>] [--port N]`` serves the page on 127.0.0.1, by default on port 30473, with a JSON API over the folder and
its session and Server-Sent Events for what changes. It answers only requests addressed to it from its own page.

The session
-----------

The server asks ``paperboatd`` (``paperboat-control/0``) for a session lease of the Julia runtime for the folder, and
speaks ``paperboat-runtime/0`` to it. The lease asks for the folder writable (``policy.writable_project``), so what a
script writes lands as the user; an example's lease asks for it read-only. Before the first session the folder's
packages are made ready in a short exec lease with the network; the session itself has none. The session is warmed
(JulixPlot loaded, a 2D and a 3D figure shown) before it says it is ready. Run without the Launcher, Julix finds
``paperboatd`` on ``PATH`` (the ``paperboat-cli`` package) or at ``$PAPERBOATD``.

Interrupt sends SIGINT through ``paperboatd``; a session that doesn't answer in 3 seconds restarts. A JulixPlot figure
is kept in the session (``Main.JulixKeep``, the newest 20 within 512 MB) so Save can draw it as SVG later.

Help ids and the docs export
----------------------------

Every panel, page and dialog has a help id (``client/help.ts``), every message an entry in the catalogue
(``shared/messages.ts``). ``npm run docs:export`` writes them, the keys, the commands and the settings to
``docs/export/``, which the docs build reads: :doc:`../reference/shortcuts`, :doc:`../reference/commands`,
:doc:`../reference/settings` and :doc:`../reference/messages` are generated from it, and the build fails when a help
id has no section. CI checks the export is current.

A section that documents a help id says so right after its title::

   Figure
   ------

   .. help-id:: julix.panel.figure

Screenshots
-----------

Each screenshot is a scene file in ``docs/shots/`` (``<name>.scene.toml``), replayed by Shots against the released
Julix on the released Paperboat, in a scratch Paperboat home: ``docs/shots/README.md`` says how. The images go to
``docs/_static/shots/`` as ``julix-<page>-<what>-light.webp`` and ``-dark.webp``.
