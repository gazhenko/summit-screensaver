#!/usr/bin/env bash
# Test the standalone Linux package in a disposable home and virtual display.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export HOME="$tmp/home" XDG_RUNTIME_DIR="$tmp/runtime" T3CODE_HOME="$tmp/empty"
export XDG_CONFIG_HOME="$tmp/config" XDG_CACHE_HOME="$tmp/cache" XDG_DATA_HOME="$tmp/data"
mkdir -m 700 "$HOME" "$XDG_RUNTIME_DIR"
tar -xzf dist/Summit-Linux-x86_64.tar.gz -C "$tmp"
cd "$tmp/Summit"
./deploy install
export launcher="$HOME/.local/bin/summit-screensaver"
test ! -L "$HOME/.local/bin/omarchy-launch-screensaver"
distro=$(./build/fullscreen --distribution)
test "$distro" = "${1:-$distro}"
"$launcher" --check | node -e '
  const data = JSON.parse(require("node:fs").readFileSync(0, "utf8"))
  if (data.distro !== process.argv[1] || data.threads !== null) process.exit(1)
' "$distro"
"$launcher" --privacy on
./deploy install
test "$("$launcher" --privacy status)" = 'Names hidden'

unset WAYLAND_DISPLAY
export QT_QPA_PLATFORM=xcb QT_QUICK_BACKEND=software QTWEBENGINE_CHROMIUM_FLAGS=--disable-gpu
export heading="${2:-${distro^^}}"
timeout 60 xvfb-run -a bash -eu <<'TEST'
for scene in Flight Classic; do
  "$launcher" --demo "--${scene,,}" &
  pid=$!
  # The player sets the window title only after it has drawn the first frame.
  window=$(timeout 22 xdotool search --sync --onlyvisible --name "^Summit .* $heading .* $scene$")
  xdotool getwindowname "$window"
  xdotool windowfocus --sync "$window" key Escape
  wait "$pid"
done
TEST

./deploy uninstall
test ! -L "$launcher"
