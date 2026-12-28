# Install Summit

[Omarchy](#omarchy) · [Other Linux desktops](#other-linux-desktops) · [macOS](#macos) · [Windows](#windows) · [Troubleshooting](TROUBLESHOOTING.md)

The [browser demo](https://gazhenko.dev/summit-screensaver/) needs no installation. It uses fictional activity. For live work, install on the machine that holds the [T3 Code](https://t3.codes) database. Summit reads the current user’s T3 home. It needs no token, admin account or remote database access.

**Before enabling automatic start**, decide whether people nearby should see project and thread titles. The default shows both. Each platform has a saved privacy setting. Keep the operating system’s password, lock and sleep policies in effect.

**Choose a view.** [Flight](https://gazhenko.dev/summit-screensaver/?scene=flight) glides along the lake in 3D and is selected by default. [Classic](https://gazhenko.dev/summit-screensaver/?scene=classic) keeps the camera on the ridge. Changing scenes leaves the idle timer and privacy setting alone.

## Verify a download

Download the package for your architecture and **SHA256SUMS** from the [same stable release](https://github.com/gazhenko/summit-screensaver/releases/latest). Compare the entire hash with the entry for that filename. If they differ, stop and download again. Run the appropriate command from the downloads folder.

| Platform | Command |
| --- | --- |
| Omarchy | `sha256sum Summit-Omarchy-x86_64.tar.gz` |
| Other Linux desktops | `sha256sum Summit-Linux-x86_64.tar.gz` |
| macOS | `shasum -a 256 Summit-macOS-universal.zip` |
| Windows PowerShell | `Get-FileHash .\Summit-Windows-x64.zip -Algorithm SHA256` |

You can also verify the GitHub build provenance with `gh attestation verify FILE --repo gazhenko/summit-screensaver`, replacing `FILE` with the archive path. The Mac app has a local ad hoc signature and no Apple notarization. The Windows executable has no publisher signature. If your system blocks the app, follow your organization’s software policy or [build it from source](../CONTRIBUTING.md#build-from-source). Keep Gatekeeper and SmartScreen enabled.

## Omarchy

Use an x86-64 Omarchy Wayland session with Omarchy Shell, Qt 6 WebEngine, Qt Wayland, LayerShellQt, and a system Node.js with built-in SQLite. The release targets current Arch libraries. Check the matching packages with `pacman -Q qt6-webengine qt6-wayland layer-shell-qt nodejs`. NVIDIA readings use `nvidia-smi` when available. [Intel Xe readings](DATA.md#intel-xe-on-omarchy) use the kernel's built-in counters without extra tools or administrator privileges.

Extract the verified archive as your regular user. You can run the demo before installing.

```sh
tar -xzf Summit-Omarchy-x86_64.tar.gz
cd Summit
./build/launch --demo
./build/launch --check
```

If you want to hide names by default, run `./build/launch --privacy on` before installing. To enable the Omarchy menu and idle handoff, run the following commands from the extracted folder.

```sh
./deploy install
bash -lc 'command -v omarchy-launch-screensaver'
summit-screensaver --check
```

The login shell should print the launcher under `~/.local/bin/`. The installer switches two user-level links to a standalone release under `~/.local/share/omarchy-agent-screensaver/`. It refuses to overwrite existing launchers it doesn’t own. It leaves the packaged Omarchy files untouched.

| Action | Command |
| --- | --- |
| Start now, including while Stay Awake is on | `summit-screensaver force` |
| Choose a scene for future runs | `summit-screensaver --scene flight` or `summit-screensaver --scene classic` |
| Inspect the saved scene | `summit-screensaver --scene status` |
| Try a scene once with sample data | `summit-screensaver --demo --classic` or `summit-screensaver --demo --flight` |
| Hide names once | `summit-screensaver force --private` |
| Save the privacy preference | `summit-screensaver --privacy on` or `--privacy off` |
| See the saved preference | `summit-screensaver --privacy status` |
| Preview with fictional data | `summit-screensaver --demo` |
| Inspect idle settings | `omarchy-shell idle status` |
| Start the original saver once | `summit-screensaver --stock force` |

The System menu and idle service both call `omarchy-launch-screensaver` in a login shell. The direct router `omarchy launch screensaver` may still use Omarchy’s packaged binary. Stay Awake and other idle inhibitors pause automatic start. Changing Stay Awake can also change when the computer locks. Leave it as configured unless the owner specifically asks to change it.

To update, run `./deploy install` from a new verified archive. To restore the original saver, run `./deploy uninstall` from the extracted folder, or `make uninstall` in the source checkout. Updates and removal preserve your `scene` and `hide-names` preferences under `$XDG_CONFIG_HOME/summit/` (normally `~/.config/summit/`). You can remove those two files to reset the preferences.

### Keep Summit visible until input

The saver ends when Omarchy locks. If you explicitly want an unlocked display that keeps showing live work, Omarchy supports independent timers. **Anyone can dismiss the saver and use the computer with this setting.** Hiding titles does not protect the session.

On Omarchy Shell 4.6.1, leave Stay Awake off and change only the existing `idle` values in `~/.config/omarchy/shell.json`. For a 2½-minute delay and no automatic idle lock, the section is `"idle": { "screensaver": 150, "lock": 0 }`. Preserve the rest of the file. Check `omarchy-shell idle status` after the change. Restore your previous positive lock interval to resume automatic locking. Manual locking remains available.

## Other Linux desktops

Use the **Linux** archive for an x86-64 Wayland or X11 desktop. Use the [Omarchy archive](#omarchy) for Omarchy’s menu and automatic idle integration. Both read your distribution’s own [OS release ID](https://www.freedesktop.org/software/systemd/man/latest/os-release.html) at startup. For example, `cachyos` shows **CACHYOS** even though the base system is Arch. If the ID is unavailable, Summit shows **LINUX**.

The standalone build needs Node.js 24 or newer on your path, Qt 6 WebEngine Widgets with its resources and the Wayland or X11 platform plugin, and `flock`. Live mode checks the active session with `loginctl`. The prebuilt player uses Ubuntu 24.04 libraries. On Arch and CachyOS, the relevant packages include `nodejs`, `qt6-webengine` and `qt6-wayland`. On Ubuntu, look for `libqt6webenginewidgets6`, `libqt6webenginecore6-bin`, `qt6-qpa-plugins` and `qt6-wayland`.

Extract the verified archive and preview the sample as your normal desktop user.

```sh
tar -xzf Summit-Linux-x86_64.tar.gz
cd Summit
./build/launch --check
./build/launch --demo
```

Check the `distro` field and dismiss the preview with a key or mouse movement. If the binary needs a different library version, install your distribution’s C++ compiler, pkg-config and Qt 6 WebEngine development files. Rebuild the included host inside the extracted directory, then repeat the checks.

```sh
c++ -std=c++20 -O2 -fPIC overlay.cpp -o build/fullscreen $(pkg-config --cflags --libs Qt6WebEngineWidgets)
```

To install, run `./deploy install`. It adds only `~/.local/bin/summit-screensaver` and the application under `~/.local/share/summit/`. Add `~/.local/bin` to your path if needed. Launch `summit-screensaver --private` for a live view with titles hidden. Use `summit-screensaver --privacy on` to save that choice or `--privacy off` to show names. The [scene controls](#omarchy) work on both Linux builds.

Startup is manual. If you want automatic activation, use the launcher as a command in your existing idle manager and leave your lock action in place. Summit exits when the session reports that it is locked or inactive. If the lock state is unavailable, only the fictional preview can start.

Update with `./deploy install` from a new verified download. Run `./deploy uninstall` from the extracted directory to remove the app. The saved scene and privacy choice stay in `$XDG_CONFIG_HOME/summit/` (normally `~/.config/summit/`).

## macOS

The universal app supports Apple silicon and Intel on macOS 13 or newer. Summit runs in the menu bar with a user-selectable timer. macOS keeps control of its own screen saver, display sleep and password rules.

Summit reads the macOS major version locally and displays its [release name](https://support.apple.com/en-us/109033) in both scenes. For example, macOS 15 shows **SEQUOIA** and macOS 26 shows **TAHOE**. If Apple ships a version Summit doesn’t recognize yet, the heading shows **MACOS** and the major version number.

1. Extract the verified ZIP, move **Summit.app** to **Applications** and open it. You can use your personal Applications folder.
2. Click the mountain icon in the menu bar. Choose **Start After → Only Start Manually** if you want to opt out of the default 2½-minute idle timer.
3. Choose **Scene → Flight** or **Scene → Classic**, then **Preview with Sample Tasks**. Press a key to exit.
4. Set **Hide Project and Task Names** as desired. Choose **Start Summit Now** to check the live feed.
5. Pick an interval under **Start After**. Choose **Open at Login** only if you want it to start on future logins. If macOS starts its own saver, locks or sleeps first, that takes precedence.

For a title-free diagnostic when installed in the system Applications folder, run `/Applications/Summit.app/Contents/MacOS/Summit --check`. To update, quit Summit and replace the app. To remove, turn off **Open at Login**, choose **Quit Summit**, then move the app to the Trash. You can remove saved preferences with `defaults delete io.github.gazhenko.summit`.

## Windows

Use Windows 11 x64 with the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Keep the extracted folder to update or remove the screen saver later.

1. Extract the verified ZIP. Open **Summit.exe** from the extracted folder.
2. Leave **Flight scene** selected for the flying camera, or clear it for Classic. Choose **Sample tasks** to preview. A keypress returns to the desktop.
3. Open **Summit.exe** again and set **Hide project and task names** if desired. **Start now** previews live work.
4. To enable idle start, choose **Install or update**. It copies the native screen saver to `%LOCALAPPDATA%\Summit\Summit.scr` and selects it for the current account. The existing wait time and sign-in setting are preserved.
5. Use **Windows settings** to verify the selected saver and wait time. The small Control Panel preview uses sample data.

For a title-free diagnostic, run `.\Summit.exe --check | Out-String` in PowerShell. To update, use **Install or update** in a new verified release. To remove, close the preview and choose **Uninstall** from the extracted **Summit.exe**. It restores the previous selection if Summit is still selected. Your scene and privacy preferences and the WebView2 cache may remain. Once the saver is removed, you can delete the extracted folder.

## Verify live work

Start a short task in T3 Code and open the live saver. Check the provider, activity label and advancing elapsed time. Wait a few seconds for the graphs to fill. Missing readings use a dash. Diagnostic output deliberately omits titles. [Troubleshoot the feed](TROUBLESHOOTING.md) if the agent count is unexpected.
