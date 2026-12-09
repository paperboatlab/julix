:orphan:

Working on Julix's docs
=========================

For contributors: how Julix's docs stay right. The map of the code, with what each module owns and where to make a
change, is `ARCHITECTURE.md <https://github.com/paperboatlab/julix/blob/main/ARCHITECTURE.md>`_ in the repository.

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

Docs fixes after a release
--------------------------

The site's default docs come from the ``release`` branch: the latest release tag, plus docs fixes for it. A fix for the
released version is a pull request against ``release``, and lands on ``main`` too. Docs for what is on ``main`` but not
released stay on ``main``, and no code goes on ``release``. At each release, ``release`` moves to the new tag. The
routine is in the site's `Release branches
<https://github.com/paperboatlab/paperboatlab.github.io#release-branches-docs-fixes-after-a-release>`_.
