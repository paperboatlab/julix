#!/usr/bin/env bash
# usage: scripts/fetch-handoff.sh <dir> : paperboat (its rpm, unpacked: rpm2cpio and cpio) and Simplicial (its tarball), the releases releases.sh pins, into <dir>,
# for test/handoff.test.ts: PAPERBOATD=<dir>/pb/usr/bin/paperboatd SIMPLICIAL_STATION=<dir>/simplicial/bin/paperboat-scratchpad
# and test/example.test.ts: PAPERBOATD, PAPERBOAT_BIN=<dir>/pb/usr/bin/paperboat
# On macOS (julix#143): paperboat's pkg (unpacked with pkgutil, its usr/local in <dir>/pb/usr: the same paths), and
# Simplicial's <version>-darwin-<cpu> tarball when the release has one (paperboat#415); without it, no station: the
# handoff test skips and says so.
set -euo pipefail
[ $# -eq 1 ] || { sed -n 2p "$0" >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd -P)
. "$here/releases.sh"
dir=$(mkdir -p "$1" && cd "$1" && pwd -P)  # macOS's realpath has no -m
mkdir -p "$dir/pb" "$dir/simplicial"
cd "$dir"
# a release names each machine's tarball <app>-<version>-<os>-<cpu>.tar.gz, Linux x86_64's plainly <app>-<version>.tar.gz
# (paperboat#605)
if [ "$(uname)" = Darwin ]; then
  gh release download "$PAPERBOAT_VERSION" -R paperboatlab/paperboat -p 'paperboat-*-Darwin.pkg' --clobber
  rm -rf pkg && pkgutil --expand-full paperboat-*-Darwin.pkg pkg
  mkdir -p pb/usr && cp -R pkg/paperboat-*-cli.pkg/Payload/usr/local/. pb/usr/
  tarball=simplicial-${SIMPLICIAL_VERSION#v}-darwin-$(uname -m).tar.gz
else
  gh release download "$PAPERBOAT_VERSION" -R paperboatlab/paperboat -p 'paperboat-cli-*.x86_64.rpm' --clobber
  (cd pb && rpm2cpio ../paperboat-cli-*.x86_64.rpm | cpio -idmu --quiet)
  tarball=simplicial-${SIMPLICIAL_VERSION#v}.tar.gz
fi
assets=$(gh release view "$SIMPLICIAL_VERSION" -R paperboatlab/simplicial --json assets --jq '.assets[].name')
if grep -qxF "$tarball" <<< "$assets"; then
  gh release download "$SIMPLICIAL_VERSION" -R paperboatlab/simplicial -p "$tarball" --clobber
  tar xzf "$tarball" -C simplicial --strip-components 1
else
  echo "fetch-handoff.sh: simplicial $SIMPLICIAL_VERSION has no $tarball (paperboat#415): no station, test/handoff.test.ts skips" >&2
fi
# in a sandbox, like every paperboat binary here (sandbox.sh --: this checkout's own, or the one you are in)
got=$("$here/sandbox.sh" -- "$dir/pb/usr/bin/paperboatd" --version)
echo "$got"
[ "$got" = "paperboatd ${PAPERBOAT_VERSION#v}" ] || { echo "fetch-handoff.sh: wanted paperboatd ${PAPERBOAT_VERSION#v}, got: $got" >&2; exit 1; }
[ -x "$dir/simplicial/bin/paperboat-scratchpad" ] || [ "$(uname)" = Darwin ]
