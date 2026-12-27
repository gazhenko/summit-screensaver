const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { compileFunction } = require('node:vm')

// Let the real software renderer write its depth and colour buffers. The DOM
// stand-in skips only canvas compositing, which the native smoke tests cover.
function canvas() {
  return {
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
const { flight, summitViewport } = compileFunction(
  sources + '\nreturn { flight, summitViewport }', ['document'])({ createElement: canvas })

test('the camera glides continuously through the route seam and stays above the lake', () => {
  let previous = flight.camera(0)
  for (let i = 1; i <= 12801; i++) {
    const eye = flight.camera(i / 20)
    const distance = Math.hypot(eye.x - previous.x, eye.y - previous.y, eye.z - previous.z)
    assert.ok(distance > .15 && distance < .22)
    assert.ok(eye.y > 8 && eye.y < 21)
    assert.ok(Math.abs(eye.sin - previous.sin) < .004)
    previous = eye
  }
})

test('Flight keeps moving task rows clear of the sun on wide, square and portrait screens', () => {
  for (const [width, height] of [[5120, 1440], [3440, 1440], [1920, 1080], [1024, 768], [800, 800], [390, 844]]) {
    const { w, h } = summitViewport(width, height)
    for (let t = 0; t < 320; t += .25) {
      const { view, layout } = flight.compose(w, h, t)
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
  const c = canvas().getContext()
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
  render(2.25)
  assert.equal(frame, cache.frame)
  assert.equal(world, cache.world)
  assert.ok(frame.pixels.some((p, i) => p !== first[i]))
  render(2)
  assert.deepEqual(frame.pixels, first)
})
