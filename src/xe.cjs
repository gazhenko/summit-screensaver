'use strict'

const { readFileSync, readdirSync, readlinkSync, statSync } = require('node:fs')
const { basename } = require('node:path')

function entries(path) {
  try { return readdirSync(path) } catch { return [] }
}

// Check device numbers without reading the names or contents of open files.
function* xeClients(root, cache) {
  const devices = new Set()
  for (const name of entries(root + '/sys/class/drm')) {
    if (!/^(card|renderD)\d+$/.test(name)) continue
    try {
      if (basename(readlinkSync(root + '/sys/class/drm/' + name + '/device/driver')) !== 'xe') continue
      const node = statSync(root + '/dev/dri/' + name)
      if (node.isCharacterDevice()) devices.add(node.rdev)
    } catch { /* Device absent or inaccessible. */ }
  }
  if (!devices.size) return

  // On Linux the size of /proc/PID/fd tracks the open descriptor count.
  // Rescan on changes and periodically for replacements with the same count.
  const now = performance.now()
  if (now >= cache.refreshAt) {
    cache.handles.clear()
    cache.refreshAt = now + 5000
  }
  const uid = process.getuid()
  for (const pid of entries(root + '/proc')) {
    if (!/^\d+$/.test(pid)) continue
    const base = root + '/proc/' + pid
    let dir
    try { dir = statSync(base + '/fd') } catch { continue }
    if (dir.uid !== uid) continue
    const saved = cache.handles.get(dir.ino)
    const fds = saved?.size === dir.size ? saved.fds : entries(base + '/fd')
    const matches = []
    for (const fd of fds) {
      try {
        const node = statSync(base + '/fd/' + fd, { throwIfNoEntry: false })
        if (!devices.has(node?.rdev)) continue
        matches.push(fd)
        yield readFileSync(base + '/fdinfo/' + fd, 'utf8')
      } catch { /* The process or descriptor can disappear between reads. */ }
    }
    cache.handles.set(dir.ino, { size: dir.size, fds: matches })
  }
}

// The kernel reports cumulative busy cycles and a matching GPU timestamp.
// A DRM client can be shared across many descriptors and processes.
function counters(clients) {
  const result = new Map()
  for (const text of clients) {
    const fields = new Map()
    for (const [, key, value] of text.matchAll(/^drm-([\w.-]+):[ \t]*(\S+)[ \t]*$/gm)) {
      fields.set(key, value)
    }
    const id = fields.get('client-id')
    if (fields.get('driver') !== 'xe' || !/^\d+$/.test(id)) continue
    const device = fields.get('pdev') || ''
    for (const [key, busy] of fields) {
      if (!key.startsWith('cycles-') || key === 'cycles-') continue
      const engine = key.slice('cycles-'.length)
      const total = fields.get('total-cycles-' + engine)
      const capacity = fields.get('engine-capacity-' + engine) ?? '1'
      if (!/^\d+$/.test(busy) || !/^\d+$/.test(total) || !/^[1-9]\d*$/.test(capacity)) continue
      const group = device + '/' + engine
      result.set(group + '/' + id, { group, busy: BigInt(busy), total: BigInt(total), capacity: Number(capacity) })
    }
  }
  return result
}

function createXeSampler(root = '') {
  let previous = new Map()
  const cache = { handles: new Map(), refreshAt: 0 }
  return function sample(clients = xeClients(root, cache)) {
    const current = counters(clients)
    const usage = new Map()
    for (const [key, now] of current) {
      const before = previous.get(key)
      if (!before || now.total < before.total || now.capacity !== before.capacity) continue
      if (now.total === before.total) {
        current.set(key, before)
        continue
      }
      // DRM permits brief backwards steps. Keep the high-water mark so
      // catching up on the next sample doesn't count the same cycles twice.
      if (now.busy < before.busy) {
        now.busy = before.busy
        continue
      }
      const share = Number(now.busy - before.busy) / Number(now.total - before.total) / now.capacity
      usage.set(now.group, (usage.get(now.group) || 0) + share)
    }
    previous = current
    return usage.size ? Math.min(100, Math.round(100 * Math.max(...usage.values()))) : null
  }
}

module.exports = { createXeSampler }
