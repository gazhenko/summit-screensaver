const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { Script } = require('node:vm')
const { page } = require('../scripts/embed.cjs')

test('embedded page is self-contained and only permits its own scripts and styles', () => {
  const html = page()
  assert.doesNotMatch(html, /<script src|<link rel|unsafe-inline|https?:\/\//i)
  assert.match(html, /default-src 'none'/)
  for (const tag of ['script', 'style']) {
    const source = html.split('<' + tag + '>')[1].split('</' + tag + '>')[0]
    if (tag === 'script') new Script(source)
    const hash = createHash('sha256').update(source).digest('base64')
    assert.ok(html.includes(tag + "-src 'sha256-" + hash + "'"))
  }
})
