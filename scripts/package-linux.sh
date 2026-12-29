#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-omarchy}" in
  omarchy) name=Omarchy; view=overlay; make -s OMARCHY=1 all ;;
  linux) name=Linux; view=fullscreen; make -s OMARCHY=0 all ;;
  *) echo 'Expected omarchy or linux' >&2; exit 2 ;;
esac
test "$(uname -m)" = x86_64
"./build/$view" --dependencies
mkdir -p dist
package=$(mktemp -d)
trap 'rm -rf -- "$package"' EXIT
target="$package/Summit"
mkdir -p "$target/build"
cp -p deploy LICENSE VERSION "$target"
cp -p "build/$view" build/{launch,run.cjs,feed.cjs,xe.cjs,index.html,activity.sql,activity.js,demo.js,graphics.js,lettering.js,blood.js,renderer.js,summit.js,flight.js,summit.css,player.js} "$target/build"
if [[ "$view" == fullscreen ]]; then
  # Let other distros rebuild just the Qt host against their local libraries.
  cp src/overlay.cpp "$target/"
fi
cp docs/INSTALL.md "$target"
tar -C "$package" -czf "dist/Summit-$name-x86_64.tar.gz" Summit
