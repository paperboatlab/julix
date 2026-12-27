#!/usr/bin/env bash
# usage: scripts/fetch-gateway.sh <new or empty dir> : what test/gateway.test.ts and test/hostWindow.test.ts need beside this checkout (npm run build first; git, gh, julia on PATH)
# Into <dir>: Paperboat's gateway (apps/share, built at its release's tag), the paperboat and paperboatd of that release,
# and the Julia packages of test/gateway/Project.toml. Into the sandbox, as apps: this checkout's Julix, and the Malachite
# and Simplicial releases. releases.sh pins them all. Then:
# JULIX_SHARE_GATEWAY=<dir>/paperboat/apps/share/dist/main.mjs JULIX_SHARE_PACKAGES=<dir>/julia \
#   PAPERBOATD=<dir>/pb/usr/bin/paperboatd PAPERBOAT_BIN=<dir>/pb/usr/bin/paperboat scripts/sandbox.sh -- node --test test/gateway.test.ts
set -euo pipefail
[ $# -eq 1 ] || { sed -n 2p "$0" >&2; exit 2; }
here=$(cd "$(dirname "$0")" && pwd -P)
. "$here/releases.sh"
dir=$(mkdir -p "$1" && cd "$1" && pwd -P)
[ -z "$(ls -A "$dir")" ] || { echo "fetch-gateway.sh: $dir is not empty" >&2; exit 2; }  # nothing of yours is written over
mkdir -p "$dir"/{malachite,julix,julia/env}

"$here/fetch-handoff.sh" "$dir"

tarball=malachite-${MALACHITE_VERSION#v}.tar.gz
gh release download "$MALACHITE_VERSION" -R paperboatlab/malachite -p "$tarball" --dir "$dir" --clobber
tar xzf "$dir/$tarball" -C "$dir/malachite" --strip-components 1

tarball=$("$here/pack.sh" "$dir/pack")
tar xzf "$tarball" -C "$dir/julix" --strip-components 1

# the gateway, as Paperboat's own tests build it
git init -q "$dir/paperboat"
git -C "$dir/paperboat" fetch -q --depth 1 https://github.com/paperboatlab/paperboat.git "refs/tags/$PAPERBOAT_VERSION"
git -C "$dir/paperboat" checkout -q FETCH_HEAD
(cd "$dir/paperboat" && npm ci -w @paperboat/share && npm run build -w @paperboat/share)

# in a sandbox: its HOME has no ~/.julia whose packages would be used and left out of <dir>/julia
cp "$here/../test/gateway/Project.toml" "$dir/julia/env/"
"$here/sandbox.sh" -- env JULIA_DEPOT_PATH="$dir/julia:" julia --startup-file=no --project="$dir/julia/env" \
  -e 'using Pkg; Pkg.instantiate(); Pkg.precompile()'
rm -rf "$dir"/julia/{registries,clones,logs}  # the test copies the depot into its hub: packages and their caches only

"$here/sandbox.sh" -- sh -c 'rm -rf "$PAPERBOAT_HOME/apps" && mkdir -p "$PAPERBOAT_HOME/apps" &&
  cp -R "$1/julix" "$1/malachite" "$1/simplicial" "$PAPERBOAT_HOME/apps/"' sh "$dir"
