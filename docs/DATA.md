# What Summit reads

Summit opens `$T3CODE_HOME/userdata/statev2.sqlite` read-only. The default home is `~/.t3` on Linux and macOS or `%USERPROFILE%\.t3` on Windows. This follows T3 Code’s [server configuration](https://github.com/pingdotgg/t3code/blob/main/apps/server/src/config.ts). The environment variable must be visible to the process launching Summit. GUI apps may have a different environment from your terminal.

The Linux player asks [Qt for the distribution ID](https://doc.qt.io/qt-6/qsysinfo.html#productType) once at startup. The [desktop lettering](../src/lettering.js) expands a few aliases such as `rhel` to **REDHAT** and shortens long edition names. The browser demo reads explicit examples from its URL and defaults to Omarchy.

## Activity

The [shared SQL query](../src/activity.sql) selects active runs, subagents and pending background tasks from local T3 projections. The [labeling code](../src/activity.js) keeps one entry per thread, preferring its current work over queued and background tasks. Archived and deleted projects and threads are excluded. The displayed count measures active threads, not operating-system processes.

Each row uses the thread and project names, provider, timestamps, latest item type and status, and a short activity label. For command steps the query classifies the description locally. A label such as **Ran tests** means the step finished. It says nothing about whether the tests passed. A wait or recent completed step can be the latest recorded event.

- **No active agents** means the database was readable and the query returned no active threads.
- **T3 unavailable** means the file or expected schema was inaccessible. System graphs keep working.
- **Privacy mode** removes both titles in SQL and substitutes numbered agents. Provider names, actions, timing and utilization are still visible.

Summit ignores conversation bodies and tool output. The installed player loads its art and scripts locally and does not send activity to a server. The public demo includes only fictional work and generated sample history. WebView2 can maintain its normal runtime cache in the current user’s profile.

## System readings

Each desktop samples about once per second while visible. The lines share a 0–100% scale. Each percentage updates as soon as its reading arrives. The star and its label glide to the new height over a fraction of a second. The stars drift separately so their labels stay apart. Read the history leftward from each star, continuing at the right edge. The same horizontal position on different lines can represent different times.

The visible time span grows from six seconds to a rolling 30 seconds as readings arrive. Missing readings leave gaps. A dash replaces the percentage when a counter is unavailable or the feed has been silent for more than 2.5 seconds. CPU and Intel Xe readings need two samples to establish a rate. GPU utilization is different from video memory usage.

| Source | CPU | Memory | GPU |
| --- | --- | --- | --- |
| Linux (including Omarchy) | Busy time from changes in `/proc/stat` | Total minus `MemAvailable` | NVIDIA’s `nvidia-smi`, then DRM `gpu_busy_percent`, then the busiest Intel Xe engine class |
| macOS | Mach host CPU tick deltas | Active, wired and compressed memory as a share of physical RAM | IOKit accelerator utilization when exported by the driver |
| Windows | Busy time from `GetSystemTimes` | Used physical memory from `GlobalMemoryStatusEx` | Busiest GPU engine across adapters, summing its per-process counters |

These definitions vary across operating systems. Small differences from Activity Monitor or Task Manager are expected. On Windows systems with more than 64 logical processors, CPU readings may cover only the calling thread’s processor group.

### Intel Xe on Omarchy

Summit uses the Linux kernel’s [DRM client counters](https://docs.kernel.org/gpu/drm-usage-stats.html) for Xe devices. It checks device numbers for the current user's open descriptors and reads `/proc/<pid>/fdinfo/<fd>` for matching GPU handles. Only the resulting percentage goes to the renderer.

For each engine class, Summit divides the change in busy cycles by the change in total cycles and accounts for the number of engines in the class. It adds contributions from distinct clients on the same GPU, counting shared handles once. The graph shows the busiest class across devices. Work from other users, inaccessible clients or clients that exit between samples can be missing. A measured idle interval reads 0%. Without comparable counters the graph shows a gap.

## Limits

Summit relies on T3 Code’s internal v2 schema. A future migration can change the data it can read. Work on another device is visible only if the local database represents it. Summit never connects to a remote T3 server. Do not publish database files or real activity screenshots when reporting problems.
