#!/usr/bin/env bash
# usage: scripts/fetch-handoff.sh <dir> : the newest paperboat (its rpm, unpacked: rpm2cpio and cpio) and Simplicial (its tarball) into <dir>,
# for test/handoff.test.ts: PAPERBOATD=<dir>/pb/usr/bin/paperboatd SIMPLICIAL_STATION=<dir>/simplicial/bin/paperboat-scratchpad
set -euo pipefail
[ $# -eq 1 ] || { sed -n 2p "$0" >&2; exit 2; }
dir=$(mkdir -p "$1" && cd "$1" && pwd -P)  # macOS's realpath has no -m
mkdir -p "$dir/pb" "$dir/simplicial"
newest() { gh release list -R "paperboatlab/$1" -L 1 --json tagName -q '.[0].tagName'; }
cd "$dir"
gh release download "$(newest paperboat)" -R paperboatlab/paperboat -p 'paperboat-cli-*.x86_64.rpm' --clobber
(cd pb && rpm2cpio ../paperboat-cli-*.x86_64.rpm | cpio -idmu --quiet)
gh release download "$(newest simplicial)" -R paperboatlab/simplicial -p 'simplicial-*.tar.gz' --clobber
tar xzf simplicial-*.tar.gz -C simplicial --strip-components 1
"$dir/pb/usr/bin/paperboatd" --version
[ -x "$dir/simplicial/bin/paperboat-scratchpad" ]
