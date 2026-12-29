# Changelog

## 1.4.0 · 2026-12-28

- Flight and Classic now use a local renderer written in Blood and compiled to WebAssembly. It ships with Summit and the browser demo.
- Flight skips empty parts of the forest and reuses its drawing buffers. Classic draws the landscape on a pixel grid while keeping text and charts at display resolution.
- Both scenes draw the animated lettering in two passes. Changing the privacy setting in the paused demo reuses the current landscape.

## 1.3.0 · 2026-12-27

- Flight and Classic now read the Linux distribution at startup. Arch shows **ARCH**, CachyOS shows **CACHYOS**, Red Hat Enterprise Linux shows **REDHAT** and Ubuntu shows **UBUNTU**. Omarchy keeps its original artwork.
- Added a standalone Linux download for Wayland and X11. It opens full-screen on demand and leaves idle and lock settings to the desktop. The Omarchy download retains the System menu and idle integration.
- The Linux `--check` command now reports the detected distribution ID. The demo can preview a distribution with `?host=linux&distro=arch`.

## 1.2.3 · 2026-12-27

- Flight and Classic keep the original **OMARCHY** artwork on Omarchy. The same block lettering spells the installed macOS release name on Mac and **MICROSLOP** on Windows.
- Mac reads the major version locally, including during previews and when T3 Code is closed. Future releases without a known name show their version number.

## 1.2.2 · 2026-12-27

- Flight and Classic now use the original Omarchy block lettering with a gentle ripple and a moving highlight. The two rotating rows of task text keep their layout.
- The CPU, memory and GPU traces and stars stay at a steady brightness as new readings arrive.
- On Omarchy, Summit can now read Intel Xe GPU activity from the kernel when other GPU readings are unavailable.

## 1.2.1 · 2026-12-27

- Restored Flight’s continuous camera motion at up to 20 frames per second. The valley keeps its pixel art, with lettering and graphs drawn at display resolution.
- The sun rises and sets once every five minutes in Flight and Classic. Its path stays steady as the camera moves over the water.
- The full-width CPU, memory and GPU lines now glide between readings. Each percentage updates immediately.

## 1.2.0 · 2026-12-27

- CPU, memory and GPU now draw three full-width lines along the bottom of Flight and Classic. A small star pulses with each new reading. The percentage and sensor name move together below it.
- The stars drift apart horizontally so labels stay readable when values match. Coincident lines alternate colors along their shared path.
- History wraps at the edges and grows to a rolling 30 seconds. Missing readings leave gaps. A stopped feed clears the live percentages after 2.5 seconds.

## 1.1.1 · 2026-12-27

- Flight advances in ten discrete steps per second at its original travel speed.
- The sky, ridges, trees, reflections and cabins now share one square pixel grid. The lettering and graph positions snap to the same grid while task names stay sharp.
- CPU, memory and GPU traces use stepped pixels and keep their one-second sampling interval. Classic keeps its original animation.

## 1.1.0 · 2026-12-27

- Fly through the valley on a continuous 3D route over the lake. Watch the pines, lit cabins and reflected peaks pass by.
- Choose Flight or the original Classic view on all three desktops. The saved scene is independent of privacy and idle settings.
- Switch views in the browser demo, including while paused. Share a link to either scene.
- Test camera motion, text clearance, terrain depth and reflections. Both native web views now acknowledge the selected scene after drawing it.

## 1.0.0 · 2026-12-27

Initial public release.

- Animated pixel mountains, a setting sun and moving OMARCHY lettering.
- Local T3 Code activity with rotating task pairs, elapsed times and privacy controls.
- Rolling 30-second CPU, memory and GPU charts with one-second samples.
- Omarchy Wayland integration, a universal Mac menu-bar app and a native Windows screen saver.
- Offline demo data, a browser preview, title-free diagnostics and per-user setup.
