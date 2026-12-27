const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const { join } = require('node:path')
const { fixture } = require('../scripts/fixture.cjs')
const { readAgents } = require('../src/feed.cjs')
const { agentsFromRows } = require('../src/activity.js')

function use(t) {
  const data = fixture()
  t.after(data.close)
  return data
}

test('uses latest step, provider labels and actual start time', t => {
  const { home } = use(t)
  const agents = readAgents(false, home)
  assert.deepEqual(agents.map(a => [a.name, a.title, a.project, a.action]), [
    ['Codex', 'Build the trail map', 'Atlas', 'Editing files'],
    ['Claude', 'Test offline search', 'Atlas', 'Running tests']
  ])
  assert.equal(agents[0].since, Date.parse('2026-01-01T00:02:02Z'))
  assert.equal(agents[1].since, Date.parse('2026-01-01T00:01:00Z'))
})

test('filters sensitive fields before sending native data and keeps private rows anonymous', t => {
  const { db, home, path } = use(t)
  const query = readFileSync(join(__dirname, '../src/activity.sql'), 'utf8')
  assert.doesNotMatch(db.prepare(query).get(0).rows, /secret-service|do not show me/)
  assert.doesNotMatch(db.prepare(query).get(1).rows, /Atlas|trail map|offline search/)
  const before = readFileSync(path)
  const agents = readAgents(true, home)
  assert.deepEqual(agents.map(a => a.title), ['Agent 01', 'Agent 02'])
  assert.ok(agents.every(a => !a.project))
  assert.deepEqual(readFileSync(path), before)
})

test('keeps one row per thread, preferring foreground work over delegated or queued work', t => {
  const { db, home } = use(t)
  db.exec(`
    INSERT INTO orchestration_v2_projection_subagents VALUES ('a','ra','running');
    INSERT INTO orchestration_v2_projection_runs VALUES ('rc','a','codex','queued','2026-02-01','{}');
    INSERT INTO orchestration_v2_projection_provider_threads VALUES
      ('a','pa','{"pendingBackgroundTasks":[{"runId":"ra","kind":"monitor"}]}');
  `)
  assert.deepEqual(readAgents(false, home).map(a => a.action), ['Editing files', 'Running tests'])
})

test('shows unfinished background work, dropping stale providers and archived or deleted work', t => {
  const { db, home } = use(t)
  db.exec(`
    UPDATE orchestration_v2_projection_runs SET status='completed';
    INSERT INTO orchestration_v2_projection_provider_threads VALUES
      ('a','old','{"pendingBackgroundTasks":[{"runId":"ra","kind":"monitor"}]}'),
      ('b','pb','{"pendingBackgroundTasks":[{"runId":"rb","kind":"monitor"}]}');
  `)
  assert.deepEqual(readAgents(false, home).map(a => a.action), ['Monitoring'])
  db.exec("INSERT INTO orchestration_v2_projection_subagents VALUES ('a','ra','running')")
  assert.deepEqual(readAgents(false, home).map(a => a.action), ['Waiting on agents', 'Monitoring'])
  db.exec("UPDATE orchestration_v2_projection_threads SET archived_at=1 WHERE thread_id='a'")
  assert.deepEqual(readAgents(false, home).map(a => a.action), ['Monitoring'])
  db.exec("UPDATE projection_projects SET deleted_at=1")
  assert.deepEqual(readAgents(false, home), [])
})

test('distinguishes absent, incompatible and idle databases and never creates a missing database', t => {
  const { db, home } = use(t)
  const missing = join(home, 'does-not-exist')
  assert.throws(() => readAgents(false, missing))
  assert.equal(existsSync(missing), false)
  db.exec('DELETE FROM orchestration_v2_projection_runs')
  assert.deepEqual(readAgents(false, home), [])
  db.exec('DROP TABLE projection_projects')
  assert.throws(() => readAgents(false, home))
  assert.equal(agentsFromRows(null), null)
})

test('labels waits and failures, suppresses stale tool steps and cleans control characters', () => {
  const rows = ['waiting', 'completed', 'failed'].map((step, i) => ({
    thread_id: String(i), status: 'running', step, provider: '__proto__',
    type: 'dynamic_tool', tool: 'pytest', title: '  Red\n\u202e    Oak   ', updated_at: '2020-01-01'
  }))
  const agents = agentsFromRows(rows)
  assert.deepEqual(agents.map(a => a.action), ['Awaiting input', 'Working', 'Tool failed'])
  assert.ok(agents.every(a => a.title === 'Red Oak'))
  assert.ok(agents[0].waiting)
})
