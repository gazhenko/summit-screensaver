const { before, test } = require('node:test')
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
        fillRect() {}, translate() {}, putImageData() {}, drawImage() {},
        scale(x, y) { this.canvas.initialScale ??= { x, y } },
        fillText() {}, setLineDash() {}, save() {}, restore() {}, beginPath() {}, fill() {}, rect() {}, clip() {}
      }
    }
  }
}
const sources = ['graphics', 'lettering', 'blood', 'renderer', 'summit', 'flight'].map(name =>
  readFileSync(join(__dirname, '../src', name + '.js'), 'utf8')).join('\n;\n')
class ImageData {
  constructor(data, width, height) {
    assert.equal(data.length, width * height * 4)
    this.data = data
  }
}

const { renderer, flight, summitViewport, summit } = compileFunction(
  sources + '\nreturn { renderer, flight, summitViewport, summit }', ['document', 'ImageData'])({ createElement: canvas }, ImageData)
before(() => renderer.ready)

test('the camera glides continuously through the route seam and stays above the lake', () => {
  let previous = flight.camera(0)
  for (let i = 1; i <= 12801; i++) {
    const eye = flight.camera(i / 20)
    const distance = Math.hypot(eye.x - previous.x, eye.y - previous.y, eye.z - previous.z)
    assert.ok(distance > .15 && distance < .22)
    assert.ok(Math.abs(eye.z - previous.z - .16) < 1e-9)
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
  assert.equal(cache.background.width, 1)
  assert.equal(cache.background.height, 810)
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

test('Flight and Classic share a single five-minute solar orbit with no camera bob', () => {
  for (const [width, height] of [[3440, 1440], [1365, 767], [390, 844]]) {
    const { w, h } = summitViewport(width, height)
    for (const render of [t => renderer.compose(w, h, t, false).view, t => flight.compose(w, h, t).view]) {
      let previous = render(0), direction, rises = 0, sets = 0
      for (let tick = 1; tick <= 6000; tick++) {
        const t = tick / 20
        const sun = render(t)
        const repeat = render(t + 300)
        for (const field of ['sunX', 'sunY', 'daylight']) {
          assert.ok(Math.abs(sun[field] - repeat[field]) < 1e-8)
        }
        const step = sun.sunY - previous.sunY
        assert.ok(Math.abs(step) < .25)
        assert.ok(Math.abs(sun.sunX - previous.sunX) < w * .0004)
        assert.ok(sun.sunX >= sun.radius && sun.sunX <= w - sun.radius)
        if (Math.abs(step) > 1e-8) {
          if (step > 0 && direction === -1) sets++
          if (step < 0 && direction === 1) rises++
          direction = Math.sign(step)
        }
        previous = sun
      }
      assert.equal(rises, 1)
      assert.equal(sets, 1)
    }
  }
})

// All four buffers from the original seeded JS renderer, including the
// mirrored depth map, before the sky and native-resolution text are drawn.
test('Blood matches the Flight reference frames through dusk and the route seam', () => {
  const { createHash } = require('node:crypto')
  const cache = {}, c = canvas().getContext()
  const data = { agents: [], metrics: [null, null, null] }
  for (const [t, expected] of [
    [2, '5eaea8a34cd76fce7deb35d5e4450e637b105465b35a6a355c1544d85b8b8b41'],
    [116, '1b7cd89d48b617005e522ba564f9d9bd2314c7980c31fb078532ff8f6c3ba1c8'],
    [319.95, '3cd0ce3572a8103cde6d00e7d95bd8a705512418d3d4d79a36bd8a2b8f8ed2ee'],
    [320, 'fc9d9ed2074771b6bff0cef2f48a860d177fc17bbb5e3334f3e74e3239b4bdd6']
  ]) {
    flight.draw({ c, cache, data, w: 1440, h: 810, t })
    const hash = createHash('sha256')
    for (const key of ['pixels', 'depth', 'mirror', 'mirrorDepth']) hash.update(cache.frame[key])
    assert.equal(hash.digest('hex'), expected)
  }
})

test('Classic fills every pixel of its rounded layer on fractional viewports', () => {
  const c = canvas().getContext()
  const data = { agents: [], metrics: [null, null, null] }
  for (const [width, height] of [[2400, 882], [390, 844], [1920, 1080]]) {
    const { w, h } = summitViewport(width, height)
    const cache = {}
    summit({ c, data, w, h, cache, t: 2 })
    const stage = cache.classic
    assert.ok(Math.abs(w * stage.initialScale.x - stage.width) < 1e-9)
    assert.ok(Math.abs(h * stage.initialScale.y - stage.height) < 1e-9)
  }
})

test('changing scenes and resizing rebind the shared raster without leaking stale frames', () => {
  const c = canvas().getContext()
  const data = { agents: null, metrics: [null, null, null] }
  const args = { c, data, w: 760, h: 1645, cache: {}, t: 5 }
  flight.draw(args)
  const { frame, world } = args.cache
  const first = frame.pixels.slice()
  assert.equal(frame.raster.data.buffer, frame.pixels.buffer)
  assert.equal(frame.depth.buffer, frame.pixels.buffer)
  let uploads = 0
  frame.ctx.putImageData = () => uploads++
  flight.draw(args)
  assert.equal(uploads, 0)
  summit(args)
  const water = args.cache.ripples.pixels.slice()
  assert.ok(water.some(p => p !== water[0]))
  const wide = { ...args, cache: { world }, w: 2880, h: 810 }
  summit(wide)
  flight.draw(wide)
  assert.equal(wide.cache.world, world)
  assert.equal(wide.cache.frame.cols, 920)
  flight.draw({ ...args, t: 6 })
  flight.draw(args)
  assert.equal(uploads, 2)
  assert.deepEqual(frame.pixels, first)
  summit({ ...args, t: 6 })
  assert.ok(args.cache.ripples.pixels.some((p, i) => p !== water[i]))
  summit(args)
  assert.deepEqual(args.cache.ripples.pixels, water)
})
