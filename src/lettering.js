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
  D: ['', '███████▄', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', '███   ███', '███████▀', '']
}

// Match Apple's release names by major version, starting at Summit's minimum.
const macOSReleases = { 13: 'VENTURA', 14: 'SONOMA', 15: 'SEQUOIA', 26: 'TAHOE', 27: 'GOLDEN GATE' }

function desktopName(host, major) {
  if (host === 'windows') return 'MICROSLOP'
  if (host !== 'macos') return 'OMARCHY'
  if (!Number.isInteger(major) || major < 1 || major > 999) return 'MACOS'
  return macOSReleases[major] || 'MACOS ' + major
}

function makeWordmark(name) {
  // A, R and H have strokes reaching into the neighboring spaces.
  const overhang = { A: 1, R: 1, H: 2 }
  const tracking = name.length <= 5 ? 4 : 2
  const rows = Array(10).fill('')
  for (const [i, letter] of [...name].entries()) {
    const glyph = blockLetters[letter]
    const gap = i ? Math.max(0, tracking - (overhang[letter] || 0) - (name[i - 1] === 'H' ? 1 : 0)) : 0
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
  const cell = 332 / width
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
