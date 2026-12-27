'use strict'

// Pixel art is drawn on a low-resolution grid. The sun, stars, reflections
// and treeline use separate layers so the silhouettes remain crisp in motion.
function landscape(width, foreground) {
  const rand = randomSeed(foreground ? 205 : 893)
  const wide = Math.round(width / 2.6), height = foreground ? 163 : 116
  const ground = foreground ? 50 : height
  return layer(wide, height, c => {
    function ridge(knots, base, light, shade, size, trees = 0) {
      const heights = []
      for (let x = 0, j = 0; x < wide; x++) {
        const u = x / (wide - 1)
        while (knots[j + 2] < u) j += 2
        const fraction = (u - knots[j]) / (knots[j + 2] - knots[j])
        const noise = Math.sin(x * .4 + size) * .27 + Math.sin(x * .187) * .45 + Math.sin(x * .71) * .125 + (rand() - .5) * .4
        const level = knots[j + 1] + (knots[j + 3] - knots[j + 1]) * fraction + noise * size
        heights.push(ground - Math.round(level))
      }
      for (let x = 0; x < wide; x++) {
        const top = heights[x]
        c.fillStyle = base
        c.fillRect(x, top, 1, height - top)
        const slope = (heights[Math.min(wide - 1, x + 3)] - heights[Math.max(0, x - 3)]) * (x < wide * .73 ? 1 : -1)
        if (slope > 0 || rand() < .13) {
          c.fillStyle = light
          c.fillRect(x, top, 1, Math.round(rand() * 3) + 1)
        }
        for (let k = 1; k < Math.min(64, height - top); k++) {
          const texture = Math.sin(x * .23 + k * .16) + Math.sin((x + k * .29) * .9)
          if (rand() * 72 + k < 16 + texture * 9 + slope * 2) {
            c.fillStyle = (x + k) % 2 && slope > 1 ? light : shade
            c.fillRect(x, top + k, 1, 1)
          }
        }
      }
      if (!trees) return
      function pine(x, baseY, n) {
        const thick = n >= 32 ? 2 : 1
        c.fillStyle = base
        c.fillRect(x, baseY - n, thick, n + 2)
        for (let j = 2; j < n * .95; j++) {
          const branch = Math.floor(j * .208 * (.54 + (j % 5) * .11) + rand())
          const y = baseY - n + j
          c.fillRect(x - branch, y, branch * 2 + 1, 1)
          if (j % 3 && branch >= 2) {
            c.fillRect(x - branch - 1, y + 1, 1, 1)
            c.fillRect(x + branch + 1, y + 1, 1, 1)
          }
        }
      }
      for (let x = 0; x < wide; x += 1 + Math.floor(rand() * trees * .13)) {
        const mult = Math.min(1, Math.abs(Math.abs(x / wide - .5) - .21) * 5)
        const n = 1 + Math.floor(trees * (.11 + rand() ** 2) * mult)
        pine(x, heights[x], n)
      }
    }
    if (!foreground) {
      ridge([0,22,.16,40,.21,29,.32,42,.4,34,.52,55,.58,42,.63,58,.69,32,.73,37,.84,68,.9,47,.99,64,1,60], '#965678','#f09a8f','#bd758a',5)
      ridge([0,29,.23,17,.35,26,.42,22,.48,35,.525,27,.592,68,.62,56,.634,59,.709,25,.76,19,.84,45,.87,39,.95,69,1,46], '#603e74','#cb7192','#965582',5)
      ridge([0,42,.22,20,.37,35,.43,16,.507,41,.53,37,.57,42,.637,17,.66,21,.705,11,.775,9,.81,20,.89,46,.94,32,1,39], '#3c2c5b','#855183','#613d73',4)
      ridge([0,18,.21,30,.34,14,.46,24,.56,14,.59,19,.64,8,.7,3,.76,4,.81,9,.84,6,.9,19,1,27], '#2a224c','#503563','#412d5e',2,5)
    } else {
      ridge([0,37,.12,23,.2,-8,.28,-30,.37,-21,.48,6,.55,-4,.62,-18,.7,-28,.78,-32,.88,-8,.96,2,1,7], '#201d40','#403061','#322651',3,10)
      ridge([0,8,.14,-11,.23,-41,.32,-45,.42,-20,.49,-11,.61,-29,.705,-44,.785,-43,.9,-30,.94,-12,1,-6], '#12142e','#201d42','#201c3e',2,21)
      ridge([0,-20,.15,-39,.24,-62,.34,-59,.45,-41,.6,-54,.71,-62,.81,-56,.91,-43,1,-32], '#090d20','#10142d','#10132a',3,39)
    }
  })
}

// One sunrise and one sunset every five minutes. The sun follows the sky,
// independent of the much faster bobbing of the camera and waterline.
const daySeconds = 300
function sunPosition(w, level, radius, rise, t) {
  const phase = (t + 34) % daySeconds
  const angle = tau * phase / daySeconds
  const lift = 1 - ((1 - Math.cos(angle)) / 2) ** 1.5
  const reach = Math.min(w * .33, w / 2 - radius - 32)
  const sunX = w / 2 + reach * Math.sin(angle)
  const sunY = level + radius + 16 - (radius + 16 + rise) * lift
  const daylight = smooth((lift - .08) / .84)
  // Let the lettering change banks as the sun crosses the middle.
  const half = daySeconds / 2
  const side = phase < half ? 1 : -1
  const handoff = Math.min(phase % half, half - phase % half)
  return { sunX, sunY, radius, daylight, side, handoff }
}

function scenery(w, h, t) {
  const portrait = w / h < 1.15
  const level = h * (portrait ? .70 : .678)
  const horizon = level + Math.sin(t * .16) * 13
  return { portrait, horizon, ...sunPosition(w, level, portrait ? 110 : 122, 226, t) }
}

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
  })
  c.globalAlpha = .15 + .85 * daylight
  c.drawImage(cache.glow, sunX - radius, Math.min(sunY + 46, horizon) - radius)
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
  const rand = randomSeed(264)
  c.imageSmoothingEnabled = false
  // Nearer trees move farther across the horizon than the distant mountains.
  const mountains = cache.mountains ??= landscape(w + 52, false)
  const forest = cache.forest ??= landscape(w + 112, true)
  c.drawImage(mountains, Math.sin(t * .13) * 24 - 26, horizon - mountains.height * 2.6, w + 52, mountains.height * 2.6)
  c.fillStyle = '#392450'
  c.fillRect(0, horizon, w, h - horizon)
  for (let i = 0; i < w * .55; i++) {
    const yy = Math.floor(rand() * 57) * 2.5
    const x = rand() * w + 12 * Math.sin(t * 1.44 + i)
    const flare = Math.abs(x - sunX) < (yy * .39 + 30 + rand() * 38) * daylight
    const bright = rand() < .45
    c.fillStyle = flare ? (bright ? '#ff9987' : '#bb527d') : (bright ? '#694275' : '#4d336c')
    c.fillRect(x, horizon + yy, 5 + Math.floor(rand() * 28), 2)
  }
  c.drawImage(forest, Math.sin(t * .13) * 54 - 56, horizon - 130, w + 112, forest.height * 2.6)
  c.fillStyle = '#090d20'
  c.fillRect(0, horizon + 254, w, h)
}

/*
 * Block lettering from omacom/omarchy v4.6.1, logo.txt (MIT).
 *
 * Copyright (c) David Heinemeier Hansson
 *
 * Permission is hereby granted, free of charge, to any person obtaining
 * a copy of this software and associated documentation files (the
 * "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to
 * the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 * OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 * WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
const wordmark = (() => {
  const rows = [
    '                 ▄▄▄',
    ' ▄█████▄    ▄███████████▄    ▄███████   ▄███████   ▄███████   ▄█   █▄    ▄█   █▄',
    '███   ███  ███   ███   ███  ███   ███  ███   ███  ███   ███  ███   ███  ███   ███',
    '███   ███  ███   ███   ███  ███   ███  ███   ███  ███   █▀   ███   ███  ███   ███',
    '███   ███  ███   ███   ███ ▄███▄▄▄███ ▄███▄▄▄██▀  ███       ▄███▄▄▄███▄ ███▄▄▄███',
    '███   ███  ███   ███   ███ ▀███▀▀▀███ ▀███▀▀▀▀    ███      ▀▀███▀▀▀███  ▀▀▀▀▀▀███',
    '███   ███  ███   ███   ███  ███   ███ ██████████  ███   █▄   ███   ███  ▄██   ███',
    '███   ███  ███   ███   ███  ███   ███  ███   ███  ███   ███  ███   ███  ███   ███',
    ' ▀█████▀    ▀█   ███   █▀   ███   █▀   ███   ███  ███████▀   ███   █▀    ▀█████▀',
    '                                       ███   █▀'
  ]

  // Split each terminal row into two half-block rows. Drawing the cells
  // directly keeps the shape independent of the host's font and line spacing.
  const mask = rows.flatMap(row => ['▀', '▄'].map(half =>
    Array.from(row, block => block === '█' || block === half)))
  const width = Math.max(...rows.map(row => row.length))
  const rand = randomSeed(341)
  const pixels = []
  for (const [y, row] of mask.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue
      const edge = !row[x - 1] || !row[x + 1] || !mask[y - 1]?.[x] || !mask[y + 1]?.[x]
      pixels.push({ x, y, glint: rand() > .985 && edge })
    }
  }
  return { width, height: mask.length, pixels, lift: new Float64Array(width) }
})()

function logoType(c, t, handoff) {
  const { width, height, pixels, lift } = wordmark
  const cell = 332 / width
  const sweep = (t * 15) % 122 - 21
  for (let x = 0; x < lift.length; x++) lift[x] = .208 * Math.sin(x * .115 - t * 1.41)

  c.save()
  c.globalAlpha = smooth(handoff / .81)
  c.scale(cell, cell * .887)
  const ivory = c.createLinearGradient(0, 0, 0, height)
  ivory.addColorStop(0, '#fffef4')
  ivory.addColorStop(.66, '#fff1d9')
  ivory.addColorStop(1, '#f9c9a7')
  for (const { x, y, glint } of pixels) {
    const distance = Math.abs(x - y * .36 - sweep)
    const top = y + lift[x]
    c.fillStyle = distance < .76 ? '#ffffff' : ivory
    // Overlap adjacent cells slightly to avoid seams at fractional scales.
    c.fillRect(x, top, 1.045, 1.065)
    if (glint && distance < 3.8) {
      c.fillRect(x - .9, top + .34, 2.7, .23)
      c.fillRect(x + .28, top - 1, .24, 3)
    }
  }
  c.restore()
}

function taskLayout(w, h, t, scene) {
  const { side, portrait, horizon, radius, sunX, daylight } = scene
  let zoom = portrait ? Math.min(w / 700, h / 980, 1.27) : 1
  const width = portrait ? 596 : Math.min(w * .458, 821)
  const pad = portrait ? (w - width * zoom) * .5 : w * .079
  const sweep = Math.sin(.254 * t + .42) * (portrait ? pad * .52 : w * .031)
  // Give the sun room at noon, when it passes between the two text positions.
  const edge = !portrait && daylight > .5 ? Math.max(sunX, w - sunX) - radius - 26 : w
  zoom = Math.min(zoom, (edge - w * .045) / width)
  const x = side === 1 ? Math.min(pad + sweep, edge - width * zoom)
    : Math.max(w - pad - width * zoom + sweep, w - edge)
  // Keep the lowest line above the sun in portrait, or above the highest
  // peak on the occupied side of the landscape.
  const minY = portrait ? 36 + (h - 1020) * .17 : 36 + (h - 810) * .22
  const maxY = portrait
    ? Math.min(horizon - 2 * radius - 128 - 276 * zoom, minY + 48 + (h - 1020) * .185)
    : horizon - (side === 1 ? 462 : 486)
  const top = minY + (maxY - minY) * (.5 + .5 * Math.sin(t * .372 + 1))
  return { x, top, zoom, width }
}

function tasks(c, t, scene, data, layout) {
  const { x, top, zoom, width } = layout
  const { rows, page, total, progress, alpha } = pageOf(data, 2, t + 3, 10)
  const reveal = smooth((scene.handoff - .06) / .65)
  c.save()
  c.translate(x, top)
  c.scale(zoom, zoom)
  logoType(c, t, scene.handoff)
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
  const scene = scenery(w, h, t)
  const layout = taskLayout(w, h, t, scene)
  sky(c, w, h, t, cache, scene, layout)
  sunset(c, w, t, scene, layout)
  lake(c, w, h, t, cache, scene)
  tasks(c, t, scene, data, layout)
  charts(c, w, h, t, data)
}
