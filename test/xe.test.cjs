const test = require('node:test')
const assert = require('node:assert/strict')
const { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { createXeSampler } = require('../src/xe.cjs')

function client(id, busy, total, device = '0000:00:02.0') {
  return [
    'drm-driver:\txe',
    'drm-client-id:\t' + id,
    'drm-pdev:\t' + device,
    'drm-total-system:\t4096 KiB',
    'drm-cycles-rcs:\t' + busy,
    'drm-total-cycles-rcs:\t' + total,
    ''
  ].join('\n')
}

test('Xe needs two samples, distinguishes zero from unavailable and forgets vanished clients', () => {
  const sample = createXeSampler()
  assert.equal(sample([]), null)
  assert.equal(sample([client(1, 10, 100)]), null)
  assert.equal(sample([client(1, 10, 200)]), 0)
  assert.equal(sample([client(1, 50, 300)]), 40)
  assert.equal(sample([client(2, 50, 400)]), null)
  assert.equal(sample([]), null)
  assert.equal(sample([client(2, 90, 500)]), null)
})

test('Xe deduplicates shared clients, sums their shares and keeps devices and engines separate', () => {
  const sample = createXeSampler()
  const a = client(1, 100, 1000) + 'drm-cycles-bcs: 0\ndrm-total-cycles-bcs: 1000\n'
  const b = client(1, 120, 1100) + 'drm-cycles-bcs: 25\ndrm-total-cycles-bcs: 1100\n'
  const other = '0000:03:00.0'
  assert.equal(sample([a, a, client(2, 50, 500), client(1, 5, 800, other)]), null)
  // 20% + 15% render, 25% copy, 30% on another GPU with a reused client ID.
  assert.equal(sample([b, client(2, 80, 700), b, client(1, 35, 900, other)]), 35)
})

test('Xe normalizes grouped engines, bounds overlap and preserves 64-bit deltas', () => {
  const sample = createXeSampler()
  const start = 2n ** 60n
  const grouped = (busy, total) => client(0, start + busy, start + total) + 'drm-engine-capacity-rcs: 2\n'
  assert.equal(sample([grouped(0n, 0n)]), null)
  assert.equal(sample([grouped(150n, 100n)]), 75)
  assert.equal(sample([grouped(360n, 200n)]), 100)
})

test('Xe skips stalled clocks, resets the baseline on clock rollback and filters transient drops', () => {
  const sample = createXeSampler()
  assert.equal(sample([client(1, 200, 1000)]), null)
  assert.equal(sample([client(1, 200, 1000)]), null)
  assert.equal(sample([client(1, 190, 1100)]), null)
  assert.equal(sample([client(1, 210, 1200)]), 10)
  assert.equal(sample([client(1, 1, 10)]), null)
  assert.equal(sample([client(1, 31, 110)]), 30)
})

test('Xe ignores unrelated and malformed fdinfo without losing valid measurements', () => {
  const sample = createXeSampler()
  const noise = tick => [
    client(1, tick, tick).replace('xe', 'i915'),
    client(2, tick, tick) + 'drm-engine-capacity-rcs: 0\n',
    client(3, 'invalid', tick),
    client(4, tick, tick).replace('drm-total-cycles-rcs', 'unrelated'),
    client('?', tick, tick),
    'pos:\t0\nflags:\t0100002\n'
  ]
  assert.equal(sample(noise(100)), null)
  assert.equal(sample(noise(200)), null)
  assert.equal(sample([...noise(300), client(5, 10, 100)]), null)
  assert.equal(sample([...noise(400), client(5, 22, 200)]), 12)
})

test('Xe discovery checks device identity even when a cached descriptor is reused',
  { skip: process.platform !== 'linux' }, t => {
    const root = mkdtempSync(join(tmpdir(), 'summit-xe-'))
    t.after(() => rmSync(root, { recursive: true, force: true }))
    const sample = createXeSampler(root)
    assert.equal(sample(), null)
    for (const path of ['sys/class/drm/renderD128/device', 'dev/dri', 'proc/42/fd', 'proc/42/fdinfo']) {
      mkdirSync(join(root, path), { recursive: true })
    }
    symlinkSync('/drivers/xe', join(root, 'sys/class/drm/renderD128/device/driver'))
    symlinkSync('/dev/null', join(root, 'dev/dri/renderD128'))
    const fd = join(root, 'proc/42/fd/8')
    const info = join(root, 'proc/42/fdinfo/8')
    symlinkSync('/dev/null', fd)
    symlinkSync('/dev/zero', join(root, 'proc/42/fd/9'))
    symlinkSync('/missing', join(root, 'proc/42/fd/10'))
    writeFileSync(info, client(1, 10, 100))
    writeFileSync(join(root, 'proc/42/fdinfo/9'), client(2, 0, 100))
    assert.equal(sample(), null)
    writeFileSync(info, client(1, 50, 200))
    writeFileSync(join(root, 'proc/42/fdinfo/9'), client(2, 100, 200))
    assert.equal(sample(), 40)
    unlinkSync(fd)
    symlinkSync('/dev/zero', fd)
    writeFileSync(info, client(1, 90, 300))
    assert.equal(sample(), null)
  })
