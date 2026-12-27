const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { compileFunction } = require('node:vm')

// Let the real software renderer write its depth and colour buffers. The DOM
// stand-in skips only canvas compositing, which the native smoke tests cover.
function canvas(width, height) {
  return {
    width, height,
    getContext() {
      const gradient = () => ({ addColorStop() {} })
      return {
        canvas: this, createLinearGradient: gradient, createRadialGradient: gradient,
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        fillRect() {}, scale() {}, translate() {}, putImageData() {}, drawImage() {},
        fillText() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}
      }
    }
  }
}
const sources = ['graphics', 'summit', 'flight'].map(name =>
  readFileSync(join(__dirname, '../src', name + '.js'), 'utf8')).join('\n;\n')
const { flight, summitViewport, chartLayout, pixelTrace } = compileFunction(
  sources + '\nreturn { flight, summitViewport, chartLayout, pixelTrace }', ['document'])({ createElement: () => canvas() })

const onGrid = (value, unit) => Math.abs(value / unit - Math.round(value / unit)) < 1e-8

test('the camera holds each step for 100 ms and crosses the route seam without a skip', () => {
  for (let i = 0; i < 6401; i++) {
    const eye = flight.camera(i / 10)
    assert.deepEqual(flight.camera(i / 10 + .099), eye)
    assert.ok([eye.x, eye.y, eye.z].every(v => onGrid(v, .08)))
    assert.ok(onGrid(Math.atan2(eye.sin, eye.cos), 1 / 256))
    const next = flight.camera((i + 1) / 10)
    assert.ok(Math.abs(next.z - eye.z - .32) < 1e-8)
    assert.ok(eye.y > 8 && eye.y < 21)
    assert.ok(Math.abs(eye.sin - next.sin) < .008)
  }
  assert.equal(flight.camera(320).z, 1024)
})

test('Flight shares one square pixel grid across the sky, task rows and chart positions', () => {
  for (const [width, height] of [[5120, 1440], [3440, 1440], [1920, 1080], [1365, 767], [1024, 768], [800, 800], [390, 844]]) {
    const { w, h, scale } = summitViewport(width, height)
    const { pitch, unit, cols, rows } = flight.grid(w, h, width)
    assert.ok(Number.isInteger(pitch) && pitch >= 1)
    assert.ok(Math.abs(unit * scale - pitch) < 1e-8)
    assert.ok(cols * pitch >= width && cols * pitch < width + pitch)
    assert.ok(rows * pitch >= height && rows * pitch < height + pitch)
    for (let t = 0; t < 320; t += .25) {
      const { scene, view, layout } = flight.compose(w, h, t, unit)
      assert.ok([view.sunX, view.sunY, view.horizon, view.radius, layout.x, layout.top].every(v => onGrid(v, unit)))
      for (let i = 0; i < 3; i++) {
        const graph = chartLayout(w, h, t, scene, i)
        assert.ok([graph.x, graph.y, graph.width].every(v => onGrid(v, unit)))
        assert.ok(graph.x > 0 && graph.x + graph.width + 2 * unit < w)
        assert.ok(graph.y + 48 < h)
      }
      const right = layout.x + layout.width * layout.zoom
      const bottom = layout.top + 273 * layout.zoom
      const dx = Math.max(0, layout.x - view.sunX, view.sunX - right)
      const dy = Math.max(0, layout.top - view.sunY, view.sunY - bottom)
      assert.ok(layout.x >= 0 && right <= w && layout.top >= 20 && bottom < view.horizon)
      assert.ok(Math.hypot(dx, dy) > view.radius + 20)
    }
  }
})

test('the flight projects real depth and reflections, reuses its buffers and can repaint a paused frame', () => {
  const c = canvas(1440, 810).getContext()
  const cache = {}
  const data = { agents: [], metrics: [null, null, null] }
  const render = t => flight.draw({ c, cache, data, w: 1440, h: 810, t })
  render(2)
  const { world, frame } = cache
  const first = frame.pixels.slice()
  assert.ok(frame.depth.some(d => d < 40))
  assert.ok(frame.depth.some(d => d > 110 && Number.isFinite(d)))
  assert.ok(frame.mirrorDepth.some(d => Number.isFinite(d)))
  assert.ok(frame.pixels.slice(0, frame.cols).every(p => p === 0))
  assert.ok(frame.pixels.slice(-frame.cols).every(p => p !== 0))
  render(2.099)
  assert.deepEqual(frame.pixels, first)
  render(2.1)
  assert.equal(frame, cache.frame)
  assert.equal(world, cache.world)
  assert.ok(frame.pixels.some((p, i) => p !== first[i]))
  render(2)
  assert.deepEqual(frame.pixels, first)
})

test('pixel chart segments snap to whole cells and preserve gaps in the sample history', () => {
  const c = canvas().getContext()
  const columns = new Set()
  c.fillRect = (x, y, w, h) => {
    assert.ok([x, y, w, h].every(v => onGrid(v, 3)))
    assert.ok(x >= 0 && x <= 180 && w === 3 && h >= 0)
    if (c.fillStyle === '#fff') columns.add(x)
  }
  const points = [[-1, 50], [1, 80], [2, null], [3, 46], [4, 45], [28, 11], [29, 64]]
  pixelTrace(c, points.map(([time, value]) => ({ time, metrics: [value] })), 0, 30, 180, 54, '#fff', 3)
  assert.deepEqual([...columns], [0, 3, 6, 18, 21, 24, 168, 171, 174, 177, 180])
})
