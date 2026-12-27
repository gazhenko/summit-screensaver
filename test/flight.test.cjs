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
const { flight, summitViewport, chartLayout, charts } = compileFunction(
  sources + '\nreturn { flight, summitViewport, chartLayout, charts }', ['document'])({ createElement: () => canvas() })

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
      const { view, layout } = flight.compose(w, h, t, unit)
      assert.ok([view.sunX, view.sunY, view.horizon, view.radius, layout.x, layout.top].every(v => onGrid(v, unit)))
      const graph = chartLayout(w, h, t, unit)
      assert.equal(graph.cols, cols)
      assert.ok(graph.heads.every(Number.isInteger))
      assert.ok([graph.base, graph.nameY, graph.percentageY].every(v => onGrid(v, unit)))
      assert.ok(graph.base - graph.rows * unit > view.horizon)
      assert.ok(graph.base + graph.nameY + 18 < h)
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

test('each metric wraps across both edges and its percentage and name stay below the latest point', () => {
  const c = canvas(1440, 810).getContext()
  const cache = {}
  const grid = 3
  const layout = chartLayout(1440, 810, 30, grid)
  const labels = []
  let origin
  c.translate = (x, y) => { origin = { x, y } }
  c.fillText = (title, x, y) => labels.push([title, x + origin.x, y + origin.y])
  c.fillRect = (...rect) => assert.ok(rect.every(n => onGrid(n, grid)))
  const draw = (metrics, t = 30) => {
    labels.length = 0
    const history = Array.from({ length: 31 }, (_, time) => ({ time, metrics }))
    charts(c, 1440, 810, t, cache, { grid }, { metrics, history })
    return cache.flightTrace.image
  }
  const names = ['CPU', 'MEM', 'GPU']
  for (let i = 0; i < 3; i++) {
    const metrics = [null, null, null]
    for (const value of [0, 37, 100]) {
      metrics[i] = value
      const image = draw(metrics)
      const row = layout.rows - Math.round(layout.rows * value / 100)
      const alpha = x => image.data[4 * (row * layout.cols + x) + 3]
      const head = layout.heads[i]
      assert.ok(alpha(0) && alpha(layout.cols - 1) && alpha(head))
      assert.equal(alpha(head + 1), 0)
      const x = (head + .5) * grid
      const y = layout.base - (layout.rows - row) * grid
      assert.deepEqual(labels[i * 2], [value + '%', x, y + layout.percentageY])
      assert.deepEqual(labels[i * 2 + 1], [names[i], x, y + layout.nameY])
    }
  }
  draw([80, 20, 10], 33)
  assert.deepEqual(labels.map(([label]) => label), ['—', 'CPU', '—', 'MEM', '—', 'GPU'])
})

test('coincident traces retain all three colours and clear the shared buffer on signal loss', () => {
  const c = canvas(1440, 810).getContext()
  const cache = {}
  const grid = 3
  const layout = chartLayout(1440, 810, 30, grid)
  const draw = metrics => {
    const history = Array.from({ length: 31 }, (_, time) => ({ time, metrics }))
    charts(c, 1440, 810, 30, cache, { grid }, { metrics, history })
    return cache.flightTrace.image
  }
  const image = draw([50, 50, 50])
  const colors = new Set()
  const row = layout.rows - Math.round(layout.rows / 2)
  for (let col = 0; col < layout.cols; col++) {
    const k = 4 * (row * layout.cols + col)
    const [r, g, b, a] = image.data.subarray(k, k + 4)
    assert.ok(a > 0)
    colors.add(b > r ? 'violet' : b > g ? 'rose' : 'amber')
  }
  assert.deepEqual(colors, new Set(['amber', 'rose', 'violet']))
  assert.equal(draw([null, null, null]), image)
  assert.ok(image.data.every(v => !v))
})
