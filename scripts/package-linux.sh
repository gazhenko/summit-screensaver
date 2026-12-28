#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
make -s all
./build/overlay --dependencies
mkdir -p dist
package=$(mktemp -d)
trap 'rm -rf -- "$package"' EXIT
target="$package/Summit"
mkdir -p "$target/build"
cp -p deploy LICENSE VERSION "$target"
cp -p build/{overlay,launch,run.cjs,feed.cjs,xe.cjs,index.html,activity.sql,activity.js,demo.js,graphics.js,lettering.js,summit.js,flight.js,summit.css,player.js} "$target/build"
cp docs/INSTALL.md "$target"
tar -C "$package" -czf dist/Summit-Omarchy-x86_64.tar.gz Summit
