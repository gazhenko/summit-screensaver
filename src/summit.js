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

// A low sun slips behind the ridgeline before it changes sides. The lettering
// disperses into the stars at dusk and gathers again across the lake.
function scenery(w, h, t) {
  const portrait = w / h < 1.15
  const phase = (t + 3) % 20
  const side = Math.floor((t + 3) / 20) % 2 === 0 ? 1 : -1
  const dusk = Math.min(phase, 20 - phase)
  const daylight = smooth(dusk / 3.2)
  const horizon = h * (portrait ? .70 : .678) + Math.sin(t * .16) * 13
  const radius = portrait ? 110 : 122
  const sunX = w * (.5 + side * (.238 + .022 * Math.sin(t * .33)) * smooth(dusk / 1.4))
  const sunY = horizon + 90 - (radius + 198) * daylight + Math.cos(t * .24) * 13
  return { portrait, side, dusk, daylight, horizon, sunX, sunY, radius }
}

// Make room in the sky for the moving type without drawing a panel.
function clearing(layout, x, y, extra = 0) {
  const dx = Math.max(layout.x - x - extra, x - layout.x - layout.width * layout.zoom)
  const dy = Math.max(layout.top - y, y - layout.top - 274 * layout.zoom)
  return .16 + .84 * smooth(Math.max(dx, dy) / 88)
}

function sky(c, w, h, t, cache, scene, layout) {
  const { horizon, sunX, daylight, portrait, grid } = scene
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
  c.drawImage(cache.glow, snap(sunX - radius, grid), snap(horizon - 155 - radius, grid))
  c.globalAlpha = .34 * (1 - daylight)
  c.fillStyle = '#090e29'
  c.fillRect(0, 0, w, horizon)

  const rand = randomSeed(77)
  for (let i = 0; i < w * base / 1800; i++) {
    const bright = rand()
    const sx = snap((rand() * w + t * (.9 + bright)) % w, grid)
    const sy = snap(rand() * (base - 110), grid)
    c.globalAlpha = clearing(layout, sx, sy) * (.23 + bright * .77) * (.64 + Math.cos(t * (.5 + bright) + i) * .31)
    c.fillStyle = bright > .89 ? '#ffe0b5' : '#e3c5ff'
    const dot = grid || 2
    c.fillRect(sx, sy, dot, dot)
    if (bright > .965) {
      const arm = grid || 3
      c.fillRect(sx - arm, sy, arm * 2 + dot, dot)
      c.fillRect(sx, sy - arm, dot, arm * 2 + dot)
    }
  }
  for (let i = 0; i < 3; i++) {
    const f = (t * .078 + i * .31 + .87) % 1
    if (f > .23) continue
    const px = w * (.66 + i * .134) - f * 1160, py = base * (.05 + i * .14) + f * 625
    c.globalAlpha = clearing(layout, px, py, 72) * .85 * Math.sin(f / .23 * Math.PI)
    for (let j = 0; j < 24; j++) {
      c.fillStyle = j < 2 ? '#fff1cc' : j < 9 ? '#ffadbf' : '#dd95bd77'
      const step = grid || 3
      c.fillRect(snap(px + j * step, grid), snap(py - j * step / 2, grid), step, (grid || 2) * (j < 2 ? 2 : 1))
    }
  }
  c.globalAlpha = 1
}

function sunset(c, w, t, { sunX, sunY, radius, horizon, grid }, layout) {
  const disc = c.createLinearGradient(0, sunY - radius, 0, sunY + radius)
  disc.addColorStop(0, '#ffedac')
  disc.addColorStop(.45, '#ffb179')
  disc.addColorStop(.8, '#ff796d')
  disc.addColorStop(1, '#fe5272')
  c.fillStyle = disc
  const step = grid || 2
  const rows = Math.round(radius / step)
  for (let row = -rows; row < rows; row++) {
    const j = row * step
    if (j > -40 && (j + 40) % 20 < 2 + (j + 40) * .066) continue
    const dx = Math.round(Math.sqrt(rows ** 2 - row ** 2)) * step
    c.fillRect(sunX - dx, sunY + j, dx * 2, grid || 2.4)
  }
  const rand = randomSeed(932)
  for (let i = 0; i < w / 32; i++) {
    const x = (rand() * w + t * (2 + rand() * 6)) % (w + 110) - 110
    const y = horizon - 125 - Math.floor(rand() * 79) * 3
    c.globalAlpha = clearing(layout, x, y, 110)
    c.fillStyle = i % 2 ? '#f9979c42' : '#ffca9340'
    const width = rand() * 106 + 10, thick = Math.floor(rand() * 2)
    c.fillRect(snap(x, grid), snap(y, grid), snap(width, grid), grid ? grid * (1 + thick) : 2 + thick * 3)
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

// Each row is a bit mask. The M gets one extra column for the inner strokes.
const wordmark = [
  [30, 63, 51, 51, 51, 51, 63, 30],
  [99, 119, 127, 107, 99, 99, 99, 99],
  [30, 63, 51, 51, 63, 63, 51, 51],
  [62, 63, 51, 51, 62, 60, 54, 51],
  [31, 63, 48, 48, 48, 48, 63, 31],
  [51, 51, 51, 63, 63, 51, 51, 51],
  [51, 51, 51, 30, 12, 12, 12, 12]
]
const amber = ['#fff0b4', '#ffe2a3', '#ffd297', '#ffc38d', '#ffb188', '#ff9f82', '#ff907f', '#fc797f']

function logoType(c, x, y, step, t, dusk, grid) {
  const rand = randomSeed(678)
  const sweep = (t * 13) % 82 - 12
  let offset = 0
  for (const [n, rows] of wordmark.entries()) {
    const columns = n === 1 ? 7 : 6
    const lift = step * (.43 * Math.sin(t * 2.1 - n * .76) - .75 * clamp(1 - Math.abs(sweep - offset) / 10))
    for (const [j, mask] of rows.entries()) {
      for (let m = 0; m < columns; m++) {
        if (!(mask & (1 << (columns - 1 - m)))) continue
        const distance = Math.abs(sweep - offset - m - j * .46)
        const wind = 1 - smooth((dusk - rand() * .57) / .75)
        const px = x + (offset + m) * step + (rand() - .5) * 150 * wind
        const py = y + j * step + lift - rand() * 106 * wind
        const size = grid ? Math.max(grid, snap(step * (1 - .75 * wind), grid)) : step * (1 - .75 * wind) - .42
        c.globalAlpha = 1 - wind
        c.fillStyle = distance < .95 ? '#fff9e1' : amber[Math.max(0, j - (distance < 3 ? 2 : 0))]
        c.fillRect(snap(px, grid), snap(py, grid), size, size)
      }
    }
    offset += columns + 1
  }
  c.globalAlpha = 1
}

function taskLayout(w, h, t, scene) {
  const { side, portrait, horizon, radius } = scene
  const zoom = portrait ? Math.min(w / 700, h / 980, 1.27) : 1
  const width = portrait ? 596 : Math.min(w * .458, 821)
  const pad = portrait ? (w - width * zoom) * .5 : w * .079
  const sweep = Math.sin(.254 * t + .42) * (portrait ? pad * .52 : w * .031)
  const x = (side === 1 ? pad : w - pad - width * zoom) + sweep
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
  const grid = scene.grid && scene.grid / zoom
  const { rows, page, total, progress, alpha } = pageOf(data, 2, t + 3, 10)
  const reveal = smooth((scene.dusk - .06) / .65)
  c.save()
  c.translate(x, top)
  c.scale(zoom, zoom)
  // Leave room for the counter even when a letter spans only a few cells.
  const step = grid ? Math.max(grid, snap(6.8, grid)) : 6.8
  logoType(c, 0, 0, step, t, scene.dusk, grid)
  c.globalAlpha = reveal
  const countX = grid ? snap(49 * step + 24, grid) : 367
  const countY = grid ? 4 * step : 28
  const label = countLabel(data).toUpperCase()
  const countSize = grid ? clamp((width - countX) / (label.length * .62), 14, 20) : 20
  text(c, label, countX, countY, countSize, '#ffd592', 'left', 700)
  if (total > 1) {
    const count = Math.min(total, 10)
    const gap = grid ? Math.min(18, (width - countX) / count) : 18
    const bar = snap(gap - 4, grid)
    for (let i = 0; i < count; i++) {
      c.fillStyle = '#715c80'
      const mark = countX + snap(i * gap, grid), y = countY + snap(18, grid)
      c.fillRect(mark, y, bar, grid || 3)
      if (i !== page % count) continue
      c.fillStyle = '#ffc18c'
      c.fillRect(mark, y, Math.max(grid || 2, snap(progress * bar, grid)), grid || 3)
    }
  }
  c.globalAlpha = alpha * reveal
  rows.forEach((a, j) => {
    const y = snap(122 + j * 99 + Math.sin(t * .85 + j * 1.8) * 3, grid)
    const indent = snap(36, grid)
    const available = width - indent
    spinner(c, 10, y - 1, t + j * .35, j ? '#d7aeef' : '#ffb581', 10, grid)
    const size = clamp(available / (a.title.length * .61), 23, 28)
    text(c, a.title, indent, y, size, '#fff1e3', 'left', 700, available)
    const activity = a.action + ' · ' + elapsed(a, data.now)
    c.font = '400 19px ' + font
    const leftWidth = Math.min(available - c.measureText(activity).width - 31, c.measureText(identity(a)).width)
    const actionX = indent + snap(leftWidth + 30, grid)
    const detailY = y + snap(38, grid)
    text(c, identity(a), indent, detailY, 19, '#e1c5eb', 'left', 400, leftWidth)
    text(c, activity, actionX, detailY, 19, '#ffce9d', 'left', 400, width - actionX + 1)
  })
  c.restore()
}

const metricColors = ['#ffc17a', '#ff819f', '#b39bff']
const metricRGB = metricColors.map(color => color.slice(1).match(/../g).map(hex => parseInt(hex, 16)))
const readingTimeout = 2.5

// Each live reading has its own stretch of shoreline. The three traces
// share a height scale and wrap at the edges behind their moving tips.
function chartLayout(w, h, t, grid) {
  // Ignore rounding error when the panel is an exact multiple of the grid.
  const cols = Math.ceil(w / grid - 1e-9)
  const rows = Math.round(Math.min(210, h * .155) / grid)
  const size = w < 1000 ? 1.14 : 1
  const percentageY = snap(33 * size, grid)
  const nameY = percentageY + snap(23 * size, grid)
  const margin = clamp(h * .082, nameY + 32, 116)
  const base = snap(h - margin + 9 * Math.sin(t * .32), grid)
  const heads = units.map((_, i) => {
    const drift = .061 * Math.sin(t * (.24 + .025 * i) + i * 3.07 - .61)
    return Math.round(cols * ((i + .5) / units.length + drift))
  })
  return { grid, cols, rows, base, heads, size, percentageY, nameY, length: cols - Math.ceil(16 / grid) }
}

function traceRow(value, rows) {
  return Math.round(rows * clamp(value / 100))
}

// Work in unwrapped columns, oldest to newest. Only join consecutive
// measurements. A gap stays empty even when it straddles the screen edge.
function traceColumns(line, history, i, t, rows) {
  const { length } = line
  line.fill(-1)
  if (!history.length) return
  // Expand the visible interval as real readings arrive. No synthetic lead-in.
  const seconds = clamp(t - history[0].time, 6, traceSeconds)
  let last
  for (const reading of history) {
    const value = reading.metrics[i]
    if (!Number.isFinite(value)) {
      last = null
      continue
    }
    const x = length - 1 - Math.max(0, Math.round((t - reading.time) / seconds * (length - 1)))
    const y = traceRow(value, rows)
    if (last && reading.time - last.time <= readingTimeout) {
      for (let k = Math.max(0, last.x + 1); k < x; k++) {
        line[k] = Math.round(last.y + (y - last.y) * (k - last.x) / (x - last.x))
      }
    }
    if (x >= 0) line[x] = y
    last = { x, y, time: reading.time }
  }
  if (last && t - last.time <= readingTimeout) line.fill(last.y, Math.max(0, last.x))
}

// Keep one low-resolution strip and three column buffers per viewport.
function traceSurface({ cols, rows, length }) {
  const canvas = layer(cols, rows + 12, () => {})
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(canvas.width, canvas.height)
  const lines = units.map(() => new Int16Array(length))
  return { canvas, ctx, image, lines }
}

function drawTraces(c, { grid, heads, cols, rows, base, length }, surface, t) {
  const { canvas, ctx, image, lines } = surface
  const pixels = image.data
  pixels.fill(0)
  for (let col = 0; col < cols; col++) {
    // Alternate the top colour along a shared path. Flat sections at the
    // same height can then carry all three readings without shifting them.
    const phase = Math.floor((col * grid + t * 36) / 22)
    for (let n = 0; n < lines.length; n++) {
      const i = (phase + n) % lines.length
      // Count back from the live point, wrapping once at the left edge.
      const k = length - 1 - (heads[i] - col + cols) % cols
      if (k < 0 || lines[i][k] < 0) continue
      const row = lines[i][k]
      const previous = !k || lines[i][k - 1] < 0 ? row : lines[i][k - 1]
      const top = rows - Math.max(row, previous)
      const bottom = rows - Math.min(row, previous)
      const strength = (.45 + .55 * k / length) * smooth(k * 20 / length)
      const rgb = metricRGB[i]
      // A faint, broken reflection falls away below each step.
      const reflection = 8 + k % 4
      for (let y = top; y <= bottom + reflection; y++) {
        const dy = y - bottom
        const opacity = strength * (dy <= 0 ? 1 : dy === 1 ? .24 : dy <= 3 ? .11 : .045)
        const p = 4 * (y * cols + col)
        // Blend crossings in this small buffer before enlarging the strip.
        const under = pixels[p + 3] / 255 * (1 - opacity)
        const alpha = opacity + under
        if (!alpha) continue
        for (let j = 0; j < 3; j++) pixels[p + j] = (rgb[j] * opacity + pixels[p + j] * under) / alpha
        pixels[p + 3] = alpha * 255
      }
    }
  }
  ctx.putImageData(image, 0, 0)
  c.imageSmoothingEnabled = false
  c.drawImage(canvas, 0, base - rows * grid, cols * grid, canvas.height * grid)
}

// A pixel star marks the actual reading. Its extra rays recede between arrivals.
function beacon(c, ink, grid, age) {
  const p = Math.max(grid, snap(3.2, grid))
  const flare = 1 - smooth(age * 1.45)
  c.fillStyle = '#100d25'
  c.fillRect(-2 * p, -2 * p, 5 * p, p * 5)
  c.fillStyle = ink
  c.globalAlpha = .13 + .21 * flare
  c.fillRect(-2 * p, -2 * p, 5 * p, p * 5)
  c.fillRect(-p, -3 * p, 3 * p, p * 7)
  c.fillRect(-3 * p, -p, 7 * p, p * 3)
  if (flare) {
    const distance = (4 + Math.floor(age * 6)) * p
    c.globalAlpha = flare
    c.fillRect(0, -distance, p, p)
    c.fillRect(distance, 0, p, p)
  }
  c.globalAlpha = 1
  c.fillRect(-p, -p, 3 * p, 3 * p)
  c.fillRect(-2 * p, 0, 5 * p, p)
  c.fillRect(0, -2 * p, p, 5 * p)
  c.fillStyle = '#fffae0'
  c.fillRect(0, 0, p, p)
}

function chartLabel(c, { heads, grid, base, rows, size, percentageY, nameY }, i, value, age) {
  const available = Number.isFinite(value)
  const x = heads[i] * grid
  const y = base - (available ? traceRow(value, rows) * grid : 0)
  const ink = metricColors[i]
  c.save()
  c.translate(x, y)
  // Keep crossings visible to either side and darken only behind the text.
  c.fillStyle = '#090b1d'
  const half = snap((value === 100 ? 34 : 28) * size, grid)
  for (let n = 0; n < 5; n++) {
    const spread = snap(n * 4, grid)
    const edge = half + spread
    c.globalAlpha = .47 - n * .057
    c.fillRect(-edge, percentageY - snap(14 * size, grid) - spread, edge * 2 + grid, snap(50 * size, grid) + 2 * spread)
  }
  c.globalAlpha = 1
  if (available) beacon(c, ink, grid, age)
  text(c, percent(value), grid / 2, percentageY, 24 * size, '#fff4e4', 'center', 700)
  text(c, units[i], grid / 2, nameY, 18 * size, ink, 'center', 700)
  c.restore()
}

function charts(c, w, h, t, cache, scene, data) {
  const scale = c.canvas.width / w
  const grid = scene.grid || Math.max(1, Math.round(2.2 * scale)) / scale
  const layout = chartLayout(w, h, t, grid)
  const history = data.history || []
  const age = history.length ? Math.max(0, t - history.at(-1).time) : 0
  const key = scene.grid ? 'flightTrace' : 'classicTrace'
  const surface = cache[key] ??= traceSurface(layout)
  surface.lines.forEach((line, i) => traceColumns(line, history, i, t, layout.rows))
  drawTraces(c, layout, surface, t)
  data.metrics.forEach((value, i) => chartLabel(c, layout, i, age > readingTimeout ? null : value, age))
}

function summit({ c, w, h, data, t, cache }) {
  const scene = scenery(w, h, t)
  const layout = taskLayout(w, h, t, scene)
  sky(c, w, h, t, cache, scene, layout)
  sunset(c, w, t, scene, layout)
  lake(c, w, h, t, cache, scene)
  tasks(c, t, scene, data, layout)
  charts(c, w, h, t, cache, scene, data)
}
