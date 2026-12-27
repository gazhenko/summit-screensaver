'use strict'

const providers = { codex: 'Codex', claudeAgent: 'Claude', claude: 'Claude', opencode: 'OpenCode', gemini: 'Gemini', antigravity: 'Antigravity' }

function activity(row) {
  const { status, type, step, tool = '' } = row
  if (row.background === 'subagent') return 'Waiting on agents'
  if (row.background === 'monitor') return 'Monitoring'
  if (row.background) return 'Background work'
  if (status === 'waiting' || step === 'waiting') return 'Awaiting input'
  if (status !== 'running') return status === 'queued' ? 'Queued' : 'Starting'
  if (step === 'completed' && Date.now() - Date.parse(row.updated_at) > 30000) return 'Working'
  if (type === 'reasoning') return 'Thinking'
  if (type === 'assistant_message') return step === 'completed' ? 'Working' : 'Writing reply'
  if (type === 'compaction') return 'Managing context'
  if (type === 'subagent') return 'Coordinating agents'
  if (type === 'user_message') return 'Reading request'
  if (step === 'failed') return 'Tool failed'
  let verbs
  if (type === 'file_change') verbs = ['Editing files', 'Edited files']
  if (type === 'file_search') verbs = ['Searching code', 'Searched code']
  if (type === 'web_search') verbs = ['Searching web', 'Searched web']
  if (type === 'command_execution' || type === 'dynamic_tool') {
    // Classify a tool or command description locally. Never display the text.
    if (/\b(test(s|ing)?|vitest|pytest|jest|specs?)\b/i.test(tool)) verbs = ['Running tests', 'Ran tests']
    else if (/\b(build(ing)?|compile|compiling|bundle)\b/i.test(tool)) verbs = ['Building', 'Built project']
    else if (/\b(lint|typecheck|check types)\b/i.test(tool)) verbs = ['Checking code', 'Checked code']
    else if (/\b(git|diff|commit|branch)\b/i.test(tool)) verbs = ['Checking Git', 'Checked Git']
    else if (/^(wait|sleep|poll|monitor|watch)\b/i.test(tool)) verbs = ['Monitoring', 'Checked progress']
    else if (/^(list|find|search|locate|grep)\b/i.test(tool)) verbs = ['Searching', 'Searched']
    else if (/^(read|inspect|view|open)\b/i.test(tool)) verbs = ['Inspecting', 'Inspected']
    else if (/^(check|verify|validate)\b/i.test(tool)) verbs = ['Verifying', 'Verified']
    else if (/^(edit|write|multiedit|apply_patch)$/i.test(tool)) verbs = ['Editing files', 'Edited files']
    else if (/^(read|view_image)$/i.test(tool)) verbs = ['Reading files', 'Read files']
    else if (/^(glob|grep|find|search)$/i.test(tool)) verbs = ['Searching code', 'Searched code']
    else if (/browser|web_search|websearch|webfetch/i.test(tool)) verbs = ['Browsing', 'Browsed web']
    else if (/thread_|agent|delegate/i.test(tool)) verbs = ['Coordinating agents', 'Checked agents']
    else if (type === 'command_execution') verbs = ['Running command', 'Ran command']
    else verbs = ['Using tool', 'Used tool']
  }
  return verbs ? verbs[Number(step === 'completed')] : 'Working'
}

function clean(text) {
  return String(text || '').replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, 140)
}

function agentsFromRows(rows, hideNames = false) {
  if (!Array.isArray(rows)) return null
  const threads = new Map()
  for (const row of rows) {
    if (!threads.has(row.thread_id)) threads.set(row.thread_id, row)
  }
  return [...threads.values()].map((row, index) => ({
    name: Object.hasOwn(providers, row.provider) ? providers[row.provider] : clean(row.provider) || 'Agent',
    project: hideNames ? '' : clean(row.project),
    title: hideNames ? 'Agent ' + String(index + 1).padStart(2, '0') : clean(row.title) || 'Untitled task',
    since: Date.parse(row.started || row.requested_at) || Date.now(),
    action: activity(row),
    waiting: row.status === 'waiting' || row.step === 'waiting'
  }))
}

if (typeof module !== 'undefined') module.exports = { agentsFromRows }
