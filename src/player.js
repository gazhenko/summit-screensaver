'use strict'

const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d', { alpha: false })
let sample = { loading: true, agents: [], metrics: [null, null, null] }
let cache = {}
const metricHistory = []
let scale, w, h
let lastFrame = -1000
let scene = 'flight'
let wordmark = omarchyMark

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

window.updateSummit = (data, host = 'omarchy', release) => {
  const name = desktopName(host, release)
  if (wordmark.name !== name) wordmark = makeWordmark(name)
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
  window.chrome.webview.addEventListener('message', event => window.updateSummit(event.data, 'windows'))
}

function frame(now) {
  if (!sample.loading && now - lastFrame >= 1000 / (scene === 'flight' ? 20 : 15) - 1) {
    lastFrame = now
    c.save()
    c.setTransform(scale, 0, 0, scale, 0, 0)
    const clock = Date.now()
    const t = now / 1000
    const active = sample.demo ? demoSample(t, clock) : sample
    const draw = scene === 'flight' ? flight.draw : summit
    draw({ c, w, h, data: { history: metricHistory, ...active, now: clock, wordmark }, t, cache })
    if (!window.summitReady) {
      window.summitReady = true
      document.title = 'Summit · ' + wordmark.name + ' · ' + (scene === 'flight' ? 'Flight' : 'Classic')
      const painted = 'painted:' + scene + ':' + wordmark.name
      window.chrome?.webview?.postMessage(painted)
      window.webkit?.messageHandlers?.summit?.postMessage(painted)
    }
    c.restore()
  }
  requestAnimationFrame(frame)
}
addEventListener('resize', resize)
resize()
// Accept host updates immediately, including while WebAssembly compiles.
renderer.ready.then(() => requestAnimationFrame(frame))
