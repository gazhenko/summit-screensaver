'use strict'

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
// Keep the original seven glyphs and extend the same half-block grid for
// desktop names. Each entry contains the ten rows of a single letter.
const blockLetters = {
  '0': ['', ' ▄█████▄', '███   ███', '███   ███', '███ ▄████', '████▀ ███', '███   ███', '███   ███', ' ▀█████▀', ''],
  '1': ['', '  ▄█', '▄███', '▀███', ' ███', ' ███', ' ███', ' ███', '█████', ''],
  '2': ['', ' ▄█████▄', '███   ███', '▀▀    ███', '    ▄███▀', '  ▄███▀', '▄███▀', '███   ▄▄█', '█████████', ''],
  '3': ['', '███████▄', '      ███', '      ███', '  ▄▄▄██▀', '  ▀▀▀██▄', '      ███', '      ███', '███████▀', ''],
  '4': ['', '    ▄███', '   █████', '  ██▀███', ' ██▀ ███', '███▄▄███▄', '▀▀▀▀▀███▀', '     ███', '     ███', ''],
  '5': ['', '█████████', '███', '███', '███████▄', '      ▀██', '      ███', '██▄   ███', '▀██████▀', ''],
  '6': ['', ' ▄██████▄', '███   ███', '███', '███████▄', '███   ███', '███   ███', '███   ███', ' ▀█████▀', ''],
  '7': ['', '█████████', '█▀    ███', '     ███▀', '    ███▀', '   ███▀', '  ███▀', ' ███▀', ' ███', ''],
  '8': ['', ' ▄█████▄', '███   ███', '███   ███', '▀██▄▄▄██▀', '▄██▀▀▀██▄', '███   ███', '███   ███', ' ▀█████▀', ''],
  '9': ['', ' ▄█████▄', '███   ███', '███   ███', '███   ███', '▀████████', '      ███', '███   ███', ' ▀█████▀', ''],
  O: ['', ' ▄█████▄', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', ' ▀█████▀', ''],
  M: ['      ▄▄▄', ' ▄███████████▄', '███   ███   ███', '███   ███   ███', '███   ███   ███', '███   ███   ███', '███   ███   ███', '███   ███   ███', ' ▀█   ███   █▀', ''],
  A: ['', '  ▄███████', ' ███   ███', ' ███   ███', '▄███▄▄▄███', '▀███▀▀▀███', ' ███   ███', ' ███   ███', ' ███   █▀', ''],
  R: ['', '  ▄███████', ' ███   ███', ' ███   ███', '▄███▄▄▄██▀', '▀███▀▀▀▀', '██████████', ' ███   ███', ' ███   ███', ' ███   █▀'],
  C: ['', ' ▄███████', '███   ███', '███   █▀', '███', '███', '███   █▄', '███   ███', '███████▀', ''],
  H: ['', '   ▄█   █▄', '  ███   ███', '  ███   ███', ' ▄███▄▄▄███▄', '▀▀███▀▀▀███', '  ███   ███', '  ███   ███', '  ███   █▀', ''],
  Y: ['', ' ▄█   █▄', '███   ███', '███   ███', '███▄▄▄███', '▀▀▀▀▀▀███', '▄██   ███', '███   ███', ' ▀█████▀', ''],
  T: ['', '▄█████████▄', '█▀  ███  ▀█', '    ███', '    ███', '    ███', '    ███', '    ███', '    █▀', ''],
  E: ['', ' ▄███████', '███   ███', '███   █▀', '███▄▄▄', '███▀▀▀', '███   █▄', '███   ███', '████████▀', ''],
  I: ['', '▄█████▄', '  ███', '  ███', '  ███', '  ███', '  ███', '  ███', '▀█████▀', ''],
  S: ['', ' ▄███████', '███   ███', '███   █▀', '▀███▄▄▄', '  ▀▀▀▀███', '▄█    ███', '███   ███', '███████▀', ''],
  L: ['', ' ▄█', '███', '███', '███', '███', '███   █▄', '███   ███', '████████▀', ''],
  P: ['', ' ▄██████▄', '███   ███', '███   ███', '███▄▄▄██▀', '███▀▀▀▀', '███', '███', '███', '█▀'],
  V: ['', ' ▄█    █▄', '███    ███', '███    ███', '███    ███', '███    ███', '▀██▄  ▄██▀', ' ▀██████▀', '   ▀██▀', ''],
  N: ['', ' ▄█      █▄', '████     ███', '█████    ███', '███▀██▄  ███', '███  ▀██▄███', '███    █████', '███     ████', '███      █▀', ''],
  U: ['', ' ▄█   █▄', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', ' ▀█████▀', ''],
  Q: ['', ' ▄█████▄', '███   ███', '███   ███', '███   ███', '███   ███', '███ ▄ ███', '███ ▀████', ' ▀██████▄', '       ▀█▄'],
  G: ['', ' ▄███████', '███   ███', '███   █▀', '███', '███  ▀███', '███   ███', '███   ███', '████████▀', ''],
  D: ['', '███████▄', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', '███████▀', ''],
  B: ['', '███████▄', '███   ███', '███   ███', '███▄▄▄██▀', '███▀▀▀██▄', '███   ███', '███   ███', '███████▀', ''],
  F: ['', ' ▄███████', '███   ███', '███   █▀', '███▄▄▄', '███▀▀▀', '███', '███', '███', '█▀'],
  J: ['', '  ▄██████', '      ███', '      ███', '      ███', '      ███', '▄█    ███', '███   ███', ' ▀█████▀', ''],
  K: ['', ' ▄█    █▄', '███   ███', '███  ▄██▀', '███▄██▀', '███▀██▄', '███  ▀██▄', '███   ███', '███    █▀', ''],
  W: ['', ' ▄█   ███   █▄', '███   ███   ███', '███   ███   ███', '███   ███   ███', '███   ███   ███', '███   ███   ███', '███   ███   ███', ' ▀███████████▀', '      ▀▀▀'],
  X: ['', ' ▄█     █▄', '███     ███', '▀███▄ ▄███▀', '  ▀█████▀', '  ▄█████▄', '▄███▀ ▀███▄', '███     ███', ' ▀█     █▀', ''],
  Z: ['', '█████████', '██   ▄███', '▀  ▄███▀', '  ▄███▀', ' ▄███▀', '▄███▀   ▄', '███▀   ██', '█████████', '']
}

// Match Apple's release names by major version, starting at Summit's minimum.
const macOSReleases = { 13: 'VENTURA', 14: 'SONOMA', 15: 'SEQUOIA', 26: 'TAHOE', 27: 'GOLDEN GATE' }

// Prefer the distro's own ID over its base. Expand IDs that don't read like
// their desktop names, then let new distributions use the same alphabet.
const linuxNames = {
  archlinux: 'ARCH', rhel: 'REDHAT', 'redhat-enterprise-linux': 'REDHAT',
  linuxmint: 'LINUX MINT', pop: 'POP OS',
  'opensuse-leap': 'OPENSUSE', 'opensuse-tumbleweed': 'OPENSUSE',
  ol: 'ORACLE', amzn: 'AMAZON', unknown: 'LINUX'
}

function linuxName(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(id)) return 'LINUX'
  id = id.toLowerCase()
  if (Object.hasOwn(linuxNames, id)) return linuxNames[id]
  const name = id.replace(/[._-]+/g, ' ').trim().toUpperCase()
  // Keep the first recognizable part of very long edition IDs.
  return name.length <= 12 ? name : name.split(' ')[0].slice(0, 12)
}

function desktopName(host, release) {
  if (host === 'linux') return linuxName(release)
  if (host === 'windows') return 'MICROSLOP'
  if (host !== 'macos') return 'OMARCHY'
  if (!Number.isInteger(release) || release < 1 || release > 999) return 'MACOS'
  return macOSReleases[release] || 'MACOS ' + release
}

function makeWordmark(name) {
  // A, R and H have strokes reaching into the neighboring spaces.
  const overhang = { A: 1, R: 1, H: 2 }
  const tracking = name.length <= 5 ? 4 : 2
  const rows = Array(10).fill('')
  for (const [i, letter] of [...name].entries()) {
    const glyph = blockLetters[letter]
    // The original H fits inside the open side of C. Against a solid stroke
    // like D in REDHAT, leave at least one empty column on either side.
    const previous = name[i - 1]
    const space = tracking - (overhang[letter] || 0) - (previous === 'H' ? 1 : 0)
    const gap = i ? Math.max(previous === 'C' ? 0 : 1, space) : 0
    const width = glyph ? Math.max(...glyph.map(s => s.length)) : 5
    for (let y = 0; y < rows.length; y++) {
      rows[y] += ' '.repeat(gap) + (glyph?.[y] || '').padEnd(width)
    }
  }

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
  return { name, width, height: mask.length, pixels, lift: new Float64Array(width) }
}

const omarchyMark = makeWordmark('OMARCHY')

function logoType(c, t, handoff, wordmark = omarchyMark) {
  const { width, height, pixels, lift } = wordmark
  const cell = 332 / Math.max(width, 56)
  const sweep = (t * 15) % (width + 41) - 21
  for (let x = 0; x < lift.length; x++) lift[x] = .208 * Math.sin(x * .115 - t * 1.41)

  c.save()
  c.globalAlpha = smooth(handoff / .81)
  // The count and the first task stay put for both short and long names.
  c.scale(cell, 332 / omarchyMark.width * .887)
  const ivory = c.createLinearGradient(0, 0, 0, height)
  ivory.addColorStop(0, '#fffef4')
  ivory.addColorStop(.66, '#fff1d9')
  ivory.addColorStop(1, '#f9c9a7')
  // A single fill per ink avoids setting a gradient for hundreds of cells.
  for (const highlight of [false, true]) {
    c.fillStyle = highlight ? '#ffffff' : ivory
    c.beginPath()
    for (const { x, y, glint } of pixels) {
      const distance = Math.abs(x - y * .36 - sweep)
      if ((distance < .76) !== highlight) continue
      const top = y + lift[x]
      c.rect(x, top, 1.045, 1.065)
      if (glint && distance < 3.8) {
        c.rect(x - .9, top + .34, 2.7, .23)
        c.rect(x + .28, top - 1, .24, 3)
      }
    }
    c.fill()
  }
  c.restore()
}
