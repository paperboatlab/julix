#!/usr/bin/env bash
# usage: scripts/pack.sh <out dir> : packs the built app (npm run build first) as <out dir>/julix-<version>.tar.gz,
# the asset `paperboat app install julix` unpacks (one top folder: bin/, server/, dist/, ...), and prints its path.
# The server imports node: builtins and the kit's node-only trash-server (FolderTrash, julix#121): the tarball
# ships that one kit module, and a server import of a package it lacks fails here (Malachite 0.2.0's server didn't
# start: malachite#257).
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(realpath -m "$1")
v=$(node -p 'require("./package.json").version')
top=$out/julix-$v
rm -rf "$top" "$top.tar.gz"
mkdir -p "$top"
cp -r bin server dist package.json LICENSE README.md "$top/"
cp node_modules/@paperboatlab/ui/src/marks/julix/icon.png "$top/icon.png"  # the desktop entry's icon (paperboat app install)
kit=$top/node_modules/@paperboatlab/ui
mkdir -p "$kit/src"
cp node_modules/@paperboatlab/ui/{package.json,LICENSE} "$kit/"
cp node_modules/@paperboatlab/ui/src/trash-server.{js,d.ts} "$kit/src/"
for m in $(grep -hE '^(import|export|\}).* from "[^"]+";?$|import\("[^"]+"\)' server/*.ts | grep -oE '"[^"]+"' | tr -d '"' | grep -v -e '^node:' -e '^\.' | sort -u); do
  (cd "$top/server" && node --input-type=module -e "await import('$m')") >&2 || { echo "pack.sh: the server imports $m, which the tarball lacks" >&2; exit 1; }
done
tar -czf "$top.tar.gz" -C "$out" "julix-$v"
rm -rf "$top"
echo "$top.tar.gz"
