'use strict'

// Fly down a continuous, wrapping valley. World coordinates are in metres.
// The terrain and the trees are generated once, independently of the display.
const flight = (() => {
  const length = 1024, width = 512
  const phase = tau / length
  const shore = z => 26 * Math.sin(2 * phase * z) + 12 * Math.sin(4 * phase * z + .6)
  const route = z => shore(z) + 6 * Math.sin(5 * phase * z + .1)

  // Four 8 cm steps per tick preserve the original 3.2 m/s route speed.
  // Use elapsed time so missed frames never slow the trip or add drift.
  const time = seconds => Math.floor(seconds * 10) / 10
  function camera(seconds) {
    const t = time(seconds)
    const z = snap(t * 3.2, .08)
    const center = route(z)
    const x = snap(center, .08)
    const yaw = snap(Math.atan2(route(z + 84) - center, 100) + .055 * Math.sin(t * .098), 1 / 256)
    const y = snap(14.5 + 4.2 * Math.sin(.089 * t - .25) - 1.9 * Math.cos(.17 * t), .08)
    return { x, y, z, sin: Math.sin(yaw), cos: Math.cos(yaw) }
  }

  // Smooth value noise with exactly matching ends along the direction of travel.
  function noiseField(rand) {
    const seeds = Float32Array.from({ length: 256 * 256 }, () => rand() - .5)
    return (x, z, span) => {
      const u = Math.floor(x / span), v = Math.floor(z / span)
      const dx = smooth(x / span - u), dz = smooth(z / span - v)
      const a = u & 255, b = (u + 1) & 255
      const mask = length / span - 1
      const i = (v & mask) * 256, j = ((v + 1) & mask) * 256
      return (seeds[i + a] * (1 - dx) + seeds[i + b] * dx) * (1 - dz) +
             (seeds[j + a] * (1 - dx) + seeds[j + b] * dx) * dz
    }
  }

  function valley() {
    const rand = randomSeed(189)
    const noise = noiseField(rand)
    const elevation = new Float32Array(width * length)
    const tones = new Uint8Array(elevation.length)
    const trees = [], cabins = []
    for (let z = 0; z < length; z++) {
      const bend = shore(z), flightX = route(z)
      const inlet = 34 + Math.sin(phase * z * 5) * 11 + Math.sin(phase * z * 9) * 6
      for (let col = 0; col < width; col++) {
        const x = col - width / 2
        const bank = Math.abs(x - bend) - inlet + noise(x, z, 32) * 33 + noise(x, z, 8) * 7
        const shelf = Math.min(1, Math.max(0, bank / 28))
        const slope = .21 + noise(x, z, 64) * .32 + noise(x, z, 16) * .115
        // Broken islets and skerries in the lake, clear of the flight line.
        const island = 12 - Math.abs(Math.abs(x - flightX) - 20) + noise(x, z, 16) * 27
        const rock = Math.min(island, noise(x, z, 32) * 52 - 6) * .27
        const level = Math.max(rock, bank * slope + shelf * noise(x, z, 8) * 3)
        if (level <= 0 || Math.abs(x - flightX) < 8) continue
        const i = z * width + col
        elevation[i] = Math.ceil(level * 3) / 3
        if (level > .52 && level < 40 && col % 3 === 0 && z % 3 === 0 && rand() < .66) {
          const size = (3 + rand() ** 2 * 11) * (level < 1.4 ? .72 : 1)
          trees.push({ x: x + rand() * 1.8 - .9, z: z + rand() * 1.8 - .9, y: elevation[i],
            size, style: Math.floor(rand() * 12) })
        }
      }
    }
    // A handful of flat headlands mark the bends in the route.
    for (const [n, z] of [76, 229, 391, 566, 749, 925].entries()) {
      const side = n % 2 ? 1 : -1
      const x = Math.round(route(z) + side * (23 + n % 3 * 5))
      cabins.push({ x, z })
      for (let dz = -10; dz <= 10; dz++) {
        for (let dx = -10; dx <= 10; dx++) {
          const r = Math.hypot(dz, dx) + rand() * .86
          const i = (z + dz) * width + x + dx + width / 2
          const mix = smooth((r - 5.7) * .22)
          elevation[i] = Math.round(3 * (elevation[i] * mix + 1.67 * (1 - mix))) / 3
        }
      }
    }
    for (let i = 0; i < elevation.length; i++) {
      const level = elevation[i]
      if (!level) continue
      const light = ((elevation[i - 1] || 0) - (elevation[i + 1] || 0)) * 1.4 +
        elevation[(i + width) % elevation.length] - level + rand() * .65
      const shade = light > 1.3 ? 3 : light > .53 ? 2 : light > -.3 ? 1 : 0
      tones[i] = shade + (level < .85 ? 4 : 0)
    }
    const forest = trees.filter(tree => !cabins.some(cabin =>
      Math.abs(cabin.z - tree.z) < 8 && Math.abs(cabin.x - tree.x) < 7))
    return { elevation, tones, trees: forest, cabins }
  }

  // Palette indices for rock, wet rock, bark and the sunlit tips of the pines.
  const palette = [0x161735, 0x292148, 0x44305e, 0x6c3f71, 0x35264d, 0x543464, 0x895175, 0xc46b81,
    0x060b1d, 0x0c112a, 0x141636, 0x221e49, 0x39285a, 0x644061]
  const rgba = new Uint32Array(new Uint8Array([1, 0, 0, 0]).buffer)[0] === 1
    ? (r, g, b, a = 255) => (a << 24) | (b << 16) | (g << 8) | r
    : (r, g, b, a = 255) => (r << 24) | (g << 16) | (b << 8) | a

  function blend(rgb, tint, f, alpha = 255) {
    const r = (rgb >> 16) * (1 - f) + (tint >> 16) * f
    const g = (rgb >> 8 & 255) * (1 - f) + (tint >> 8 & 255) * f
    const b = (rgb & 255) * (1 - f) + (tint & 255) * f
    return rgba(r, g, b, alpha)
  }

  function colors() {
    const lut = new Uint32Array(512 * 32)
    for (let d = 0; d < 512; d++) {
      const mist = clamp((d - 14) / 375) ** 1.08
      for (const [index, rgb] of palette.entries()) {
        lut[d * 32 + index] = blend(rgb, 0x71518d, mist)
        lut[d * 32 + index + 16] = blend(rgb, 0x6a3e75, .28 + mist * .65)
      }
    }
    return lut
  }

  // Branches are drawn into small cutouts. Each has its own position in 3D,
  // so the same depth test hides a tree behind a bluff or another tree.
  function conifers() {
    const rand = randomSeed(532)
    return Array.from({ length: 12 }, (_, n) => {
      const pixels = new Uint8Array(32 * 64)
      const breadth = .16 + rand() * .092
      for (let row = 63; row >= 0; row--) {
        const trunk = row > 35 ? 1 : 0
        pixels.fill(8, row * 32 + 15 - trunk, row * 32 + 17)
      }
      for (let tier = 7; tier >= 0; tier--) {
        const tip = Math.round(tier * 5.4)
        const base = tip + 7 + tier * 1.82
        for (let row = tip; row < base; row++) {
          const v = (row - tip) / (base - tip)
          const branches = (base * breadth * v ** 1.32 + rand() * 1.6) | 0
          for (let k = -branches; k <= branches; k++) {
            const droop = Math.abs(k) / (branches + 1)
            const y = row + Math.floor(droop * 3 + rand() * 1.4)
            const light = (.65 - v) * .9 + (n % 2 ? k : -k) * .085 + rand() * .5
            pixels[y * 32 + 16 + k] = light > .98 ? 13 : light > .78 ? 12 : light > .55 ? 11 : light > .28 ? 10 : 9
          }
        }
      }
      return pixels
    })
  }

  // Use an integer number of physical pixels per square. If the display
  // doesn't divide evenly, crop the last cell instead of stretching the grid.
  function grid(w, h, displayWidth) {
    const scale = displayWidth / w
    const displayHeight = Math.round(h * scale)
    const pitch = Math.max(1, Math.round(3.2 * scale), Math.ceil(displayWidth / 800), Math.ceil(displayHeight / 540))
    const unit = pitch / scale
    return { pitch, unit, cols: Math.ceil(displayWidth / pitch), rows: Math.ceil(displayHeight / pitch) }
  }

  function surface({ cols, rows, unit, pitch }) {
    const canvas = layer(cols, rows, () => {})
    const stage = layer(cols, rows, () => {})
    const ctx = canvas.getContext('2d')
    const raster = ctx.createImageData(cols, rows)
    const size = cols * rows
    return { canvas, stage, sky: {}, ctx, cols, rows, unit, pitch, raster, pixels: new Uint32Array(raster.data.buffer),
      depth: new Float32Array(size), mirror: new Uint32Array(size), mirrorDepth: new Float32Array(size) }
  }

  function terrain(world, frame, eye, horizon, focal) {
    const { elevation, tones, lut } = world
    const { cols, rows, pixels, depth, mirror, mirrorDepth } = frame
    pixels.fill(0)
    depth.fill(Infinity)
    mirror.fill(0)
    mirrorDepth.fill(Infinity)
    // Walk each perspective ray from near to far. Only paint newly visible
    // vertical spans. The lake gets a second view looking up from below it.
    for (let x = 0; x < cols; x++) {
      const u = (x - cols * .5) / focal
      const dx = eye.sin + u * eye.cos, dz = eye.cos - u * eye.sin
      let edge = rows, reflected = rows
      for (let distance = 3; distance < 320; distance += .67 + distance * .009) {
        const col = Math.floor(eye.x + distance * dx + width * .5)
        if (col < 0 || col >= width) break
        const z = Math.floor(eye.z + distance * dz) & (length - 1)
        const i = z * width + col
        const height = elevation[i]
        if (!height) continue
        const scale = focal / distance
        const top = Math.max(0, Math.round(horizon + (eye.y - height) * scale))
        const line = Math.round(horizon + eye.y * scale)
        const index = (distance | 0) * 32 + tones[i]
        if (top < edge) {
          const end = Math.min(line, edge)
          for (let y = top, p = y * cols + x; y < end; y++, p += cols) {
            pixels[p] = lut[index]
            depth[p] = distance
          }
          edge = top
        }
        if (line < reflected) {
          const end = Math.min(reflected, Math.round(horizon + (eye.y + height) * scale))
          for (let y = line, p = y * cols + x; y < end; y++, p += cols) {
            mirror[p] = lut[index + 16]
            mirrorDepth[p] = distance
          }
          reflected = line
        }
      }
    }
  }

  function forest(world, frame, eye, horizon, focal) {
    const { cols, rows, pixels, depth, mirror, mirrorDepth } = frame
    const { trees, pines, lut } = world
    for (const tree of trees) {
      const dz = tree.z - eye.z - Math.floor((tree.z - eye.z + 128) / length) * length
      if (dz < -24 || dz > 310) continue
      const dx = tree.x - eye.x
      const d = eye.cos * dz + eye.sin * dx
      if (d <= 2 || d >= 188 + tree.size * 6) continue
      const scale = focal / d
      const x = cols * .5 + (dx * eye.cos - dz * eye.sin) * scale
      const height = tree.size * scale
      if (x < -height * .25 || x >= cols + height * .25) continue
      const line = horizon + eye.y * scale
      const base = line - tree.y * scale
      if (base - height >= rows) continue
      const root = line + tree.y * scale
      const x0 = Math.max(0, Math.ceil(x - height * .25))
      const x1 = Math.min(cols, Math.ceil(x + height * .25))
      const step = 64 / height
      const texture = pines[tree.style]
      const color = (d | 0) * 32
      const first = Math.max(0, Math.floor(base - rows) + 1)
      const last = Math.min(height, Math.max(base, rows - root))
      for (let k = first; k < last; k++) {
        const imageY = 63 - (k * step | 0)
        const start = Math.floor(base - k) * cols
        const flip = Math.floor(root + k) * cols
        for (let sx = x0; sx < x1; sx++) {
          const ink = texture[imageY * 32 + ((sx - x) * step + 16 | 0)]
          if (!ink) continue
          const p = start + sx, q = flip + sx
          if (p >= 0 && p < pixels.length && depth[p] > d) {
            pixels[p] = lut[color + ink]
            depth[p] = d
          }
          if (q < mirror.length && mirrorDepth[q] > d) {
            mirror[q] = lut[color + ink + 16]
            mirrorDepth[q] = d
          }
        }
      }
    }
  }

  // Half-metre voxels form the gable, log walls, chimney and window panes.
  // Build once, then project from both the camera and its reflection.
  function cabinModel() {
    const blocks = []
    for (let z = -7; z <= 7; z++) {
      for (let x = -8; x <= 8; x++) {
        const roof = 14 - Math.abs(x)
        for (let y = 0; y <= roof; y++) {
          let color
          if (y >= roof - 1) {
            color = y < roof ? 0x17132b : x < 0 ? 0x57345b : 0x9f5367
            if (y === roof && (z === -7 || x === 0)) color = 0xd37770
          } else if (Math.abs(x) <= 6 && Math.abs(z) <= 5) {
            const pane = z === -5 ? Math.abs(x) : Math.abs(z)
            if (Math.abs(x) !== 6 && Math.abs(z) !== 5) continue
            const glass = (pane === 2 || pane === 4) && y >= 2 && y <= 4
            const attic = y >= 8 && y < 10 && Math.abs(x) <= 1
            color = glass || attic ? (y % 2 ? 0xffe699 : 0xffae56) :
              y === 0 || x === 0 ? 0x171328 : y % 2 ? 0x63344b : 0x422540
          } else continue
          blocks.push({ x: x / 2, y: y / 2 + 1.7, z: z / 2, color })
        }
      }
    }
    for (let z = 0; z < 2; z++) {
      for (let x = 3; x <= 4; x++) {
        for (let y = 10; y < 16; y++) {
          blocks.push({ x: x / 2, y: y / 2 + 1.7, z: z / 2, color: y === 15 ? 0xc6746b : 0x3c253e })
        }
      }
    }
    return blocks
  }

  function lodges(world, frame, eye, horizon, focal) {
    const { pixels, depth, mirror, mirrorDepth, cols, rows } = frame
    for (const cabin of world.cabins) {
      const dz = cabin.z - eye.z - Math.floor((cabin.z - eye.z + 128) / length) * length
      const dx = cabin.x - eye.x
      const distance = eye.cos * dz + eye.sin * dx
      if (distance < 2 || distance > 260 ||
          Math.abs(dx * eye.cos - dz * eye.sin) > (distance + 6) * cols / (2 * focal) + 6) continue
      const haze = smooth(distance / 275) * .84
      for (const block of world.blocks) {
        const d = distance + eye.cos * block.z + eye.sin * block.x
        if (d <= 1) continue
        const scale = focal / d
        const x = cols * .5 + ((dx + block.x) * eye.cos - (dz + block.z) * eye.sin) * scale
        const left = Math.max(0, Math.round(x - scale * .39))
        const right = Math.min(cols, Math.round(x + scale * .39))
        if (left >= right) continue
        const color = blend(block.color, 0x755386, haze)
        const reflected = blend(block.color, 0x623870, .26 + haze * .72)
        for (let sign = -1; sign <= 1; sign += 2) {
          const center = horizon + (eye.y + block.y * sign) * scale
          const start = Math.max(0, Math.round(center - scale * .46))
          const end = Math.min(rows, Math.round(center + scale * .46))
          const buffer = sign < 0 ? pixels : mirror
          const depths = sign < 0 ? depth : mirrorDepth
          for (let y = start; y < end; y++) {
            for (let p = y * cols + left; p < y * cols + right; p++) {
              if (depths[p] < d) continue
              buffer[p] = sign < 0 ? color : reflected
              depths[p] = d
            }
          }
        }
      }
    }
  }

  function water(frame, eye, horizon, focal, t, sun, daylight) {
    const { pixels, cols, rows, mirror } = frame
    for (let y = Math.ceil(horizon); y < rows; y++) {
      const v = (y - horizon) / (rows - horizon)
      const d = eye.y * focal / Math.max(1, y - horizon)
      const z = eye.z + d
      const drift = Math.sin(z * .9 + t) + Math.sin(z * .51 - t * .57)
      const offset = Math.round(drift * (1.3 + v * 3))
      const source = clamp(y + Math.round(drift * (1 + v)), 0, rows - 1) * cols
      const shade = blend(0xbc678d, 0x242053, Math.sqrt(v), 66 + 189 * smooth(v / .46))
      const ripple = blend(0xd3819a, 0x433369, Math.sqrt(v))
      // Break the reflected disc into shifting strips without flashing a
      // different random pattern every frame as the camera moves forward.
      const band = Math.sin(y * 2.33 + t * 1.17) * .48 + Math.sin(y * 1.17 - t * .86) * .52
      const spread = Math.max(0, .35 + band) * daylight * (15 + v * 47)
      const center = sun + Math.sin(y * .57 + t * .75) * (6 + v * 26) + drift * 4
      const light = blend(0xffcb93, 0xc15283, clamp(1.08 - band * .76 + v * .26))
      const width = 6 + 20 * v
      const start = (Math.sin(y * .37 - t * .8) * 16 + eye.x * 1.4 + y * 199) % 137
      for (let x = 0, p = y * cols; x < cols; x++, p++) {
        if (pixels[p]) continue
        const reflection = mirror[source + clamp(x + offset, 0, cols - 1)]
        const glint = Math.abs(x - center) < spread
        const wave = band > .39 && (x + start) % 137 < width * band
        if (glint) pixels[p] = light
        else if (wave) pixels[p] = reflection ? rgba(85, 54, 110) : ripple
        else pixels[p] = reflection || shade
      }
    }
  }

  function compose(w, h, seconds, unit = 3) {
    const t = time(seconds)
    const scene = scenery(w, h, t)
    scene.grid = unit
    const { portrait, daylight, side, dusk } = scene
    const horizon = snap(h * (portrait ? .65 : .567) + Math.sin(t * .13) * 13, unit)
    const radius = snap(portrait ? 96 : 102, unit)
    const sunX = snap(w * .5 + side * Math.min(.214 * w, 375) * smooth(dusk / 1.4) + 23 * Math.sin(t * .144), unit)
    const sunY = snap(horizon + radius - (radius + (portrait ? 132 : 204)) * daylight + 8 * Math.sin(t * .2), unit)
    const view = { ...scene, horizon, radius, sunX, sunY }
    const layout = taskLayout(w, h, t, scene)
    if (!view.portrait) {
      layout.zoom = .93
      layout.top = 27 + (layout.top - 33) * .6
      if (view.side === -1) layout.x += layout.width * (1 - layout.zoom)
    }
    layout.x = snap(layout.x, unit)
    layout.top = snap(layout.top, unit)
    return { scene, view, layout }
  }

  function draw({ c, w, h, t: seconds, cache, data }) {
    const t = time(seconds)
    const frame = cache.frame ??= surface(grid(w, h, c.canvas.width))
    const { unit, cols, rows, stage } = frame
    const { scene, view, layout } = compose(w, h, t, unit)
    const eye = camera(t)
    const world = cache.world ??= { ...valley(), pines: conifers(), lut: colors(), blocks: cabinModel() }
    const horizon = Math.round(view.horizon / unit)
    const focal = Math.min(rows * .9, cols * .82)
    const sun = Math.round(view.sunX / unit)

    // Composite every landscape layer on the same pixel lattice, including
    // the sky and reflected ridges. Enlarge only the finished scene.
    const g = stage.getContext('2d')
    g.imageSmoothingEnabled = false
    g.save()
    g.scale(1 / unit, 1 / unit)
    sky(g, cols * unit, rows * unit, t, frame.sky, view, layout)
    sunset(g, cols * unit, t, view, layout)
    g.restore()
    const peaks = cache.peaks ??= landscape(w + 880, false)
    const scale = view.portrait ? 1.78 : 2.42
    const offset = Math.round((-440 - eye.sin * 550 - eye.x * .37) / unit)
    const span = Math.round((w + 880) / unit)
    const height = Math.round(peaks.height * scale / unit)
    const mirrored = Math.round(height * .72)
    g.drawImage(peaks, offset, horizon - height, span, height)
    g.save()
    g.translate(0, horizon)
    g.scale(1, -1)
    g.drawImage(peaks, offset, -mirrored, span, mirrored)
    g.restore()
    terrain(world, frame, eye, horizon, focal)
    forest(world, frame, eye, horizon, focal)
    lodges(world, frame, eye, horizon, focal)
    water(frame, eye, horizon, focal, t, sun, scene.daylight)
    frame.ctx.putImageData(frame.raster, 0, 0)
    g.drawImage(frame.canvas, 0, 0)

    // Falloff at the edge of the lake keeps the moving graphs legible.
    const shade = g.createLinearGradient(0, rows * .68, 0, rows)
    shade.addColorStop(0, '#090d2000')
    shade.addColorStop(.57, '#090d20ce')
    shade.addColorStop(1, '#080b1bf7')
    g.fillStyle = shade
    g.fillRect(0, 0, cols, rows)
    g.save()
    g.translate(Math.round((layout.x + layout.width * layout.zoom / 2) / unit),
      Math.round((layout.top + 188 * layout.zoom) / unit))
    g.globalAlpha = smooth(scene.dusk / 1.4)
    g.scale(layout.width / (525 * unit), .65 / unit)
    halo(g, 0, 0, 470, '#090a20ea')
    g.restore()

    c.imageSmoothingEnabled = false
    c.drawImage(stage, 0, 0, cols * unit, rows * unit)
    tasks(c, t, scene, data, layout)
    charts(c, w, h, t, cache, scene, data)
  }

  return { draw, camera, compose, grid, time }
})()
