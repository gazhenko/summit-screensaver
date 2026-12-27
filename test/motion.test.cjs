const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

const scene = vm.createContext({})
for (const file of ['graphics', 'demo', 'summit']) {
  vm.runInContext(readFileSync(join(__dirname, '../src', file + '.js'), 'utf8'), scene)
}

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
    const { w, h, scale } = scene.summitViewport(width, height)
    const grid = Math.max(1, Math.round(2.2 * scale)) / scale
    const positions = []
    for (let t = 0; t < 120; t += .25) {
      const view = scene.scenery(w, h, t)
      const pos = scene.taskLayout(w, h, t, view)
      const right = pos.x + pos.width * pos.zoom
      const bottom = pos.top + 273 * pos.zoom
      assert.ok(pos.x >= 0 && pos.top > 12 && right <= w)
      const dx = Math.max(pos.x - view.sunX, view.sunX - right, 0)
      const dy = Math.max(pos.top - view.sunY, view.sunY - bottom, 0)
      assert.ok(Math.hypot(dx, dy) > view.radius)
      const group = [[pos.x, pos.top]]
      const chart = scene.chartLayout(w, h, t, grid)
      assert.ok(chart.base - chart.rows * grid > view.horizon)
      assert.ok(chart.base + chart.nameY + 18 < h)
      const half = 54 * chart.size
      let edge = 0
      for (const head of chart.heads) {
        const center = (head + .5) * grid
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

test('traces connect real arrivals, break on unavailable sensors and expire after a delay', () => {
  const line = new Int16Array(61)
  const points = [[-1, 50], [1, 80], [2, null], [3, 46], [4, 45], [28, 11], [29, 64]]
  const history = points.map(([time, value]) => ({ time, metrics: [value] }))
  scene.traceColumns(line, history, 0, 30, 100)
  assert.deepEqual([...line.keys()].filter(k => line[k] >= 0), [0, 1, 2, 6, 7, 8, 56, 57, 58, 59, 60])
  assert.equal(line[0], 65)
  assert.equal(line.at(-1), 64)
  scene.traceColumns(line, history, 0, 32, 100)
  assert.equal(line.at(-1), -1)
  scene.traceColumns(line, [], 0, 32, 100)
  assert.ok(line.every(v => v === -1))
})

test('a single real sample starts at the tip, then six seconds of samples span the chart', () => {
  const line = new Int16Array(121)
  const history = Array.from({ length: 7 }, (_, time) => ({ time, metrics: [time * 10] }))
  scene.traceColumns(line, history.slice(0, 1), 0, 0, 100)
  assert.ok(line.slice(0, -1).every(v => v === -1))
  assert.equal(line.at(-1), 0)
  scene.traceColumns(line, history, 0, 6, 100)
  assert.ok(line.every((v, k) => v === Math.round(k / 2)))
})
