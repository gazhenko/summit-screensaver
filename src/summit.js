'use strict'

// Make room in the sky for the moving type without drawing a panel.
function clearing(layout, x, y, extra = 0) {
  const dx = Math.max(layout.x - x - extra, x - layout.x - layout.width * layout.zoom)
  const dy = Math.max(layout.top - y, y - layout.top - 274 * layout.zoom)
  return .16 + .84 * smooth(Math.max(dx, dy) / 88)
}

function sky(c, w, h, t, cache, scene, layout) {
  const { horizon, sunX, sunY, daylight, portrait } = scene
  const base = h * (portrait ? .7 : .678)
  backdrop(c, cache, w, h, g => {
    const gradient = g.createLinearGradient(0, base - 560, 0, base)
    gradient.addColorStop(0, '#0a0f25')
    gradient.addColorStop(.46, '#221b46')
    gradient.addColorStop(.7, '#503064')
    gradient.addColorStop(1, '#ed797c')
    g.fillStyle = gradient
    g.fillRect(0, 0, g.canvas.width, g.canvas.height)
  })
  const radius = Math.min(w * .49, 760)
  cache.glow ??= layer(radius * 2, radius * 2, g => {
    halo(g, radius, radius, radius, '#ff6b7766')
    halo(g, radius, radius - 70, 225, '#ff94446b')
  }, .5)
  c.globalAlpha = .15 + .85 * daylight
  c.drawImage(cache.glow, sunX - radius, Math.min(sunY + 46, horizon) - radius, radius * 2, radius * 2)
  c.globalAlpha = .34 * (1 - daylight)
  c.fillStyle = '#090e29'
  c.fillRect(0, 0, w, horizon)

  const rand = randomSeed(77)
  for (let i = 0; i < w * base / 1800; i++) {
    const bright = rand()
    const sx = (rand() * w + t * (.9 + bright)) % w
    const sy = rand() * (base - 110)
    c.globalAlpha = clearing(layout, sx, sy) * (.23 + bright * .77) * (.64 + Math.cos(t * (.5 + bright) + i) * .31)
    c.fillStyle = bright > .89 ? '#ffe0b5' : '#e3c5ff'
    c.fillRect(sx, sy, 2, 2)
    if (bright > .965) {
      c.fillRect(sx - 3, sy, 8, 2)
      c.fillRect(sx, sy - 3, 2, 8)
    }
  }
  for (let i = 0; i < 3; i++) {
    const f = (t * .078 + i * .31 + .87) % 1
    if (f > .23) continue
    const px = w * (.66 + i * .134) - f * 1160, py = base * (.05 + i * .14) + f * 625
    c.globalAlpha = clearing(layout, px, py, 72) * .85 * Math.sin(f / .23 * Math.PI)
    for (let j = 0; j < 24; j++) {
      c.fillStyle = j < 2 ? '#fff1cc' : j < 9 ? '#ffadbf' : '#dd95bd77'
      c.fillRect(px + j * 3, py - j * 1.5, 3, j < 2 ? 4 : 2)
    }
  }
  c.globalAlpha = 1
}

function sunset(c, w, t, { sunX, sunY, radius, horizon }, layout) {
  const disc = c.createLinearGradient(0, sunY - radius, 0, sunY + radius)
  disc.addColorStop(0, '#ffedac')
  disc.addColorStop(.45, '#ffb179')
  disc.addColorStop(.8, '#ff796d')
  disc.addColorStop(1, '#fe5272')
  c.fillStyle = disc
  for (let j = -radius; j < radius && sunY + j < horizon; j += 2) {
    if (j > -40 && (j + 40) % 20 < 2 + (j + 40) * .066) continue
    const dx = Math.round(Math.sqrt(radius ** 2 - j ** 2) / 2) * 2
    c.fillRect(sunX - dx, sunY + j, dx * 2, 2.4)
  }
  const rand = randomSeed(932)
  for (let i = 0; i < w / 32; i++) {
    const x = (rand() * w + t * (2 + rand() * 6)) % (w + 110) - 110
    const y = horizon - 125 - Math.floor(rand() * 79) * 3
    c.globalAlpha = clearing(layout, x, y, 110)
    c.fillStyle = i % 2 ? '#f9979c42' : '#ffca9340'
    c.fillRect(x, y, rand() * 106 + 10, 2 + Math.floor(rand() * 2) * 3)
  }
  c.globalAlpha = 1
}

function lake(c, w, h, t, cache, { horizon, sunX, daylight }) {
  c.imageSmoothingEnabled = false
  const mountains = cache.mountains ??= renderer.landscape(w + 52, false)
  const forest = cache.forest ??= renderer.landscape(w + 112, true)
  c.drawImage(mountains, Math.sin(t * .13) * 24 - 26, horizon - mountains.height * 2.6, w + 52, mountains.height * 2.6)
  c.fillStyle = '#392450'
  c.fillRect(0, horizon, w, h - horizon)
  const ripples = renderer.lake(cache, w, t, sunX, daylight)
  c.drawImage(ripples, 0, horizon, w, ripples.height * 2)
  c.drawImage(forest, Math.sin(t * .13) * 54 - 56, horizon - 130, w + 112, forest.height * 2.6)
  c.fillStyle = '#090d20'
  c.fillRect(0, horizon + 254, w, h)
}

function tasks(c, t, scene, data, layout) {
  const { x, top, zoom, width } = layout
  const { rows, page, total, progress, alpha } = pageOf(data, 2, t + 3, 10)
  const reveal = smooth((scene.handoff - .06) / .65)
  c.save()
  c.translate(x, top)
  c.scale(zoom, zoom)
  logoType(c, t, scene.handoff, data.wordmark)
  c.globalAlpha = reveal
  text(c, countLabel(data).toUpperCase(), 367, 28, 20, '#ffd592', 'left', 700)
  if (total > 1) {
    const count = Math.min(total, 10)
    for (let i = 0; i < count; i++) {
      c.fillStyle = '#715c80'
      c.fillRect(367 + i * 18, 46, 14, 3)
      if (i !== page % count) continue
      c.fillStyle = '#ffc18c'
      c.fillRect(367 + i * 18, 46, Math.max(2, progress * 14), 3)
    }
  }
  c.globalAlpha = alpha * reveal
  rows.forEach((a, j) => {
    const y = 122 + j * 99 + Math.sin(t * .85 + j * 1.8) * 3
    const available = width - 36
    spinner(c, 10, y - 1, t + j * .35, j ? '#d7aeef' : '#ffb581', 10)
    const size = clamp(available / (a.title.length * .61), 23, 28)
    text(c, a.title, 36, y, size, '#fff1e3', 'left', 700, available)
    const activity = a.action + ' · ' + elapsed(a, data.now)
    c.font = '400 19px ' + font
    const leftWidth = Math.min(available - c.measureText(activity).width - 31, c.measureText(identity(a)).width)
    text(c, identity(a), 36, y + 38, 19, '#e1c5eb', 'left', 400, leftWidth)
    text(c, activity, 36 + leftWidth + 30, y + 38, 19, '#ffce9d', 'left', 400, available - leftWidth - 29)
  })
  c.restore()
}

const metricColors = ['#ffc17a', '#ff819f', '#b39bff']
const readingTimeout = 2.5

function chartLayout(w, h, t) {
  const size = w < 1000 ? 1.14 : 1
  const percentageY = 33 * size, nameY = 56 * size
  const margin = clamp(h * .082, nameY + 32, 116)
  const base = h - margin + 9 * Math.sin(t * .32)
  const heads = units.map((_, i) => {
    const drift = .061 * Math.sin(t * (.24 + .025 * i) + i * 3.07 - .61)
    return w * ((i + .5) / units.length + drift)
  })
  return { heads, base, size, percentageY, nameY, height: Math.min(210, h * .155), length: w - 16 }
}

// Keep the exact sensor samples. Ease only the leading point and its label
// during the first fraction of a second after a new reading arrives.
function traceSeries(data, i, t, layout) {
  const history = data.history || []
  const latest = history.at(-1)
  const age = latest ? Math.max(0, t - latest.time) : 0
  const value = age > readingTimeout ? null : data.metrics[i]
  const level = n => layout.base - layout.height * clamp(n / 100)
  let y = Number.isFinite(value) ? level(value) : layout.base
  const previous = history.at(-2)
  if (Number.isFinite(value) && Number.isFinite(previous?.metrics[i]) &&
      latest.time - previous.time <= readingTimeout && age < .32) {
    y += (level(previous.metrics[i]) - y) * (1 - smooth(age / .32))
  }

  // Negative x is time before this sensor's star. A missing reading or
  // prolonged silence starts a separate path, even across the screen edge.
  const seconds = history.length ? clamp(t - history[0].time, 6, traceSeconds) : 6
  const points = []
  let last
  for (const reading of history) {
    const n = reading.metrics[i]
    if (!Number.isFinite(n) || t - reading.time > seconds + readingTimeout) {
      last = null
      continue
    }
    const x = -Math.max(0, t - reading.time) * layout.length / seconds
    const move = !last || reading.time - last.time > readingTimeout
    points.push({ x, y: reading === latest && Number.isFinite(value) ? y : level(n), move })
    last = reading
  }
  if (last && Number.isFinite(value)) points.push({ x: 0, y, move: false })
  return { points, y, value, x: layout.heads[i], ink: metricColors[i] }
}

function drawTraces(c, w, { length }, lines) {
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.lineWidth = 2.8
  for (let pass = 0; pass < 2; pass++) {
    // Keep interleaved colors on overlapping traces fixed in screen space.
    if (pass) c.setLineDash([20, 46])
    lines.forEach(({ x, points, ink }, i) => {
      if (!points.length) return
      const wash = c.createLinearGradient(-length, 0, 0, 0)
      wash.addColorStop(0, ink + '00')
      wash.addColorStop(.05, ink + '7a')
      wash.addColorStop(1, ink)
      c.strokeStyle = wash
      // Carry history across the right edge without closing the path.
      for (const origin of [x, x + w]) {
        if (origin > w && origin + points[0].x > w + 8) break
        c.save()
        c.translate(origin, 0)
        c.beginPath()
        for (const point of points) {
          if (point.move) c.moveTo(point.x, point.y)
          else c.lineTo(point.x, point.y)
        }
        if (pass) c.lineDashOffset = origin + points[0].x + i * 22
        c.stroke()
        c.restore()
      }
    })
  }
  c.restore()
}

function beacon(c, ink) {
  const p = 3.2
  c.fillStyle = ink
  c.fillRect(-1.5 * p, -1.5 * p, 3 * p, 3 * p)
  c.fillRect(-2.5 * p, -p / 2, 5 * p, p)
  c.fillRect(-p / 2, -2.5 * p, p, 5 * p)
  c.fillStyle = '#fffae0'
  c.fillRect(-p / 2, -p / 2, p, p)
}

function chartLabel(c, { size, percentageY, nameY }, i, { x, y, value, ink }) {
  c.save()
  c.translate(x, y)
  c.fillStyle = '#090b1d'
  const half = (value === 100 ? 34 : 28) * size
  for (let n = 0; n < 5; n++) {
    const spread = n * 4
    c.globalAlpha = .47 - n * .057
    c.fillRect(-half - spread, percentageY - 14 * size - spread, 2 * (half + spread), 50 * size + 2 * spread)
  }
  c.globalAlpha = 1
  if (Number.isFinite(value)) beacon(c, ink)
  text(c, percent(value), 0, percentageY, 24 * size, '#fff4e4', 'center', 700)
  text(c, units[i], 0, nameY, 18 * size, ink, 'center', 700)
  c.restore()
}

function charts(c, w, h, t, data) {
  const layout = chartLayout(w, h, t)
  const lines = units.map((_, i) => traceSeries(data, i, t, layout))
  drawTraces(c, w, layout, lines)
  lines.forEach((line, i) => chartLabel(c, layout, i, line))
}

function summit({ c, w, h, data, t, cache }) {
  const { view: scene, layout } = renderer.compose(w, h, t, false)
  // One pixel per two-unit star or sun stripe. Keep text and charts at
  // display resolution, and reuse the landscape on a paused HUD update.
  const stage = cache.classic ??= layer(w, h, () => {}, .5)
  if (cache.classicTime !== t) {
    const ctx = stage.getContext('2d')
    ctx.save()
    sky(ctx, w, h, t, cache, scene, layout)
    sunset(ctx, w, t, scene, layout)
    lake(ctx, w, h, t, cache, scene)
    ctx.restore()
    cache.classicTime = t
  }
  c.imageSmoothingEnabled = false
  c.drawImage(stage, 0, 0, w, h)
  tasks(c, t, scene, data, layout)
  charts(c, w, h, t, data)
}
