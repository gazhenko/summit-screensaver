# Contributing to Summit

For a bug or feature, [open an issue](https://github.com/gazhenko/summit-screensaver/issues/new/choose) with one reproducible example. Please follow our [community guidelines](CODE_OF_CONDUCT.md) and discuss major changes before starting a large patch. Use a branch on your fork, include tests for behavior changes and explain how you verified the result.

## Build from source

Use Node.js 24 or newer with the built-in SQLite module. Run `node --test` in the checkout. There are no npm packages to install. Tests construct a temporary database with fictional work.

### Omarchy

Install Make, GCC, pkg-config and the Arch packages `qt6-webengine`, `qt6-wayland`, `layer-shell-qt` and `nodejs`. Use a regular account in a Wayland session.

```sh
make -j2 check
./screensaver --demo
make install
```

The check includes a title-free probe. Use `make uninstall` to remove the integration. Build a packaged tarball with `scripts/package-linux.sh omarchy`.

### Other Linux desktops

Install Make, a C++20 compiler, pkg-config and Qt 6 WebEngine development files. Without the packaged Omarchy launcher, `make -j2 check` builds the standard Qt full-screen player. Try `./screensaver --demo` before `make install`. The standalone player works on Wayland and X11 without LayerShellQt.

Build the x86-64 archive with `scripts/package-linux.sh linux`. Run `scripts/linux-smoke.sh` with Xvfb, xauth and xdotool to test the packaged player in a temporary home. For an ID with a special heading, pass both expected values, for example `scripts/linux-smoke.sh rhel REDHAT`.

### macOS

On macOS 13 or newer, use a current Xcode command-line toolchain and Node.js. Run `native/mac/build.sh` to create a universal, ad hoc signed app. Run `node scripts/native-smoke.cjs` to check a fictional T3 home and render a test frame. Open `build/Summit.app` to try the menu.

### Windows

Use an x64 Visual Studio developer PowerShell with the C++ desktop tools, a Windows 11 SDK and Node.js. Run `./native/windows/build.ps1` to build `build/windows/Summit.exe`. The build downloads a pinned WebView2 SDK from NuGet, checks its SHA-256 and bundles its license and notices. Run `node scripts/native-smoke.cjs` with the Evergreen WebView2 Runtime installed. Registry integration tests are restricted to disposable GitHub-hosted runners.

## Where to work

| Path | Responsibility |
| --- | --- |
| `src/activity.sql`, `src/activity.js` | Shared read-only projection and activity labels |
| `src/graphics.js`, `src/lettering.js`, `src/summit.js`, `src/player.js` | Classic landscape, shared lettering and graphs, sample events and scene selection |
| `src/flight.js` | Flight camera, terrain, trees, voxel cabins, reflections and depth buffers |
| `src/demo.js`, `site/` | Explicit sample data and the interactive website |
| `src/overlay.cpp`, `src/run.cjs`, `src/feed.cjs`, `src/xe.cjs` | Linux distribution detection, Qt windows, Omarchy handoff and Linux counters |
| `native/feed.hpp`, `scripts/embed.cjs` | Shared SQLite reader and offline page generation for Mac and Windows |
| `native/mac/`, `native/windows/` | AppKit and Win32 hosts, installation controls and system metrics |

Keep the installed player local. Pass data through the JSON interface. Do not insert task strings into page markup, logs or test fixtures. Run `node scripts/site.cjs` and open `build/site/index.html` to test the sample website without a server. Check narrow, wide, multi-display, empty and unavailable states. A moving chart should show gaps for unavailable data.

## Releases

Maintainers update `VERSION`, `CHANGELOG.md` and the matching file under `docs/releases/`. Verify the default branch workflow, then tag that commit with `v` followed by the version. The tag workflow rebuilds and tests all four targets, creates checksums, issues provenance attestations and publishes the assets on GitHub. Verify the downloads and browser demo after publishing.

By contributing, you agree that your contributions are available under the project’s [MIT license](LICENSE).
