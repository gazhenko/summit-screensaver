# Contributing to Summit

For a bug or feature, [open an issue](https://github.com/gazhenko/summit-screensaver/issues/new/choose) with one reproducible example. Please follow our [community guidelines](CODE_OF_CONDUCT.md) and discuss major changes before starting a large patch. Use a branch on your fork, include tests for behavior changes and explain how you verified the result.

## Build from source

Use Node.js 24 or newer with the built-in SQLite module. Run `node --test` in the checkout. There are no npm packages to install. Tests construct a temporary database with fictional work.

### Blood renderer

Flight and Classic use the same local WebAssembly module on every platform. The checked-in `src/blood.js` includes the compiled module and its notices so the player and demo work offline. Building a desktop host does not require a Blood compiler.

To change the renderer, edit `src/blood/`. Use [Anomaly Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang and `wasm-ld`. Keep the compiler and its bundled standard library together. Put `blood` on your PATH or set `BLOOD` to its absolute path. The Makefile also recognizes a release unpacked into `build/tools/blood-0.0.26/`. This directory is removed by `make clean`. The current module was built with Clang 22.1.8. Set `BLOOD_CC` to select a different Clang driver.

```sh
make blood
node --test
make -j2 check
```

`make blood` tests, checks and lints the Blood package, compiles it for wasm32 and regenerates `src/blood.js`. Include that file with changes to the source. Node tests check the source fingerprint, the module's imports and Flight color and depth buffers against the original renderer.

Run `make benchmark` with Chromium and the Git history containing `28c06ce`. Set `CHROMIUM` if the executable has a different name. The benchmark alternates the original and current renderers in one headless Chromium process. It uses synthetic activity, 12 warm-up frames and 160 measured frames per scene at 1920×1080. Each measurement includes a one-pixel readback to finish software Canvas drawing. It excludes startup, the native desktop compositor and the data feed.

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
| `src/blood/` | Flight camera, terrain, trees, cabins, depth buffers, reflections, Classic ridges and lake, solar orbit and task layout |
| `src/renderer.js`, `scripts/blood.cjs` | WebAssembly memory, Canvas uploads and offline module generation |
| `src/graphics.js`, `src/lettering.js`, `src/summit.js`, `src/flight.js`, `src/player.js` | Canvas layers, sky, lettering, charts and scene selection |
| `src/demo.js`, `site/` | Explicit sample data and the interactive website |
| `src/overlay.cpp`, `src/run.cjs`, `src/feed.cjs`, `src/xe.cjs` | Linux distribution detection, Qt windows, Omarchy handoff and Linux counters |
| `native/feed.hpp`, `scripts/embed.cjs` | Shared SQLite reader and offline page generation for Mac and Windows |
| `native/mac/`, `native/windows/` | AppKit and Win32 hosts, installation controls and system metrics |

Keep the installed player local. Pass data through the JSON interface. Do not insert task strings into page markup, logs or test fixtures. Run `node scripts/site.cjs` and open `build/site/index.html` to test the sample website without a server. Check narrow, wide, multi-display, empty and unavailable states. A moving chart should show gaps for unavailable data.

## Releases

Maintainers update `VERSION`, `CHANGELOG.md` and the matching file under `docs/releases/`. Verify the default branch workflow, then tag that commit with `v` followed by the version. The tag workflow rebuilds and tests all four targets, creates checksums, issues provenance attestations and publishes the assets on GitHub. Verify the downloads and browser demo after publishing.

By contributing, you agree that your contributions are available under the project’s [MIT license](LICENSE).
