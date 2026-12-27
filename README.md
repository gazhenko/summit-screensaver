# Summit

A pixel-art screensaver for [T3 Code](https://t3.codes). Watch your agents work over an animated mountain lake, with rolling CPU, memory and GPU graphs.

[**Try the live demo**](https://gazhenko.dev/summit-screensaver/) · [Download](https://github.com/gazhenko/summit-screensaver/releases/latest) · [Installation guide](docs/INSTALL.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)

## Give this to your agent

Copy the prompt into an agent with access to the computer where you run T3 Code.

```text
Install Summit from https://github.com/gazhenko/summit-screensaver on this computer.
Read docs/INSTALL.md first. Check my OS, CPU architecture and local T3 Code setup.
Use the latest stable release, verify its SHA256SUMS and explain any signing warnings.
Ask whether to hide project and task names and whether to enable automatic start.
Keep my current lock, password and sleep settings. Preview with sample tasks first.
Verify live activity and CPU, memory and GPU readings without printing my titles.
Tell me what changed, any unavailable readings and how to undo the installation.
```

[![Summit displays two sample tasks over a striped sunset and an alpine lake. Three line graphs trace CPU, memory and GPU usage.](assets/summit.png)](https://gazhenko.dev/summit-screensaver/)

*The [interactive preview](https://gazhenko.dev/summit-screensaver/) uses fictional tasks and readings. Try full screen and watch the sun change sides.*

## Choose your desktop

| Desktop | Download | Getting started |
| --- | --- | --- |
| [Omarchy](docs/INSTALL.md#omarchy) · x86-64 | [Tarball](https://github.com/gazhenko/summit-screensaver/releases/latest/download/Summit-Omarchy-x86_64.tar.gz) | Extract it, run `./deploy install`, then choose **System → Screensaver**. |
| [macOS 13+](docs/INSTALL.md#macos) · Apple silicon and Intel | [Universal app](https://github.com/gazhenko/summit-screensaver/releases/latest/download/Summit-macOS-universal.zip) | Open **Summit** and use the mountain icon in the menu bar to choose an idle interval. |
| [Windows 11](docs/INSTALL.md#windows) · x64 | [Windows app](https://github.com/gazhenko/summit-screensaver/releases/latest/download/Summit-Windows-x64.zip) | Extract the ZIP, open **Summit.exe**, then choose **Install or update** to register the screen saver. |

[Verify the download](docs/INSTALL.md#verify-a-download) before opening it. The Mac build is ad hoc signed and unnotarized. The Windows build is unsigned. You can also [build from source](CONTRIBUTING.md#build-from-source).

## While you’re away

- **See what’s moving.** Each active thread gets a title, provider, project, action and elapsed time. Pairs rotate every ten seconds, including delegated work and background monitors.
- **Follow the load.** Three graphs trace the last 30 seconds of utilization. Live history fills one reading at a time. A dash marks a sensor that’s unavailable.
- **Watch the light change.** The OMARCHY lettering ripples, shooting stars cross the sky and the sun dips behind the ridge. Task rows change sides and the graphs drift independently.
- **Come back with a keypress.** Dismiss Summit with a key, mouse movement or click. Your desktop controls locking, sign-in and sleep.

## Privacy

**Project and thread names appear before the computer locks.** Turn on **Hide project and task names** on Mac or Windows. On Omarchy, run `summit-screensaver --privacy on`. Provider names, short action labels, durations and metrics remain visible.

Summit reads the local T3 Code SQLite database in read-only mode. It uses activity metadata to label steps and never displays chat bodies, raw commands or tool output. No API key, network service or T3 extension is required. The [data guide](docs/DATA.md) explains the schema dependency, metric sources and unavailable states.

## Project

[![Build and test](https://github.com/gazhenko/summit-screensaver/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/gazhenko/summit-screensaver/actions/workflows/build.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-ffcf88)](LICENSE)

[Report a bug](https://github.com/gazhenko/summit-screensaver/issues/new/choose) · [Contribute](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

Summit is an independent community project inspired by [Omarchy](https://omarchy.org). The scene, lettering and animation are drawn in code. Released under the [MIT license](LICENSE).
