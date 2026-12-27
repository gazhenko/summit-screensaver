-- The sole parameter masks project and thread titles before they leave SQLite.
-- A completed turn may leave a monitor or a delegated task running.
WITH preferences(hide_names) AS (VALUES (?)),
candidates(thread_id, run_id, background) AS (
  SELECT thread_id, run_id, NULL FROM orchestration_v2_projection_runs
  WHERE status IN ('queued', 'preparing', 'starting', 'running', 'waiting')
  UNION ALL
  SELECT thread_id, run_id, 'subagent' FROM orchestration_v2_projection_subagents
  WHERE status IN ('queued', 'preparing', 'starting', 'running', 'waiting')
  UNION ALL
  SELECT pt.thread_id, json_extract(task.value, '$.runId'), json_extract(task.value, '$.kind')
  FROM orchestration_v2_projection_provider_threads pt
  JOIN orchestration_v2_projection_threads owner
    ON owner.thread_id = pt.thread_id AND owner.active_provider_thread_id = pt.provider_thread_id
  JOIN json_each(pt.payload_json, '$.pendingBackgroundTasks') task
  WHERE CASE WHEN json_valid(pt.payload_json)
    THEN json_array_length(pt.payload_json, '$.pendingBackgroundTasks') > 0 ELSE 0 END
),
work AS (
SELECT t.thread_id, r.provider, r.status, c.background, r.requested_at,
       json_extract(r.payload_json, '$.startedAt') AS started,
       CASE WHEN hide_names THEN NULL ELSE substr(t.title, 1, 160) END AS title,
       CASE WHEN hide_names THEN NULL ELSE substr(p.title, 1, 160) END AS project, i.type, i.status AS step, i.updated_at,
       CASE i.type WHEN 'dynamic_tool' THEN json_extract(i.payload_json, '$.toolName')
                   WHEN 'command_execution' THEN
                   CASE
                     WHEN lower(json_extract(i.payload_json, '$.description')) LIKE '%test%' THEN 'tests'
                     WHEN lower(json_extract(i.payload_json, '$.description')) LIKE '%build%' THEN 'build'
                     WHEN lower(json_extract(i.payload_json, '$.description')) LIKE '%compil%' THEN 'compile'
                     WHEN lower(json_extract(i.payload_json, '$.description')) LIKE '%lint%' THEN 'lint'
                     WHEN lower(json_extract(i.payload_json, '$.description')) LIKE '%typecheck%' THEN 'typecheck'
                     WHEN lower(json_extract(i.payload_json, '$.description')) LIKE '%git %' THEN 'git'
                   END
       END AS tool
FROM candidates c
CROSS JOIN preferences
-- Keep the small candidate set first so SQLite probes run IDs by index.
CROSS JOIN orchestration_v2_projection_runs r ON r.run_id = c.run_id AND r.thread_id = c.thread_id
JOIN orchestration_v2_projection_threads t ON t.thread_id = r.thread_id
LEFT JOIN projection_projects p ON p.project_id = t.project_id
LEFT JOIN orchestration_v2_projection_turn_items i ON i.rowid = (
  SELECT rowid FROM orchestration_v2_projection_turn_items
  WHERE run_id = r.run_id AND c.background IS NULL ORDER BY ordinal DESC LIMIT 1
)
WHERE t.archived_at IS NULL AND t.deleted_at IS NULL
  AND p.deleted_at IS NULL AND p.archived_at IS NULL
ORDER BY c.background IS NOT NULL, r.status = 'waiting' DESC, r.status = 'queued',
         r.requested_at DESC, r.run_id
)
SELECT json_group_array(json_object(
  'thread_id', thread_id, 'provider', provider, 'status', status, 'background', background,
  'requested_at', requested_at, 'started', started, 'title', title, 'project', project,
  'type', type, 'step', step, 'updated_at', updated_at, 'tool', tool
)) AS rows FROM work;
