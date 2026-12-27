'use strict'

// The sample scene has a deterministic 30-second lead-in so a preview opens
// on a complete graph. Live charts start empty and take only real samples.
function demoMetrics(tick) {
  const wave = Math.sin
  return [
    38 + 14 * wave(tick * .75) + 11 * wave(tick * 1.87) + 19 * wave(tick * .29) ** 8,
    58 + 5 * wave(tick * .36) + 3 * wave(tick * .81) + 6 * wave(tick * .14),
    26 + 11 * wave(tick * 1.05) + 7 * wave(tick * .33) + 29 * wave(tick * .49) ** 6
  ].map(Math.round)
}

function demoSample(seconds, now = Date.now()) {
  const work = [
    ['Codex', 'Atlas', 'Build the trail map', 'Editing files', 227],
    ['Claude', 'Waypoint', 'Test offline search', 'Running tests', 104],
    ['OpenCode', 'Lookout', 'Review the last deploy', 'Checking Git', 571],
    ['Gemini', 'Beacon', 'Simplify route planning', 'Searching code', 82]
  ]
  const tick = Math.floor(seconds)
  const history = []
  for (let time = tick - 30; time <= tick; time++) history.push({ time, metrics: demoMetrics(time) })
  return {
    agents: work.map(([name, project, title, action, ago]) => ({
      name, project, title, action, since: now - (ago + seconds) * 1000
    })),
    metrics: history.at(-1).metrics,
    history
  }
}
