#!/usr/bin/env bash
# take.sh [<name>...]: takes the scenes beside this script (all, or those named) and moves the pictures into
# ../docs/shots/. In a shell that sourced a copy's env.sh. A scene that fails is named at the end; the rest are taken.
# "# corners 14" in a scene clears what lies outside the rounded corners of a dialog (corners.sh).
set -uo pipefail
: "${PBD_NAME:?first: . <docs-next-env>/copies/<name>/env.sh}"
here=$(cd "$(dirname "$0")" && pwd)
names=("$@")
[ ${#names[@]} -gt 0 ] || { names=("$here"/*.scene.toml); names=("${names[@]##*/}"); names=("${names[@]%.scene.toml}"); }
mkdir -p "$here/../docs/shots"
failed=()
# one scene; the shared hub with two guests needs two browsers, which guest/guest.mjs drives before shots draws
take() {
  # what an earlier scene leaves in the test copy: empty folders that Shots won't write over, and a hub on the list at
  # ~/tank, where Julix then opens no plain folder
  rmdir "$HOME/plots" "$HOME/cart-pole" 2>/dev/null
  paperboat hub remove /home/mei/tank --yes > /dev/null 2>&1
  if [ "$1" = julix-share-a-hub-guest ]; then
    "$(dirname "$(dirname "$(command -v shots)")")/bin/inhome" node "$here/guest/guest.mjs" > /dev/null &&
      shots render "$here/$1.scene.toml" > /dev/null
  else
    shots run "$here/$1.scene.toml" > /dev/null
  fi
}
for n in "${names[@]}"; do
  SECONDS=0
  if take "$n"; then
    mv "$here/$n-light.webp" "$here/$n-dark.webp" "$here/../docs/shots/"
    r=$(sed -n 's/^# corners \([0-9]*\).*/\1/p' "$here/$n.scene.toml")
    [ -z "$r" ] || "$here/corners.sh" "$r" "$here/../docs/shots/$n-light.webp" "$here/../docs/shots/$n-dark.webp"
    echo "$n ${SECONDS}s  light $(du -k --apparent-size "$here/../docs/shots/$n-light.webp" | cut -f1) KB, dark $(du -k --apparent-size "$here/../docs/shots/$n-dark.webp" | cut -f1) KB"
  else
    failed+=("$n"); echo "$n FAILED after ${SECONDS}s"
  fi
done
# One picture of three takes of the Workspace, side by side (the page "Interface")
out=$here/../docs/shots w=julix-interface-workspace
for t in light dark; do
  parts=("$out/$w-variables-$t.webp" "$out/$w-debug-$t.webp" "$out/$w-figures-$t.webp")
  if [ -f "${parts[0]}" ] && [ -f "${parts[1]}" ] && [ -f "${parts[2]}" ]; then
    magick "${parts[0]}" \( -size 32x1 xc:none \) "${parts[1]}" \( -size 32x1 xc:none \) "${parts[2]}" -background none +append \
      -quality 82 "$out/$w-$t.webp" && rm "${parts[@]}"
  fi
done
[ ${#failed[@]} -eq 0 ] || { echo "failed: ${failed[*]}"; exit 1; }
