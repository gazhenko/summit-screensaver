const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')
const { macHeadings } = require('../scripts/fixture.cjs')

const read = file => readFileSync(join(__dirname, '../src', file + '.js'), 'utf8')
const lettering = ['graphics', 'lettering'].map(read).join('\n;\n')
const { desktopName, makeWordmark, logoType, blockLetters } = vm.compileFunction(
  lettering + '\nreturn { desktopName, makeWordmark, logoType, blockLetters }')()

const distributions = {
  omarchy: 'OMARCHY', arch: 'ARCH', cachyos: 'CACHYOS', rhel: 'REDHAT', redhat: 'REDHAT',
  ubuntu: 'UBUNTU', fedora: 'FEDORA', debian: 'DEBIAN', linuxmint: 'LINUX MINT',
  'opensuse-tumbleweed': 'OPENSUSE', nixos: 'NIXOS', pop: 'POP OS', endeavouros: 'ENDEAVOUROS',
  'future-os': 'FUTURE OS', zorin: 'ZORIN', mx: 'MX', kubuntu: 'KUBUNTU'
}

test('Linux renders its own distro ID, including derivatives and unlisted distributions', () => {
  for (const [id, name] of Object.entries(distributions)) {
    assert.equal(desktopName('linux', id), name)
    assert.equal(desktopName('linux', id.toUpperCase()), name)
  }
  for (const id of [undefined, '', 'unknown', '../../name', 'a'.repeat(65), {}, '__proto__']) {
    assert.equal(desktopName('linux', id), 'LINUX')
  }
  assert.equal(desktopName('linux', 'futureos-desktop-edition'), 'FUTUREOS')
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    assert.equal(blockLetters[letter].length, 10)
    assert.match(blockLetters[letter].join(''), /^[ ▀▄█]+$/)
  }
})

test('the Mac uses the running release, with a numeric fallback for newer systems', () => {
  for (const [major, name] of Object.entries(macHeadings)) {
    assert.equal(desktopName('macos', Number(major)), name)
  }
  assert.equal(desktopName('macos', 28), 'MACOS 28')
  for (const invalid of [NaN, undefined, 0, -1, 1.25, '26', Infinity]) {
    assert.equal(desktopName('macos', invalid), 'MACOS')
  }
  assert.equal(desktopName('windows'), 'MICROSLOP')
  assert.equal(desktopName(), 'OMARCHY')
})

test('every desktop name fits the original footprint, including glints and the two-word name', () => {
  for (const name of [...Object.values(distributions), 'LINUX', 'MICROSLOP', ...Object.values(macHeadings), 'MACOS 28', '0123456789']) {
    for (const letter of name.replaceAll(' ', '')) {
      assert.equal(blockLetters[letter]?.length, 10, letter)
      assert.match(blockLetters[letter].join(''), /█/)
    }
    const mark = makeWordmark(name)
    let sx, sy, right = 0
    const c = {
      save() {}, restore() {},
      scale(x, y) { sx = x; sy = y },
      createLinearGradient() { return { addColorStop() {} } },
      beginPath() {}, fill() {},
      rect(x, y, w, h) {
        right = Math.max(right, (x + w) * sx)
        assert.ok((y + h) * sy < 95, name + ' overlaps the first task')
      }
    }
    for (const t of [0, 2, 4, 6, 8]) logoType(c, t, 1, mark)
    assert.ok(right >= (mark.width < 56 ? 140 : 332) && right < 367, name + ' should fit next to the count')
  }
})

// Exercise the actual player entry points with synthetic data. The scene
// functions capture what the player sends to the canvas on each frame.
async function player(host, release, initial) {
  let receive, nextFrame, drawn
  const replies = []
  const webview = {
    addEventListener(event, handler) { assert.equal(event, 'message'); receive = handler },
    postMessage(message) { replies.push(message) }
  }
  const window = {}
  if (host === 'windows') window.chrome = { webview }
  if (host === 'macos') window.webkit = { messageHandlers: { summit: webview } }
  const draw = scene => ({ data }) => { drawn = { scene, data } }
  const context = vm.createContext({
    window, renderer: { ready: Promise.resolve() },
    document: { querySelector: () => ({ getContext: () => ({ save() {}, restore() {}, setTransform() {} }) }) },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, performance,
    addEventListener() {}, requestAnimationFrame(callback) { nextFrame = callback },
    flight: { draw: draw('flight') }, summit: draw('classic')
  })
  for (const source of [lettering, read('activity'), read('demo'), read('player')]) vm.runInContext(source, context)
  function update(data) {
    if (host === 'windows') receive({ data })
    else if (host === 'macos' || host === 'linux') window.updateSummit(data, host, release)
    else window.updateSummit(data)
  }
  if (initial) update(initial)
  assert.equal(nextFrame, undefined, 'wait for WebAssembly before requesting a frame')
  await context.renderer.ready
  nextFrame(0)
  if (!initial) assert.equal(drawn, undefined, 'no Omarchy flash while waiting for the host')
  let time = 0
  return { replies, first: drawn, send(data) {
    update(data)
    nextFrame(time += 1000)
    return drawn
  } }
}

test('a host update during compilation supplies the first frame without a second message', async () => {
  const { first, replies } = await player('windows', null, { scene: 'classic', demo: true })
  assert.equal(first.scene, 'classic')
  assert.deepEqual(replies, ['painted:classic:MICROSLOP'])
})

test('native previews and live scenes keep the host heading separate from sample and task data', async () => {
  for (const [host, release, expected] of [
    ['omarchy', null, 'OMARCHY'], ['windows', null, 'MICROSLOP'],
    ...Object.entries(distributions).map(([id, name]) => ['linux', id, name]),
    ['macos', 26, 'TAHOE'], ['macos', 15, 'SEQUOIA'], ['macos', 28, 'MACOS 28']
  ]) {
    for (const scene of ['flight', 'classic']) {
      const { send, replies } = await player(host, release)
      const preview = send({ scene, demo: true })
      assert.equal(preview.scene, scene)
      const heading = preview.data.wordmark
      assert.equal(heading.name, expected)
      assert.deepEqual(replies, host === 'omarchy' || host === 'linux' ? [] : ['painted:' + scene + ':' + expected])
      const metrics = [10, 20, null]
      const live = send({ scene, private: true, rows: [{ status: 'running' }], metrics })
      assert.equal(live.data.agents[0].title, 'Agent 01')
      assert.equal(live.data.wordmark, heading)
      const offline = send({ scene, agents: null, metrics, wordmark: { name: 'UNTRUSTED' } })
      assert.equal(offline.data.wordmark, heading)
    }
  }
})
