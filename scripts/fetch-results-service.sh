#!/usr/bin/env bash
# usage: scripts/fetch-results-service.sh <dir> : Paperboat's results service, paperboat-pbr, of the release releases.sh pins, into <dir>
# For the tests that write and read a .pbr as Julix does (test/pbrService.ts); prints its path for $GITHUB_ENV:
#   PBR_SERVICE=<dir>/usr/bin/paperboat-pbr
# Linux with dpkg-deb, as CI's; elsewhere name the installed paperboat's own.
set -euo pipefail
[ $# -eq 1 ] || { sed -n 2p "$0" >&2; exit 2; }
. "$(dirname "$0")/releases.sh"
dir=$(mkdir -p "$1" && cd "$1" && pwd -P)
gh release download "$PAPERBOAT_VERSION" -R paperboatlab/paperboat -p 'paperboat-cli_*_amd64.deb' -D "$dir" --clobber
dpkg-deb -x "$dir"/paperboat-cli_*_amd64.deb "$dir"
[ -x "$dir/usr/bin/paperboat-pbr" ] || { echo "fetch-results-service.sh: $PAPERBOAT_VERSION has no paperboat-pbr" >&2; exit 1; }
echo "PBR_SERVICE=$dir/usr/bin/paperboat-pbr"
