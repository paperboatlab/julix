#!/usr/bin/env bash
# usage: scripts/sandbox.sh -- scripts/pack-check.sh <julix-<version>.tar.gz> : installs the tarball as a user would,
# alone (unpacked in a fresh folder, no repo or node_modules of this checkout above it), starts its server in a folder
# and checks it answers: the page, the workspace (its version) and the trash (the kit's).
set -euo pipefail
scripts/sandbox.sh --check
tgz=$(realpath "$1")
here=$(mktemp -d)
pid=
trap '[ -z "$pid" ] || kill "$pid" 2>/dev/null; rm -rf "$here"' EXIT
tar -xzf "$tgz" -C "$here"
app=$(echo "$here"/julix-*)
v=$(node -p "require('$app/package.json').version")
cd "$here"  # nothing of the checkout's on the way up
mkdir "$here/work"
port=$(node -e 's=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
"$app/bin/julix" "$here/work" --port "$port" >"$here/server.log" 2>&1 &
pid=$!
get() { curl -fsS --max-time 10 "http://127.0.0.1:$port$1"; }
for _ in $(seq 60); do get /api/workspace >/dev/null 2>&1 && break; kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
fail() { echo "pack-check.sh: $1" >&2; cat "$here/server.log" >&2; exit 1; }
get / | grep -qi '<html' || fail "the packed server doesn't serve its page"
get /api/workspace | grep -q "\"version\":\"$v\"" || fail "the packed server isn't Julix $v"
get /api/trash >/dev/null || fail "the packed server's trash doesn't answer"
echo "pack-check.sh: $(basename "$tgz") starts alone and answers"
