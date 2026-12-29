'use strict'

const flight = (() => {
  const compose = (w, h, t) => renderer.compose(w, h, t, true)

  function surface(w, h) {
    const scale = Math.min(1 / 2.35, 920 / w, 600 / h)
    return renderer.surface(Math.ceil(w * scale), Math.ceil(h * scale))
  }

  function background(w, h, t, cache, view, layout) {
    const eye = renderer.camera(t)
    const world = cache.world ??= renderer.valley()
    const frame = cache.frame ??= surface(w, h)
    const horizon = frame.rows * view.horizon / h
    const sun = view.sunX / w * frame.cols

    // Cap landscape compositing cost on large displays. Use continuous
    // coordinates throughout and paint labels at the panel's native scale.
    const stage = cache.stage ??= layer(frame.cols, frame.rows, () => {})
    const c = stage.getContext('2d')
    c.save()
    c.scale(frame.cols / w, frame.rows / h)
    sky(c, w, h, t, cache, view, layout)
    sunset(c, w, t, view, layout)
    c.imageSmoothingEnabled = false
    const peaks = cache.peaks ??= renderer.landscape(w + 880, false)
    const scale = view.portrait ? 1.78 : 2.42
    const offset = -440 - eye.sin * 550 - eye.x * .37
    c.drawImage(peaks, offset, view.horizon - peaks.height * scale + 2, w + 880, peaks.height * scale)
    c.save()
    c.translate(0, view.horizon)
    c.scale(1, -.72)
    c.drawImage(peaks, offset, -peaks.height * scale, w + 880, peaks.height * scale)
    c.restore()
    renderer.flight(world, frame, t, horizon, sun, view.daylight)
    c.drawImage(frame.canvas, 0, 0, w, h)

    // Falloff at the edge of the lake keeps the moving graphs legible.
    const shade = c.createLinearGradient(0, h * .68, 0, h)
    shade.addColorStop(0, '#090d2000')
    shade.addColorStop(.57, '#090d20ce')
    shade.addColorStop(1, '#080b1bf7')
    c.fillStyle = shade
    c.fillRect(0, h * .68, w, h)
    c.save()
    c.translate(layout.x + layout.width * layout.zoom / 2, layout.top + 188 * layout.zoom)
    c.globalAlpha = smooth(view.handoff / 1.4)
    c.scale(layout.width / 525, .65)
    halo(c, 0, 0, 470, '#090a20ea')
    c.restore()
    c.restore()
    cache.stageTime = t
  }

  function draw({ c: output, w, h, t, cache, data }) {
    const { view, layout } = compose(w, h, t)
    // Paused demo controls can change the HUD without moving the camera.
    if (cache.stageTime !== t) background(w, h, t, cache, view, layout)
    output.imageSmoothingEnabled = false
    output.drawImage(cache.stage, 0, 0, w, h)
    tasks(output, t, view, data, layout)
    charts(output, w, h, t, data)
  }

  return { draw, camera: renderer.camera, compose }
})()
