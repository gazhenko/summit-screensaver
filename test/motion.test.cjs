const { before, test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

const scene = vm.createContext({ atob })
for (const file of ['graphics', 'lettering', 'demo', 'blood', 'renderer', 'summit']) {
  vm.runInContext(readFileSync(join(__dirname, '../src', file + '.js'), 'utf8'), scene)
}

const { compose, ready } = vm.runInContext('renderer', scene)
before(() => ready)

test('the original Omarchy blocks ripple in place and fade at the sky handoff', () => {
  function draw(time, handoff) {
    let sx, sy
    const cells = []
    let fills = 0
    const c = {
      save() {}, restore() {},
      scale(x, y) { sx = x; sy = y },
      createLinearGradient() { return { addColorStop() {} } },
      beginPath() {}, fill() { fills++ },
      rect(x, y, w, h) {
        assert.ok((x + w) * sx < 367, 'clear of the agent count')
        assert.ok((y + h) * sy < 95, 'clear of the first task')
        if (w >= 1 && h >= 1) cells.push({ x, y, alpha: this.globalAlpha })
      }
    }
    scene.logoType(c, time, handoff)
    assert.equal(fills, 2)
    return cells.sort((a, b) => Math.round(a.y) - Math.round(b.y) || a.x - b.x)
  }
  const a = draw(2, 1)
  // Preserve the lower half blocks at the top of M and the descender of R.
  assert.equal(a.length, 738)
  assert.deepEqual(a.filter(p => Math.round(p.y) === 1).map(p => p.x), [17, 18, 19])
  assert.deepEqual(a.filter(p => Math.round(p.y) === 19).map(p => p.x), [39, 40, 41, 45])
  assert.ok(a.every(p => p.alpha === 1))
  assert.ok(draw(116, 0).every(p => p.alpha === 0))
  assert.ok(draw(2.5, 1).some((p, i) => p.y !== a[i].y))
  assert.deepEqual(draw(2, 1), a)
})

test('live charts preserve missing values and keep a 30-second window without pre-filling', () => {
  const history = []
  scene.recordSample(history, [10, 20, null], 0)
  assert.deepEqual(history.map(entry => entry.metrics), [[10, 20, null]])
  scene.recordSample(history, [19, 20, null], .1)
  assert.equal(history.length, 1)
  assert.equal(history[0].metrics[0], 19)
  for (let time = 1; time <= 64; time++) scene.recordSample(history, [time, 20, null], time)
  assert.equal(history[0].time, 34)
  assert.equal(history.at(-1).time, 64)
  assert.ok(history.every(point => point.metrics[2] === null))
})

test('explicit demo mode supplies a repeatable trace at one-second intervals', () => {
  const sample = scene.demoSample(7, 9999)
  assert.equal(sample.history.length, 31)
  assert.deepEqual(sample.metrics, scene.demoSample(7.9).metrics)
  assert.notDeepEqual(sample.metrics, scene.demoSample(8).metrics)
  assert.deepEqual(sample.history.at(-1).metrics, sample.metrics)
  assert.ok(sample.history.every((point, i) => point.time === i - 23))
})

test('moving labels clear the sun and all three traces stay on screen throughout day and dusk', () => {
  for (const [width, height] of [[3440, 1440], [1920, 1080], [1024, 768], [800, 800], [760, 1020], [390, 844]]) {
    const { w, h } = scene.summitViewport(width, height)
    const positions = []
    for (let t = 0; t < 300; t += .25) {
      const { view, layout: pos } = compose(w, h, t, false)
      const right = pos.x + pos.width * pos.zoom
      const bottom = pos.top + 273 * pos.zoom
      assert.ok(pos.x >= 0 && pos.top > 12 && right <= w)
      const dx = Math.max(pos.x - view.sunX, view.sunX - right, 0)
      const dy = Math.max(pos.top - view.sunY, view.sunY - bottom, 0)
      assert.ok(Math.hypot(dx, dy) > view.radius)
      const group = [[pos.x, pos.top]]
      const chart = scene.chartLayout(w, h, t)
      assert.ok(chart.base - chart.height > view.horizon)
      assert.ok(chart.base + chart.nameY + 18 < h)
      const half = 54 * chart.size
      let edge = 0
      for (const center of chart.heads) {
        assert.ok(center - half > edge && center + half < w)
        edge = center + half
        group.push([center, chart.base])
      }
      positions.push(group)
    }
    // Even when only a single agent is active, no label stays put for a page.
    for (let start = 0; start < positions.length; start += 40) {
      const page = positions.slice(start, start + 40)
      page[0].forEach(([x, y], i) => {
        assert.ok(page.some(group => Math.hypot(group[i][0] - x, group[i][1] - y) > 12))
      })
    }
  }
})

function series(points, t) {
  const history = points.map(([time, value]) => ({ time, metrics: [value] }))
  const data = { history, metrics: history.at(-1)?.metrics || [null] }
  const layout = { length: 600, height: 100, base: 100, heads: [120] }
  return scene.traceSeries(data, 0, t, layout)
}

test('the newest point eases with its label while percentages report real arrivals immediately', () => {
  const history = [[0, 10], [1, 70]]
  for (const [time, y] of [[1, 90], [1.16, 60], [1.32, 30], [1.6, 30]]) {
    const line = series(history, time)
    assert.equal(line.value, 70)
    assert.ok(Math.abs(line.y - y) < 1e-8)
    assert.equal(line.points.at(-1).x, 0)
    assert.equal(line.points.at(-1).y, line.y)
  }
  const a = scene.chartLayout(1440, 810, 2)
  const b = scene.chartLayout(1440, 810, 2.05)
  assert.ok(a.heads.every((x, i) => x !== b.heads[i]))
  assert.notEqual(a.base, b.base)
})

test('missing readings and timeouts break the line and suppress easing across the gap', () => {
  const points = [[0, 20], [1, 50], [2, null], [3, 40], [9, 70]]
  const line = series(points, 9.1)
  assert.deepEqual(Array.from(line.points, p => p.move), [true, false, true, true, false])
  assert.equal(line.y, 30)
  assert.equal(series(points, 12).value, null)
  assert.equal(series(points.slice(0, 3), 2).value, null)
  assert.equal(series([], 0).points.length, 0)
})

test('history fills from the tip, spans the full width at six seconds, then rolls over 30 seconds', () => {
  const points = Array.from({ length: 31 }, (_, i) => [i, i])
  assert.ok(series(points.slice(0, 1), 0).points.every(p => p.x === 0))
  assert.equal(series(points.slice(0, 7), 6).points[0].x, -600)
  assert.equal(series(points, 30).points[0].x, -600)
  assert.equal(series(points, 30).points[15].x, -300)
})

test('new CPU, memory and GPU samples keep the same marker size and brightness', () => {
  const metrics = [0, 52, 100]
  const data = { metrics, history: [{ time: 1, metrics }] }
  function paint(t) {
    const layout = scene.chartLayout(1440, 810, t)
    const marks = []
    const c = {
      save() {}, restore() {}, translate() {}, fillText() {},
      createRadialGradient() { assert.fail('metric markers must not bloom') },
      fillRect(...rect) { marks.push([this.fillStyle, this.globalAlpha, ...rect]) }
    }
    metrics.forEach((_, i) => scene.chartLabel(c, layout, i, scene.traceSeries(data, i, t, layout)))
    return marks
  }
  // Compare local paint commands so the markers can still move with the data.
  const settled = paint(1.95)
  for (const t of [1, 1.1, 1.35, 1.6]) assert.deepEqual(paint(t), settled)
})

test('each trace wraps at the edge and its two labels follow the moving tip', () => {
  const w = 1440, h = 810, t = 10.16
  const history = Array.from({ length: 11 }, (_, time) => ({
    time, metrics: time === 10 ? [90, 60, 30] : [10, 20, 30]
  }))
  const data = { history, metrics: history.at(-1).metrics }
  const layout = scene.chartLayout(w, h, t)
  const stack = [], strokes = [], labels = []
  let x = 0, y = 0, start, end
  const gradient = () => ({ addColorStop() {} })
  const c = {
    save() { stack.push([x, y]) },
    restore() { [x, y] = stack.pop() },
    translate(dx, dy) { x += dx; y += dy },
    moveTo(dx) { start = x + dx },
    lineTo(dx) { end = x + dx },
    stroke() { strokes.push([start, end]) },
    fillText(label, dx, dy) { labels.push([label, x + dx, y + dy]) },
    beginPath() {}, fillRect() {}, setLineDash() {},
    createLinearGradient: gradient, createRadialGradient: gradient
  }
  scene.charts(c, w, h, t, data)
  for (const [i, name] of ['CPU', 'MEM', 'GPU'].entries()) {
    const line = scene.traceSeries(data, i, t, layout)
    assert.ok(strokes.some(([start, end]) => start < 0 && end === line.x))
    assert.ok(strokes.some(([start, end]) => start < w && end === w + line.x))
    assert.deepEqual(labels[2 * i], [line.value + '%', line.x, line.y + layout.percentageY])
    assert.deepEqual(labels[2 * i + 1], [name, line.x, line.y + layout.nameY])
  }
})
