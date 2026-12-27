#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
node scripts/embed.cjs
version=$(cat VERSION)
app=build/Summit.app
mkdir -p "$app/Contents/"{MacOS,Resources} build/Summit.iconset dist
sed "s/VERSION/$version/g" native/mac/Info.plist >"$app/Contents/Info.plist"
plutil -lint "$app/Contents/Info.plist"
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" assets/icon.png --out "build/Summit.iconset/icon_${size}x${size}.png" >/dev/null
  sips -z "$((size*2))" "$((size*2))" assets/icon.png --out "build/Summit.iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns build/Summit.iconset -o "$app/Contents/Resources/Summit.icns"
xcrun clang++ -std=c++17 -O2 -fobjc-arc -fblocks -arch arm64 -arch x86_64 -mmacosx-version-min=13.0 \
  -Ibuild native/mac/Summit.mm -framework AppKit -framework CoreGraphics -framework IOKit \
  -framework ServiceManagement -framework WebKit -lsqlite3 -o "$app/Contents/MacOS/Summit"
cp LICENSE "$app/Contents/Resources/"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"
lipo "$app/Contents/MacOS/Summit" -verify_arch arm64 x86_64
ditto -c -k --keepParent "$app" dist/Summit-macOS-universal.zip
