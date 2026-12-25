import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (relative) => JSON.parse(readFileSync(path.join(root, relative), 'utf8'))
const packageJson = readJson('package.json')

test('manifest declares the bundle, client entry, locales, and icon that exist on disk', () => {
  assert.equal(packageJson.name, 'jaduew-dsh-prompt-enhance')
  assert.equal(packageJson.version, '1.2.0')
  assert.equal(packageJson.private, undefined)
  assert.equal(packageJson.repository.url, 'git+https://github.com/JadueW/dsh-prompt-enhance.git')
  assert.equal(packageJson.homepage, 'https://github.com/JadueW/dsh-prompt-enhance#readme')
  assert.equal(packageJson.engines.dsh, '^0.3.0-rc.4 || ^0.4.0-alpha.1')
  assert.equal(packageJson.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(packageJson.dsh.client.platform, 'web')
  assert.equal(packageJson.dsh.client.immediately, true)
  assert.ok(packageJson.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation'))
  for (const key of ['.', './client', './icon', './package.json']) {
    assert.equal(typeof packageJson.exports[key], 'string', `exports ${key}`)
    assert.ok(existsSync(path.join(root, packageJson.exports[key])), key)
  }
  assert.equal(packageJson.exports['./locale/*.json'], './locale/*.json')
  for (const locale of ['zh', 'en']) assert.ok(existsSync(path.join(root, `locale/${locale}.json`)))
  for (const file of ['index.js', 'prompt.js', 'client.js', 'cordis.patch.yml', 'screenshots.json', 'icon.svg', 'LICENSE', 'README.md', 'README.en.md']) {
    assert.ok(packageJson.files.includes(file), `files should include ${file}`)
    assert.ok(existsSync(path.join(root, file)), `${file} must exist`)
  }
  assert.ok(packageJson.files.includes('assets'))
  assert.ok(existsSync(path.join(root, 'assets')))
})

test('both display locales are valid, descriptive, and point to an existing single-image detail document', () => {
  for (const locale of ['zh', 'en']) {
    const data = readJson(`locale/${locale}.json`)
    assert.ok(data.meta.title.trim().length > 0)
    assert.ok(data.meta.description.trim().length > 80, `${locale} description should explain usage and limits`)
    assert.ok(data.meta.detail.endsWith('.md'))
    const detail = path.join(root, data.meta.detail)
    assert.ok(existsSync(detail), `${data.meta.detail} must exist`)
    const lines = readFileSync(detail, 'utf8').trim().split(/\r?\n/)
    assert.equal(lines.length, 1, 'the detail document is exactly one image line')
    const imageLink = /^!\[[^\]]+\]\(([^)]+)\)$/.exec(lines[0])
    assert.ok(imageLink, 'valid Markdown image line')
    const image = path.join(path.dirname(detail), imageLink[1])
    assert.equal(path.dirname(image), path.join(root, 'docs'))
    assert.ok(existsSync(image), 'detail image must exist')
    assert.ok(statSync(image).size <= 5 * 1024 * 1024)
  }
  assert.match(readJson('locale/zh.json').meta.title, /提示词/)
  assert.match(readJson('locale/en.json').meta.title, /Prompt/)
})

test('the icon and feature preview are self-contained SVG artwork within size limits', () => {
  const icon = readFileSync(path.join(root, 'icon.svg'), 'utf8')
  assert.match(icon, /<svg[^>]*width="36"[^>]*height="36"[^>]*viewBox="0 0 36 36"/)
  assert.ok(statSync(path.join(root, 'icon.svg')).size <= 256 * 1024)
  const preview = readFileSync(path.join(root, 'docs/preview.svg'), 'utf8')
  assert.match(preview, /<svg[^>]*width="640"[^>]*height="300"[^>]*viewBox="0 0 640 300"/)
  assert.ok(statSync(path.join(root, 'docs/preview.svg')).size <= 1024 * 1024)
  for (const svg of [icon, preview]) {
    assert.equal(/<script\b|<foreignObject\b|<style\b|<text\b|<image\b|\son\w+=/.test(svg), false)
  }
})

test('storefront screenshots and the raster listing icon are present and safe to publish', () => {
  const screenshots = readJson('screenshots.json')
  assert.ok(Array.isArray(screenshots))
  assert.ok(screenshots.length >= 1 && screenshots.length <= 8)
  for (const relative of screenshots) {
    assert.equal(typeof relative, 'string')
    assert.equal(path.isAbsolute(relative), false)
    assert.equal(relative.includes('..'), false)
    assert.match(relative, /^assets\/screenshots\/[a-z0-9-]+\.webp$/)
    const file = path.join(root, relative)
    assert.ok(existsSync(file), `${relative} must exist`)
    const size = statSync(file).size
    assert.ok(size > 1000 && size <= 2 * 1024 * 1024, `${relative} size must be bounded`)
  }
  const icon = readFileSync(path.join(root, 'assets/icon-180.png'))
  assert.deepEqual([...icon.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  assert.equal(icon.readUInt32BE(16), 180)
  assert.equal(icon.readUInt32BE(20), 180)
  assert.ok(icon.length > 1000 && icon.length <= 512 * 1024)
})
