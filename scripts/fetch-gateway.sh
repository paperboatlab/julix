#!/usr/bin/env bash
# usage: scripts/fetch-gateway.sh <new or empty dir> : what test/gateway.test.ts needs beside this checkout (npm run build first; git, gh, julia on PATH)
# Into <dir>: Paperboat's gateway (apps/share, built at the commit below), the paperboat and paperboatd of the release
# below, and the Julia packages of test/gateway/Project.toml. Into the sandbox, as apps: this checkout's Julix, and the Malachite and
# Simplicial releases below. Then:
# JULIX_SHARE_GATEWAY=<dir>/paperboat/apps/share/dist/main.mjs JULIX_SHARE_PACKAGES=<dir>/julia \
#   PAPERBOATD=<dir>/pb/usr/bin/paperboatd PAPERBOAT_BIN=<dir>/pb/usr/bin/paperboat scripts/sandbox.sh -- node --test test/gateway.test.ts
set -euo pipefail
# One place to raise them, as fetch-handoff.sh's. The gateway the tests need is in no Paperboat release yet: main at a
# commit, a release's tag once one has it.
PAPERBOAT_GATEWAY=${PAPERBOAT_GATEWAY:-9cfcd67dacc0c6f138e8b16154fcff9096512953}  # paperboat#785
# newer than fetch-handoff.sh's: with its CLI a shared hub's Simplicial page has no hub control
PAPERBOAT_VERSION=${PAPERBOAT_VERSION:-v0.12.1}
MALACHITE_VERSION=${MALACHITE_VERSION:-v0.15.3}
SIMPLICIAL_VERSION=${SIMPLICIAL_VERSION:-v0.12.2}  # newer than fetch-handoff.sh's: the share needs its hub sign-in
[ $# -eq 1 ] || { sed -n 2p "$0" >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd -P)
dir=$(mkdir -p "$1" && cd "$1" && pwd -P)
[ -z "$(ls -A "$dir")" ] || { echo "fetch-gateway.sh: $dir is not empty" >&2; exit 2; }  # nothing of yours is written over
mkdir -p "$dir"/{malachite,julix,julia/env}

PAPERBOAT_VERSION=$PAPERBOAT_VERSION SIMPLICIAL_VERSION=$SIMPLICIAL_VERSION "$here/fetch-handoff.sh" "$dir"

tarball=malachite-${MALACHITE_VERSION#v}.tar.gz
gh release download "$MALACHITE_VERSION" -R paperboatlab/malachite -p "$tarball" --dir "$dir" --clobber
tar xzf "$dir/$tarball" -C "$dir/malachite" --strip-components 1

tarball=$("$here/pack.sh" "$dir/pack")
tar xzf "$tarball" -C "$dir/julix" --strip-components 1

# the gateway, as Paperboat's own tests build it
git init -q "$dir/paperboat"
git -C "$dir/paperboat" fetch -q --depth 1 https://github.com/paperboatlab/paperboat.git "$PAPERBOAT_GATEWAY"
git -C "$dir/paperboat" checkout -q FETCH_HEAD
(cd "$dir/paperboat" && npm ci -w @paperboat/share && npm run build -w @paperboat/share)

# in a sandbox: its HOME has no ~/.julia whose packages would be used and left out of <dir>/julia
cp "$here/../test/gateway/Project.toml" "$dir/julia/env/"
"$here/sandbox.sh" -- env JULIA_DEPOT_PATH="$dir/julia:" julia --startup-file=no --project="$dir/julia/env" \
  -e 'using Pkg; Pkg.instantiate(); Pkg.precompile()'
rm -rf "$dir"/julia/{registries,clones,logs}  # the test copies the depot into its hub: packages and their caches only

"$here/sandbox.sh" -- sh -c 'rm -rf "$PAPERBOAT_HOME/apps" && mkdir -p "$PAPERBOAT_HOME/apps" &&
  cp -R "$1/julix" "$1/malachite" "$1/simplicial" "$PAPERBOAT_HOME/apps/"' sh "$dir"
