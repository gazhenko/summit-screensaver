const { test } = require('node:test')
const assert = require('node:assert/strict')
const { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { spawnSync } = require('node:child_process')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

// Exercise the real launcher with a disposable session. No display, database,
// system counters or changes to the user's lock and privacy settings are needed.
function desktop(t) {
  const root = mkdtempSync(join(tmpdir(), 'summit linux-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const file = name => join(root, name)
  const script = (name, body) => writeFileSync(file(name), '#!/bin/sh\nset -eu\n' + body, { mode: 0o755 })
  for (const name of ['launch', 'run.cjs']) copyFileSync(join(__dirname, '../src', name), file(name))
  writeFileSync(file('feed.cjs'), `
    module.exports = { primeMetrics() {}, snapshot: async hide => ({
      agents: [], metrics: [12, 34, null], hidden: hide
    }) }
  `)
  script('loginctl', `
    test "$1" = show-session
    if test -f "$HOME/seen"; then echo LockedHint=yes; echo Active=yes; exit; fi
    printf '%s\\n' "$SESSION"
  `)
  script('fullscreen', `
    if test "$#" = 1 && test "$1" = --distribution; then echo cachyos; exit; fi
    IFS= read -r frame
    printf '%s\\n' "$frame" > "$HOME/seen"
    if test -z "$SESSION"; then exit; fi
    cat >/dev/null
  `)
  return {
    seen: () => existsSync(file('seen')) && JSON.parse(readFileSync(file('seen'), 'utf8')),
    run(session, ...args) {
      const result = spawnSync(file('launch'), args, {
        encoding: 'utf8', timeout: 7000,
        env: {
          HOME: root, XDG_RUNTIME_DIR: root, PATH: root + ':' + process.env.PATH,
          DISPLAY: ':99', SESSION: session
        }
      })
      if (result.error) throw result.error
      return result
    }
  }
}

test('standalone Linux withholds live data from locked, inactive and unknown sessions',
  { skip: process.platform !== 'linux' }, t => {
    const app = desktop(t)
    for (const state of ['LockedHint=yes\nActive=yes', 'Active=no\nLockedHint=no', '', 'Active=yes']) {
      const result = app.run(state, 'force')
      assert.equal(result.status, state.includes('LockedHint=') ? 0 : 1)
      assert.equal(app.seen(), false)
    }
    const check = app.run('', '--check')
    assert.equal(check.status, 0)
    const status = JSON.parse(check.stdout)
    assert.equal(status.distro, 'cachyos')
    assert.equal(status.locked, null)
    assert.equal(status.idleEnabled, undefined)
    assert.equal(app.run('', '--demo', '--classic').status, 0)
    assert.deepEqual(app.seen(), { demo: true, scene: 'classic' })
  })

test('a Linux live session closes its data pipe as soon as loginctl reports a lock',
  { skip: process.platform !== 'linux' }, t => {
    const app = desktop(t)
    const result = app.run('Active=yes\nLockedHint=no', '--private')
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual(app.seen(), { agents: [], metrics: [12, 34, null], hidden: true, scene: 'flight' })
  })
