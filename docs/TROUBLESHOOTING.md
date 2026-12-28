# Troubleshooting

Run the title-free check for your platform from the [installation guide](INSTALL.md). If a preview fails, start with sample tasks to distinguish a display problem from a data problem.

| Symptom | What to check |
| --- | --- |
| **T3 unavailable** | Open T3 Code on this computer. Verify that the current account can read the [v2 database](DATA.md) and that the saver sees the correct T3 home. A missing or changed schema can also produce this message. |
| **No active agents** | Start a local T3 task and launch the live view. Completed, archived and deleted work is omitted. |
| Names are replaced by numbers | Check the saved privacy option. On Linux, run `summit-screensaver --privacy status`. |
| The Linux heading looks wrong | Compare `distro` in `summit-screensaver --check` with `ID` in `/etc/os-release`. Restart the saver after a distro change. The preview website uses sample names. |
| Linux preview works but live mode won’t start | Run `loginctl show-session auto -p Active -p LockedHint` from your desktop account. Live mode on the standalone build expects an active, unlocked session. See [Linux setup](INSTALL.md#other-linux-desktops). |
| GPU shows a dash | On Omarchy, run `summit-screensaver --check` during GPU activity. [Intel Xe](DATA.md#intel-xe-on-omarchy) needs readable `drm-cycles-*` and `drm-total-cycles-*` counters from a client active across two samples. Restricted access to `/proc` can hide these. Summit keeps the other graphs running when no supported counter is available. |
| A line starts short | Live history starts with the first reading. The line reaches across the screen in about six seconds, then the time span grows to 30 seconds. Gaps mark missing data. |
| The flying camera feels too busy or runs slowly | Switch to [Classic](../README.md#switch-scenes). Both modes use the same live readings. On Omarchy, `summit-screensaver --demo --classic` lets you try it once. |
| The monitor goes black after showing Summit on Omarchy | Omarchy ends the saver at its lock deadline. On Omarchy 4.6.1 the lock service powers off an idle display about five seconds later. For example, with 150-second and 300-second timers, Summit runs for 2½ minutes and the screen goes dark around 5 minutes 5 seconds after the last input. Moving the mouse wakes the sign-in screen. |
| The usual lock screen appears first | The desktop can lock or sleep before the selected idle interval. Check both settings and keep your sign-in requirement enabled. |
| Omarchy still shows the packaged saver | Run `bash -lc 'command -v omarchy-launch-screensaver'`. The login path must put `~/.local/bin` first. Try **System → Screensaver**. The `omarchy launch screensaver` router can call the original directly. |
| Omarchy never starts automatically | Inspect `omarchy-shell idle status` for Stay Awake, active app inhibitors and timers. Confirm the screensaver toggle is enabled and the desktop shell is running. |
| Omarchy reports a missing library | From the extracted folder, run `ldd build/overlay`. Check Qt WebEngine, Qt Wayland and LayerShellQt packages or rebuild with `make` against your installed libraries. |
| No window appears after opening the Mac app | Look for the mountain icon in the menu bar. Choose **Start Summit Now**. If automatic start is disabled, check **Start After**. |
| Windows opens a blank preview | Check the Evergreen WebView2 Runtime, close other previews, then open **Summit.exe** and choose **Sample tasks**. A managed account can restrict screen saver changes. |
| A downloaded app is blocked | Verify the artifact and review its signing status. Use the source build where appropriate. Leave operating-system security controls in place. |

For a bug, [open an issue](https://github.com/gazhenko/summit-screensaver/issues/new/choose) with the Summit and T3 versions, OS, display sizes, steps and sanitized check output. Use fictional tasks in screenshots. Report security problems [privately](../SECURITY.md).
