'use strict'

const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d', { alpha: false })
let sample = { loading: true, agents: [], metrics: [null, null, null] }
let cache = {}
const metricHistory = []
let scale, w, h
let lastFrame = -1000
let scene = 'flight'

function resize() {
  canvas.width = Math.max(1, Math.round(innerWidth * devicePixelRatio))
  canvas.height = Math.max(1, Math.round(innerHeight * devicePixelRatio))
  const frame = summitViewport(canvas.width, canvas.height)
  scale = frame.scale
  w = frame.w
  h = frame.h
  cache = { world: cache.world }
  lastFrame = -1000
}

window.updateSummit = data => {
  scene = data.scene === 'classic' ? 'classic' : 'flight'
  if (data.demo) {
    metricHistory.length = 0
    sample = { demo: true }
  } else if ('rows' in data) {
    sample = { agents: agentsFromRows(data.rows, data.private), metrics: data.metrics }
  } else {
    sample = data
  }
  if (!data.demo) recordSample(metricHistory, sample.metrics, performance.now() / 1000)
}

if (window.chrome?.webview) {
  window.chrome.webview.addEventListener('message', event => window.updateSummit(event.data))
}

function frame(now) {
  const due = scene === 'flight'
    ? flight.time(now / 1000) !== flight.time(lastFrame / 1000)
    : now - lastFrame >= 1000 / 15 - 1
  if (!sample.loading && due) {
    lastFrame = now
    c.save()
    c.setTransform(scale, 0, 0, scale, 0, 0)
    const clock = Date.now()
    const t = now / 1000
    const active = sample.demo ? demoSample(t, clock) : sample
    const draw = scene === 'flight' ? flight.draw : summit
    draw({ c, w, h, data: { history: metricHistory, ...active, now: clock }, t, cache })
    if (!window.summitReady) {
      window.summitReady = true
      window.chrome?.webview?.postMessage('painted:' + scene)
      window.webkit?.messageHandlers?.summit?.postMessage('painted:' + scene)
    }
    c.restore()
  }
  requestAnimationFrame(frame)
}
addEventListener('resize', resize)
resize()
requestAnimationFrame(frame)
