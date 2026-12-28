# Summit

A pixel-art screensaver for [T3 Code](https://t3.codes). Fly over an alpine lake while your agents work. Follow each task and watch CPU, memory and GPU usage change once a second.

[**Try the live demo**](https://gazhenko.dev/summit-screensaver/) · [Download](https://github.com/gazhenko/summit-screensaver/releases/latest) · [Installation guide](docs/INSTALL.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)

## Give this to your agent

Copy the prompt into an agent with access to the computer where you run T3 Code.

```text
Install Summit from https://github.com/gazhenko/summit-screensaver on this computer.
Read docs/INSTALL.md first. Check my OS, CPU architecture and local T3 Code setup.
Use the latest stable release, verify its SHA256SUMS and explain any signing warnings.
Ask whether to hide project and task names and whether to enable automatic start.
Use Flight by default and show me how to switch to Classic.
Keep my current lock, password and sleep settings. Preview with sample tasks first.
Verify live activity and CPU, memory and GPU readings without printing my titles.
Tell me what changed, any unavailable readings and how to undo the installation.
```

[![Flight over an alpine lake at sunset. Two sample tasks float above the forest. Three lines span the lake with CPU, memory and GPU percentages below small stars.](assets/summit.png)](https://gazhenko.dev/summit-screensaver/?scene=flight)

Try [**Flight**](https://gazhenko.dev/summit-screensaver/?scene=flight) for a slow trip through the 3D valley or [**Classic**](https://gazhenko.dev/summit-screensaver/?scene=classic) for the original view from the ridge. Both previews use fictional tasks and readings.

## Choose your desktop

| Desktop | Download | Getting started |
| --- | --- | --- |
| [Omarchy](docs/INSTALL.md#omarchy) · x86-64 | [Tarball](https://github.com/gazhenko/summit-screensaver/releases/latest/download/Summit-Omarchy-x86_64.tar.gz) | Extract it, run `./deploy install`, then choose **System → Screensaver**. |
| [Other Linux desktops](docs/INSTALL.md#other-linux-desktops) · x86-64 | [Tarball](https://github.com/gazhenko/summit-screensaver/releases/latest/download/Summit-Linux-x86_64.tar.gz) | Extract it, run `./deploy install`, then launch `summit-screensaver` on Wayland or X11. |
| [macOS 13+](docs/INSTALL.md#macos) · Apple silicon and Intel | [Universal app](https://github.com/gazhenko/summit-screensaver/releases/latest/download/Summit-macOS-universal.zip) | Open **Summit** and use the mountain icon in the menu bar to choose an idle interval. |
| [Windows 11](docs/INSTALL.md#windows) · x64 | [Windows app](https://github.com/gazhenko/summit-screensaver/releases/latest/download/Summit-Windows-x64.zip) | Extract the ZIP, open **Summit.exe**, then choose **Install or update** to register the screen saver. |

[Verify the download](docs/INSTALL.md#verify-a-download) before opening it. The Mac build is ad hoc signed and unnotarized. The Windows build is unsigned. You can also [build from source](CONTRIBUTING.md#build-from-source).

## Switch scenes

Flight is the default. The camera glides past wooded islands, log cabins and their reflections. A trip through the valley takes 5 minutes and 20 seconds. Classic keeps the camera on the ridge. In both scenes the sun rises and sets once every five minutes.

- **Linux, including Omarchy** · Run `summit-screensaver --scene classic` or `summit-screensaver --scene flight`. Preview either without saving with `--demo --classic` or `--demo --flight`.
- **macOS** · Click the mountain in the menu bar and choose **Scene → Classic** or **Scene → Flight**.
- **Windows** · Open **Summit.exe**. Clear **Flight scene** for Classic or select it for Flight.

## While you’re away

- **See what’s moving.** Each active thread gets a title, provider, project, action and elapsed time. Pairs rotate every ten seconds, including delegated work and background monitors.
- **Follow the load.** Three lines stretch across the lake in both scenes. A star marks each new reading, with the percentage and sensor name just below. Follow a line to the left for up to 30 seconds of history. It wraps around at the edge. A dash means the sensor is unavailable.
- **Spot your desktop.** Linux shows your distro in rippling block letters. Preview [OMARCHY](https://gazhenko.dev/summit-screensaver/), [ARCH](https://gazhenko.dev/summit-screensaver/?host=linux&distro=arch), [CACHYOS](https://gazhenko.dev/summit-screensaver/?host=linux&distro=cachyos), [REDHAT](https://gazhenko.dev/summit-screensaver/?host=linux&distro=rhel) or [UBUNTU](https://gazhenko.dev/summit-screensaver/?host=linux&distro=ubuntu). Mac shows its macOS release name, such as [TAHOE](https://gazhenko.dev/summit-screensaver/?host=macos&version=26). Windows gets [MICROSLOP](https://gazhenko.dev/summit-screensaver/?host=windows).
- **Watch the light change.** Shooting stars cross the sky and the sun dips behind the ridge. Task rows change sides and the labels drift even when readings stay flat.
- **Come back with a keypress.** Dismiss Summit with a key, mouse movement or click. Your desktop controls locking, sign-in and sleep.

## Privacy

**Project and thread names appear before the computer locks.** Turn on **Hide project and task names** on Mac or Windows. On Linux, run `summit-screensaver --privacy on`. Provider names, short action labels, durations and metrics remain visible.

Summit reads the local T3 Code SQLite database in read-only mode. It uses activity metadata to label steps and never displays chat bodies, raw commands or tool output. No API key, network service or T3 extension is required. The [data guide](docs/DATA.md) explains the schema dependency, metric sources and unavailable states.

## Project

[![Build and test](https://github.com/gazhenko/summit-screensaver/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/gazhenko/summit-screensaver/actions/workflows/build.yml)
[![License MIT](assets/mit.svg)](LICENSE)

[Report a bug](https://github.com/gazhenko/summit-screensaver/issues/new/choose) · [Contribute](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

Summit is an independent community project released under the [MIT license](LICENSE). Flight and Classic use the [original Omarchy block lettering](https://github.com/omacom/omarchy/blob/v4.6.1/logo.txt) and adapt it for Mac and Windows under [Omarchy’s MIT license](https://github.com/omacom/omarchy/blob/v4.6.1/LICENSE).
