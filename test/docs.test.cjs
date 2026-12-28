const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync, readdirSync } = require('node:fs')
const { dirname, join, resolve } = require('node:path')

const root = join(__dirname, '..')
const read = path => readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n')
const readme = read('README.md')

test('the agent prompt appears before the screenshot and matches the copyable text', () => {
  assert.equal(readme.match(/^## (.*)$/m)?.[1], 'Give this to your agent')
  const prompt = read('docs/agent-prompt.txt').trim()
  assert.ok(readme.includes(prompt))
  assert.ok(readme.indexOf(prompt) < readme.indexOf('assets/summit.png'))
  assert.equal(read('site/index.html').split('{{PROMPT}}').length, 2)
})

test('local documentation links and installation sections resolve', () => {
  for (const folder of ['', 'docs', 'docs/releases', '.github']) {
    for (const name of readdirSync(join(root, folder)).filter(file => file.endsWith('.md'))) {
      const path = join(folder, name)
      for (const [, link] of read(path).matchAll(/\]\(([^)]+)\)/g)) {
        if (link.startsWith('https://')) continue
        const [target, anchor] = link.split('#')
        const file = target ? join(dirname(path), target) : path
        assert.ok(existsSync(resolve(root, file)), path + ' points to missing file ' + link)
        if (anchor) {
          const headings = [...read(file).matchAll(/^#+ (.+)$/gm)]
            .map(([, text]) => text.toLowerCase().replaceAll(' ', '-'))
          assert.ok(headings.includes(anchor), path + ' points to missing heading ' + link)
        }
      }
    }
  }
})

test('the public page, README and release workflow use the same package names', () => {
  const channels = [readme, read('site/index.html'), read('.github/workflows/build.yml')]
  for (const name of ['Summit-Windows-x64.zip', 'Summit-macOS-universal.zip',
    'Summit-Omarchy-x86_64.tar.gz', 'Summit-Linux-x86_64.tar.gz']) {
    for (const text of channels) assert.ok(text.includes(name))
  }
  assert.ok(existsSync(join(root, 'docs/releases/v' + read('VERSION').trim() + '.md')))
})
