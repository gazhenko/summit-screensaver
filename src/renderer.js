'use strict'

// One WebAssembly instance per document. Only dimensions, animation time and
// pixels cross this boundary. Task data stays with the native-scale Canvas HUD.
const renderer = (() => {
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(summitBinary)
    : Uint8Array.from(atob(summitBinary), ch => ch.charCodeAt(0))
  // Some Qt WebEngine versions cap synchronous compilation at 4 KiB.
  let api, memory, info
  const ready = WebAssembly.instantiate(bytes).then(({ instance }) => {
    api = instance.exports
    api.__wasm_call_ctors?.()
    memory = api.memory
    info = allocate(11 * 8)
  })
  let world
  let buffer = 0, capacity = 0

  function allocate(bytes) {
    const address = api.blood_alloc(bytes, 16) >>> 0
    if (!address) throw new Error('Summit could not allocate a drawing buffer')
    return address
  }

  function camera(t) {
    api.summit_camera(info, 5, t)
    const [x, y, z, sin, cos] = new Float64Array(memory.buffer, info, 5)
    return { x, y, z, sin, cos }
  }

  function compose(w, h, t, flight) {
    api.summit_scene(info, 11, w, h, t, flight)
    const [horizon, sunX, sunY, radius, daylight, side, handoff, x, top, zoom, width] =
      new Float64Array(memory.buffer, info, 11)
    const view = { portrait: w / h < 1.15, horizon, sunX, sunY, radius, daylight, side, handoff }
    return { view, layout: { x, top, zoom, width } }
  }

  function surface(cols, rows) {
    const canvas = layer(cols, rows, () => {})
    return { canvas, ctx: canvas.getContext('2d'), cols, rows, size: cols * rows }
  }

  // Layers are uploaded sequentially. Reuse the largest allocation across
  // scene changes and resizes, and refresh views if memory.grow detached them.
  function reserve(bytes) {
    if (bytes > capacity) {
      if (buffer) api.blood_free(buffer, capacity)
      buffer = allocate(bytes)
      capacity = bytes
    }
    return buffer
  }

  function upload(frame, address, flight = false) {
    const { cols, rows, size } = frame
    if (frame.pixels?.buffer !== memory.buffer || frame.pixels.byteOffset !== address) {
      frame.pixels = new Uint32Array(memory.buffer, address, size)
      frame.raster = new ImageData(new Uint8ClampedArray(memory.buffer, address, size * 4), cols, rows)
      if (flight) {
        frame.depth = new Float32Array(memory.buffer, address + size * 4, size)
        frame.mirror = new Uint32Array(memory.buffer, address + size * 8, size)
        frame.mirrorDepth = new Float32Array(memory.buffer, address + size * 12, size)
      }
    }
    frame.ctx.putImageData(frame.raster, 0, 0)
  }

  function landscape(width, foreground) {
    const frame = surface(Math.round(width / 2.6), foreground ? 163 : 116)
    const p = reserve(frame.size * 4)
    api.summit_landscape(p, frame.size, frame.cols, foreground)
    upload(frame, p)
    return frame.canvas
  }

  function lake(cache, w, t, sun, daylight) {
    const frame = cache.ripples ??= surface(Math.ceil(w / 2), 71)
    const p = reserve(frame.size * 4)
    api.summit_lake(p, frame.size, frame.cols, w, t, sun, daylight)
    upload(frame, p)
    return frame.canvas
  }

  function valley() {
    if (!world) world = api.summit_valley()
    if (!world) throw new Error('Summit could not initialise the valley')
    return world
  }

  function flight(id, frame, t, horizon, sun, daylight) {
    const { cols, rows, size } = frame
    const p = reserve(size * 16)
    api.summit_flight(id, cols, rows, t, horizon, sun, daylight,
      p, size, p + size * 4, size, p + size * 8, size, p + size * 12, size)
    upload(frame, p, true)
  }

  return { ready, camera, compose, surface, landscape, lake, valley, flight }
})()
