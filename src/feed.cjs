// Only project/thread labels and activity metadata cross into the renderer.
const { DatabaseSync } = require('node:sqlite')
const { homedir } = require('node:os')
const { join } = require('node:path')
const { readFileSync, readdirSync } = require('node:fs')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')

const run = promisify(execFile)
const { agentsFromRows } = require('./activity.js')
const { createXeSampler } = require('./xe.cjs')
const xeUsage = createXeSampler()
const activeRuns = readFileSync(join(__dirname, 'activity.sql'), 'utf8')

function readAgents(hideNames, home = process.env.T3CODE_HOME || join(homedir(), '.t3')) {
  const source = join(home, 'userdata', 'statev2.sqlite')
  const db = new DatabaseSync(source, { readOnly: true, timeout: 100 })
  try {
    const result = db.prepare(activeRuns).get(Number(hideNames))
    return agentsFromRows(JSON.parse(result.rows), hideNames)
  } finally {
    db.close()
  }
}

const read = file => readFileSync(file, 'utf8')
let previous
function cpuUsage() {
  // Linux already counts guest time under user/nice.
  const fields = read('/proc/stat').split('\n', 1)[0].trim().split(/\s+/).slice(1, 9).map(Number)
  const total = fields.reduce((a, b) => a + b, 0)
  const idle = fields[3] + fields[4]
  const before = previous
  previous = { total, idle }
  if (!before || total <= before.total) return null
  return Math.max(0, Math.min(100, Math.round(100 * (1 - (idle - before.idle) / (total - before.total)))))
}

function memoryUsage() {
  const info = read('/proc/meminfo')
  const total = Number(info.match(/^MemTotal:\s+(\d+)/m)?.[1])
  const free = Number(info.match(/^MemAvailable:\s+(\d+)/m)?.[1])
  return total && Number.isFinite(free) ? Math.round(100 * (1 - free / total)) : null
}

const validPercent = value => /^\d+$/.test(value) && Number(value) <= 100

async function gpuUsage() {
  try {
    const { stdout } = await run('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits'], { timeout: 1400 })
    const values = stdout.trim().split(/\s+/).filter(validPercent).map(Number)
    if (values.length) return Math.max(...values)
  } catch { /* Some machines only expose DRM counters. */ }
  try {
    const values = []
    for (const card of readdirSync('/sys/class/drm').filter(name => /^card\d+$/.test(name))) {
      try {
        const value = read('/sys/class/drm/' + card + '/device/gpu_busy_percent').trim()
        if (validPercent(value)) values.push(Number(value))
      } catch {}
    }
    if (values.length) return Math.max(...values)
  } catch {}
  return xeUsage()
}

// Both counters need two samples, including for the one-shot --check.
function primeMetrics() {
  cpuUsage()
  xeUsage()
}

async function snapshot(hideNames = false) {
  let agents
  try { agents = readAgents(hideNames) } catch { agents = null }
  const metrics = [cpuUsage(), memoryUsage(), await gpuUsage()]
  return { agents, metrics }
}

module.exports = { snapshot, primeMetrics, cpuUsage, readAgents }
