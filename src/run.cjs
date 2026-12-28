'use strict'

const { join } = require('node:path')
const { execFile, spawn } = require('node:child_process')
const { promisify } = require('node:util')
const { snapshot, primeMetrics } = require('./feed.cjs')

const exec = promisify(execFile)
const omarchy = process.argv[2] === 'overlay'
const program = join(__dirname, omarchy ? 'overlay' : 'fullscreen')
const args = process.argv.slice(3)
const manual = args.some(arg => ['force', '--force', '--demo'].includes(arg))
const hideNames = args.includes('--private')
const check = args.includes('--check')
const demo = args.includes('--demo')
const scene = args.findLast(arg => arg === '--classic' || arg === '--flight')?.slice(2) ?? 'flight'

// The stock shell also stops its own executable by path. Observe its idle
// and lock state so bound keys, inhibition and lock dismiss our overlay too.
async function shell(target, method) {
  try {
    const { stdout } = await exec('omarchy-shell', [target, method], { timeout: 1800 })
    return JSON.parse(stdout)
  } catch {
    return null
  }
}

async function sessionLocked() {
  if (omarchy) return shell('lock', 'isLocked')
  try {
    const { stdout } = await exec('loginctl',
      ['show-session', 'auto', '--property=Active', '--property=LockedHint'], { timeout: 1800 })
    if (/^(LockedHint=yes|Active=no)$/m.test(stdout)) return true
    if (/^LockedHint=no$/m.test(stdout) && /^Active=yes$/m.test(stdout)) return false
  } catch { /* A manual sample preview also works without logind. */ }
  return null
}

async function run() {
  if (!demo) primeMetrics()
  const [locked, idle] = await Promise.all([sessionLocked(), omarchy ? shell('idle', 'status') : null])
  if (check) {
    const { stdout } = await exec(program, ['--distribution'])
    await new Promise(resolve => setTimeout(resolve, 150))
    const { agents, metrics } = await snapshot(true)
    console.log(JSON.stringify({
      design: 'Summit', distro: stdout.trim(), scene, private: hideNames, threads: agents?.length ?? null,
      cpu: metrics[0], memory: metrics[1], gpu: metrics[2], locked,
      idleEnabled: idle?.enabled, screensaverSeconds: idle?.screensaver, lockSeconds: idle?.lock
    }))
    return
  }
  if (locked !== false) {
    if (omarchy || locked === true) return
    if (!demo) throw new Error('Cannot verify the active desktop with loginctl. Use --demo for sample data.')
  }
  const fromIdle = !manual && idle?.inIdleCycle && idle?.screensaverStarted
  const env = { ...process.env }
  if (omarchy) env.QT_QPA_PLATFORM = 'wayland'
  delete env.QT_WAYLAND_SHELL_INTEGRATION
  const overlay = spawn(program, [], { env, stdio: ['pipe', 'ignore', 'inherit'] })
  let closing = false
  function dismiss() {
    if (closing) return
    closing = true
    overlay.stdin.end()
    setTimeout(() => overlay.kill('SIGTERM'), 1500).unref()
  }
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP', 'SIGQUIT']) process.on(signal, dismiss)
  async function fallback() {
    if (closing) return
    closing = true
    if (!omarchy) {
      console.error('Summit could not start. Check the Qt WebEngine libraries and desktop session.')
      process.exit(1)
    }
    if (await sessionLocked() === false) {
      console.error('Summit could not start. Using the original Omarchy screensaver.')
      const stock = spawn('/usr/bin/omarchy-launch-screensaver', manual ? ['force'] : [], { stdio: 'inherit' })
      stock.once('exit', code => process.exit(code ?? 1))
      stock.once('error', () => process.exit(1))
    } else process.exit(0)
  }
  overlay.once('error', fallback)
  overlay.once('exit', (code, signal) => {
    if (closing || code === 0 || signal) process.exit(0)
    else fallback()
  })
  overlay.stdin.on('error', dismiss)

  async function watchSession() {
    const [isLocked, cycle] = await Promise.all([
      sessionLocked(), fromIdle ? shell('idle', 'status') : null
    ])
    if (isLocked !== false || (fromIdle && !(cycle?.enabled && cycle.inIdleCycle && cycle.screensaverStarted))) return dismiss()
    if (!closing) setTimeout(watchSession, 800)
  }
  async function update() {
    const start = performance.now()
    const data = demo ? { demo: true } : await snapshot(hideNames)
    if (closing) return
    overlay.stdin.write(JSON.stringify({ ...data, scene }) + '\n')
    if (!demo) setTimeout(update, Math.max(0, 1000 - (performance.now() - start)))
  }
  if (locked === false) setTimeout(watchSession, 800)
  setTimeout(update, 180)
}

run().catch(error => {
  console.error(error.message)
  process.exit(1)
})
