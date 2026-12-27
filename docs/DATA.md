# What Summit reads

Summit opens `$T3CODE_HOME/userdata/statev2.sqlite` read-only. The default home is `~/.t3` on Omarchy and macOS or `%USERPROFILE%\.t3` on Windows. This follows T3 Code’s [server configuration](https://github.com/pingdotgg/t3code/blob/main/apps/server/src/config.ts). The environment variable must be visible to the process launching Summit. GUI apps may have a different environment from your terminal.

## Activity

The [shared SQL query](../src/activity.sql) selects active runs, subagents and pending background tasks from local T3 projections. The [labeling code](../src/activity.js) keeps one entry per thread, preferring its current work over queued and background tasks. Archived and deleted projects and threads are excluded. The displayed count measures active threads, not operating-system processes.

Each row uses the thread and project names, provider, timestamps, latest item type and status, and a short activity label. For command steps the query classifies the description locally. A label such as **Ran tests** means the step finished. It says nothing about whether the tests passed. A wait or recent completed step can be the latest recorded event.

- **No active agents** means the database was readable and the query returned no active threads.
- **T3 unavailable** means the file or expected schema was inaccessible. System graphs keep working.
- **Privacy mode** removes both titles in SQL and substitutes numbered agents. Provider names, actions, timing and utilization are still visible.

Summit ignores conversation bodies and tool output. The installed player loads its art and scripts locally and does not send activity to a server. The public demo includes only fictional work and generated sample history. WebView2 can maintain its normal runtime cache in the current user’s profile.

## System readings

The graphs cover the last 30 seconds. Each desktop samples about once per second while visible, with no invented values for gaps. The first CPU sample may need a second reading to establish a baseline. A dash indicates that a counter is unavailable. GPU utilization is different from video memory usage.

| Source | CPU | Memory | GPU |
| --- | --- | --- | --- |
| Omarchy | Busy time from changes in `/proc/stat` | Total minus `MemAvailable` | Highest reported utilization from NVIDIA’s `nvidia-smi`, falling back to DRM `gpu_busy_percent` |
| macOS | Mach host CPU tick deltas | Active, wired and compressed memory as a share of physical RAM | IOKit accelerator utilization when exported by the driver |
| Windows | Busy time from `GetSystemTimes` | Used physical memory from `GlobalMemoryStatusEx` | Busiest GPU engine across adapters, summing its per-process counters |

These definitions vary across operating systems. Small differences from Activity Monitor or Task Manager are expected. On Windows systems with more than 64 logical processors, CPU readings may cover only the calling thread’s processor group.

## Limits

Summit relies on T3 Code’s internal v2 schema. A future migration can change the data it can read. Work on another device is visible only if the local database represents it. Summit never connects to a remote T3 server. Do not publish database files or real activity screenshots when reporting problems.
