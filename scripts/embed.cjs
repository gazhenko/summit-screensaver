// Embed the exact same canvas player and query in both native desktop builds.
// The page contains no user data. Samples travel as JSON after navigation.
const { createHash } = require('node:crypto')
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const root = join(__dirname, '..')
const read = file => readFileSync(join(root, 'src', file), 'utf8').replaceAll('\r\n', '\n')
const hash = text => "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"

function page() {
  const html = read('index.html')
  const scripts = [...html.matchAll(/<script src="([\w.]+)"><\/script>/g)].map(match => read(match[1])).join('\n;\n')
  const styles = read('summit.css')
  return html.replace(/  <script src=.*\n/g, '')
    .replace("script-src 'self'", 'script-src ' + hash(scripts))
    .replace("style-src 'self'", 'style-src ' + hash(styles))
    .replace('<link rel="stylesheet" href="summit.css">', () => '<style>' + styles + '</style>')
    .replace('</body>', () => '<script>' + scripts + '</script>\n</body>')
}

function literal(value) {
  // MSVC limits each source literal to 16 KiB.
  if (value.includes(')SUMMIT"')) throw new Error('Invalid raw string delimiter')
  return value.match(/[\s\S]{1,8000}/gu).map(part => 'R"SUMMIT(' + part + ')SUMMIT"').join('\n')
}

if (require.main === module) {
  const build = join(root, 'build')
  mkdirSync(build, { recursive: true })
  writeFileSync(join(build, 'assets.hpp'),
    '#pragma once\nnamespace summit {\ninline constexpr char page[] = ' + literal(page()) +
    ';\ninline constexpr char query[] = ' + literal(read('activity.sql')) + ';\n}\n')
}

module.exports = { page }
