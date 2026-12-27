'use strict'

// Canvas coordinates use an 810-unit high landscape, widened for ultrawide panels.
const font = '"JetBrainsMono Nerd Font", "JetBrains Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace'
const tau = Math.PI * 2
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
const snap = (value, unit) => unit ? Math.round(value / unit) * unit : value
const pad = value => String(value).padStart(2, '0')
const percent = n => Number.isFinite(n) ? n + '%' : '—'
const units = ['CPU', 'MEM', 'GPU']
const elapsed = (agent, now) => {
  const sec = Math.max(0, Math.floor((now - agent.since) / 1000)) || 0
  return sec >= 3600 ? Math.floor(sec / 3600) + 'h ' + pad(Math.floor(sec / 60) % 60) + 'm' : pad(Math.floor(sec / 60)) + ':' + pad(sec % 60)
}
const identity = agent => [agent.name, agent.project].filter(Boolean).join(' / ')
const countLabel = data => {
  if (data.loading) return 'Connecting…'
  if (!data.agents) return 'T3 unavailable'
  if (!data.agents.length) return 'No active agents'
  return data.agents.length + (data.agents.length === 1 ? ' agent' : ' agents')
}

function randomSeed(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function pageOf(data, size, time, interval = 9) {
  const agents = data.agents || []
  const total = Math.max(1, Math.ceil(agents.length / size))
  const page = Math.floor(time / interval) % total
  const progress = time / interval % 1
  const alpha = total === 1 ? 1 : clamp(Math.min(progress, 1 - progress) * interval * 3, .12, 1)
  return { rows: agents.slice(page * size, (page + 1) * size), page, total, progress, alpha }
}

function prefix(c, value, width) {
  const chars = [...value]
  let lo = 0, hi = chars.length
  while (hi > lo) {
    const n = Math.ceil((lo + hi) / 2)
    if (c.measureText(chars.slice(0, n).join('')).width <= width) lo = n
    else hi = n - 1
  }
  return chars.slice(0, lo).join('')
}

function shortened(c, value, width) {
  if (c.measureText(value).width <= width) return value
  return prefix(c, value, width - c.measureText('…').width).trimEnd() + '…'
}

function text(c, value, x, y, size, color, align = 'left', weight = 400, width = Infinity) {
  c.fillStyle = color
  c.font = weight + ' ' + size + 'px ' + font
  c.textAlign = align
  c.textBaseline = 'middle'
  const label = width < Infinity ? shortened(c, String(value), width) : String(value)
  c.fillText(label, x, y)
}

function halo(c, x, y, radius, color) {
  const light = c.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, color)
  light.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = light
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function spinner(c, x, y, time, color, radius = 9, grid) {
  c.save()
  c.translate(x, y)
  const alpha = c.globalAlpha
  c.fillStyle = color
  const tick = Math.floor(time * 8)
  if (!grid) c.rotate(tick * tau / 8)
  for (let j = 0; j < 8; j++) {
    c.globalAlpha = alpha * (j + 1) / 8
    if (grid) {
      const angle = (tick + j) * tau / 8
      c.fillRect(snap(x + radius * Math.sin(angle), grid) - x, snap(y - radius * Math.cos(angle), grid) - y, grid, grid)
    } else {
      c.fillRect(-radius * .17, -radius * 1.22, radius * .34, radius * .58)
      c.rotate(tau / 8)
    }
  }
  c.restore()
}

// Small detached canvases cache the expensive parts of each scene.
function layer(width, height, paint, scale = 1) {
  const node = document.createElement('canvas')
  node.width = Math.ceil(width * scale)
  node.height = Math.ceil(height * scale)
  const c = node.getContext('2d')
  c.scale(scale, scale)
  paint(c)
  return node
}

// Rasterize broad gradients once. Repainting several full-resolution glows
// at every tick was particularly expensive on software Wayland compositors.
function backdrop(c, cache, w, h, paint) {
  cache.background ??= layer(w, h, paint)
  c.drawImage(cache.background, 0, 0, w, h)
}

// Portrait displays use a narrower stage so the type stays large enough to
// read. Desktop displays keep the wide, side-by-side composition.
function summitViewport(width, height) {
  const scale = width / height < 1.15
    ? Math.min(width / 760, height / 1020)
    : Math.min(width / 1240, height / 810)
  return { scale, w: width / scale, h: height / scale }
}

function smooth(value) {
  const x = clamp(value)
  return x * x * (3 - 2 * x)
}

const traceSeconds = 30

// Record arrivals, never frames. Duplicate deliveries during initial window
// setup replace the last point. A missing reading leaves a real gap.
function recordSample(history, metrics, time) {
  if (history.length && time - history.at(-1).time < .5) history.pop()
  history.push({ time, metrics: metrics.slice() })
  while (history.length > 1 && history[1].time <= time - traceSeconds) history.shift()
}
