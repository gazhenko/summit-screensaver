const { readFileSync, writeFileSync, copyFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')
const dir = join(__dirname, '..')
const root = join(dir, 'build/site')
mkdirSync(root, { recursive: true })
const read = path => readFileSync(join(dir, path), 'utf8')
const prompt = read('docs/agent-prompt.txt').trim()
const html = read('site/index.html')
  .replace('{{PROMPT}}', () => prompt.replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
  .replaceAll('{{RELEASE}}', 'https://github.com/gazhenko/summit-screensaver/releases/latest/download')
writeFileSync(join(root, 'index.html'), html)
for (const file of ['site/site.css', 'site/site.js', 'assets/icon.svg', 'assets/summit.png',
  'src/graphics.js', 'src/lettering.js', 'src/blood.js', 'src/renderer.js', 'src/summit.js', 'src/flight.js', 'src/demo.js']) {
  copyFileSync(join(dir, file), join(root, file.split('/')[1]))
}
