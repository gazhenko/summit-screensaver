const { execFileSync, spawnSync } = require('node:child_process')
const { join } = require('node:path')
const { strict: assert } = require('node:assert')
const { fixture, macHeadings } = require('./fixture.cjs')

const program = process.platform === 'win32' ? 'build/windows/Summit.exe' : 'build/Summit.app/Contents/MacOS/Summit'
const db = fixture()
try {
  function run(arg, home = db.home) {
    const result = spawnSync(program, [arg], {
      encoding: 'utf8', timeout: 35000, env: { ...process.env, T3CODE_HOME: home }
    })
    if (result.error) throw result.error
    assert.equal(result.status, 0, arg + ' failed. ' + result.stderr + ' ' + result.signal)
    return result.stdout
  }
  const live = JSON.parse(run('--check'))
  assert.equal(live.t3, 'active')
  for (const name of ['cpu', 'memory', 'gpu']) {
    assert.ok(live[name] === null || (Number.isInteger(live[name]) && live[name] >= 0 && live[name] <= 100))
  }
  assert.notEqual(live.memory, null)
  console.log('Native host reads a synthetic T3 home and system metrics', live)
  assert.equal(JSON.parse(run('--check', join(db.home, 'missing'))).t3, 'unavailable')
  // WebView2 checks the exact heading before exiting. On Mac, compare the
  // WKWebView reply to a version read independently of the application.
  let heading = 'MICROSLOP'
  if (process.platform === 'darwin') {
    const version = execFileSync('/usr/bin/sw_vers', ['-productVersion'], { encoding: 'utf8' })
    const major = Number.parseInt(version, 10)
    heading = macHeadings[major] || 'MACOS ' + major
  }
  for (const scene of ['flight', 'classic']) {
    const reply = run(scene === 'flight' ? '--smoke-test' : '--smoke-classic')
    if (process.platform === 'darwin') assert.equal(reply.trim(), 'painted:' + scene + ':' + heading)
  }
  console.log('Flight and Classic each painted a frame with ' + heading + ' and live samples.')
  db.db.exec("DELETE FROM orchestration_v2_projection_runs")
  assert.equal(JSON.parse(run('--check')).t3, 'idle')
} finally {
  db.close()
}
