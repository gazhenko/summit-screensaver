// Compare against the last JavaScript renderer on the same machine, using
// actual Canvas drawing and synthetic data. No T3 process, server or DB.
const { execFileSync } = require('node:child_process')
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')

const baseline = '28c06ceae83715dafd8be01836204f92a07abf00'
const root = join(__dirname, '..')
const chrome = process.env.CHROMIUM || 'chromium'

function sources(original) {
  const names = ['graphics', 'lettering', 'demo', 'summit', 'flight']
  if (!original) names.unshift('blood', 'renderer')
  return names.map(name => {
    const file = 'src/' + name + '.js'
    return original
      ? execFileSync('git', ['show', baseline + ':' + file], { cwd: root, encoding: 'utf8' })
      : readFileSync(join(root, file), 'utf8')
  }).join('\n;\n')
}

// Each renderer runs in its own scope with its own canvas. Read back one
// pixel to flush deferred Canvas operations before stopping the timer.
function player() {
  const canvas = document.createElement('canvas')
  canvas.width = 1920
  canvas.height = 1080
  const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  const { scale, w, h } = summitViewport(canvas.width, canvas.height)
  const cache = {}
  return (mode, t) => {
    const draw = mode === 'Flight' ? flight.draw : summit
    const now = 20000 + t * 1000
    const data = { ...demoSample(t, now), now }
    const start = performance.now()
    c.save()
    c.setTransform(scale, 0, 0, scale, 0, 0)
    draw({ c, w, h, data, t, cache })
    c.restore()
    c.getImageData(0, 0, 1, 1)
    return performance.now() - start
  }
}

function compare(players) {
  const results = {}
  for (const mode of ['Flight', 'Classic']) {
    const times = [[], []]
    for (let i = -12; i < 160; i++) {
      const t = i < 0 ? (i + 12) / 20 : i * 2
      for (const j of i % 2 ? [1, 0] : [0, 1]) {
        const ms = players[j](mode, t)
        if (i >= 0) times[j].push(ms)
      }
    }
    results[mode] = times.map(a => {
      a.sort((x, y) => x - y)
      return { median: (a[79] + a[80]) / 2, p95: a[151] }
    })
  }
  document.body.textContent = JSON.stringify(results)
}

const dir = mkdtempSync(join(tmpdir(), 'summit-benchmark-'))
try {
  const page = join(dir, 'bench.html')
  const renderers = [true, false].map(old => '(async () => {\n' + sources(old) +
    (old ? '' : '\n;await renderer.ready') + '\n;return (' + player + ')()\n})()')
  writeFileSync(page, '<!doctype html><body><script>Promise.all([' + renderers.join(',') + ']).then(' + compare + ')</script>')
  const html = execFileSync(chrome, ['--headless', '--disable-gpu', '--disable-background-networking',
    '--no-first-run', '--user-data-dir=' + dir, '--dump-dom', pathToFileURL(page).href],
    { encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'pipe', 'ignore'] })
  const match = html.match(/<body>(\{.*\})<\/body>/)
  if (!match) throw new Error('Benchmark did not finish in Chromium')
  console.log('1920×1080, 160 warm frames, software Canvas, JavaScript → Blood')
  for (const [mode, [before, after]] of Object.entries(JSON.parse(match[1]))) {
    for (const key of ['median', 'p95']) {
      const ratio = before[key] / after[key]
      console.log(mode, key, before[key].toFixed(2), '→', after[key].toFixed(2), 'ms', ratio.toFixed(2) + '×')
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
