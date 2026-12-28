'use strict'

const { DatabaseSync } = require('node:sqlite')
const { mkdirSync, mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

// This fixture is intentionally small. No rows are copied from a real T3 home.
function fixture() {
  const home = mkdtempSync(join(tmpdir(), 'Summit test ⛰-'))
  mkdirSync(join(home, 'userdata'))
  const path = join(home, 'userdata', 'statev2.sqlite')
  const db = new DatabaseSync(path)
  db.exec(`
    CREATE TABLE projection_projects(project_id TEXT PRIMARY KEY, title TEXT, deleted_at, archived_at);
    CREATE TABLE orchestration_v2_projection_threads(
      thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, active_provider_thread_id TEXT, deleted_at, archived_at);
    CREATE TABLE orchestration_v2_projection_runs(
      run_id TEXT PRIMARY KEY, thread_id TEXT, provider TEXT, status TEXT, requested_at TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_subagents(thread_id TEXT, run_id TEXT, status TEXT);
    CREATE TABLE orchestration_v2_projection_provider_threads(thread_id TEXT, provider_thread_id TEXT, payload_json TEXT);
    CREATE TABLE orchestration_v2_projection_turn_items(
      run_id TEXT, ordinal INTEGER, type TEXT, status TEXT, updated_at TEXT, payload_json TEXT);
    CREATE INDEX by_item ON orchestration_v2_projection_turn_items(run_id,ordinal);
    INSERT INTO projection_projects VALUES('p','Atlas',NULL,NULL);
    INSERT INTO orchestration_v2_projection_threads VALUES
      ('a','p','Build the trail map','pa',NULL,NULL),
      ('b','p','Test offline search','pb',NULL,NULL);
    INSERT INTO orchestration_v2_projection_runs VALUES
      ('ra','a','codex','running','2026-01-01T00:02:00Z','{"startedAt":"2026-01-01T00:02:02Z"}'),
      ('rb','b','claudeAgent','running','2026-01-01T00:01:00Z','{}');
    INSERT INTO orchestration_v2_projection_turn_items VALUES
      ('ra',1,'user_message','completed',NULL,'{"body":"do not show me"}'),
      ('ra',2,'file_change','running',NULL,'{}'),
      ('rb',1,'command_execution','running',NULL,'{"description":"Run tests for secret-service","command":"do not show me"}');
  `)
  return { db, home, path, close() { db.close(); rmSync(home, { recursive: true, force: true }) } }
}

// Expected headings for the native smoke tests and the shared renderer.
// https://support.apple.com/en-us/109033
const macHeadings = { 13: 'VENTURA', 14: 'SONOMA', 15: 'SEQUOIA', 26: 'TAHOE', 27: 'GOLDEN GATE' }

module.exports = { fixture, macHeadings }
