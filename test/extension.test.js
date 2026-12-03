'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const asciidoctor = require('@asciidoctor/core')()
const ext = require('../lib/index.js')

function createContext () {
  const emitter = new EventEmitter()
  emitter.getLogger = () => ({ debug () {}, info () {}, warn () {}, error () {} })
  return emitter
}

function createRegistryFromPlaybook (playbook) {
  const registry = asciidoctor.Extensions.create()
  for (const extEntry of playbook.asciidoc.extensions || []) {
    const mod = typeof extEntry === 'string' ? require(extEntry) : extEntry
    if (typeof mod === 'function') {
      mod(registry)
    } else if (mod && typeof mod.register === 'function') {
      mod.register(registry)
    }
  }
  return registry
}

test('supports [output] over literal blocks (....) without role=output', () => {
  const ctx = createContext()
  ext.register.call(ctx, { config: { role: 'output', label: 'output' } })

  const playbook = { asciidoc: {} }
  ctx.emit('playbookBuilt', { playbook })

  const registry = createRegistryFromPlaybook(playbook)

  const adoc = [
    '[output]',
    '....',
    '+--------+----------+',
    '| number | name     |',
    '+--------+----------+',
    '| 6      | Saturday |',
    '+--------+----------+',
    '....',
  ].join('\n')

  const html = asciidoctor.convert(adoc, {
    extension_registry: registry,
    attributes: playbook.asciidoc.attributes,
  })
  assert.match(html, /class="literalblock output"/)
  assert.match(html, /data-output-label="output"/)
})

test('supports [output] over listing blocks (----) without role=output', () => {
  const ctx = createContext()
  ext.register.call(ctx, { config: { role: 'output', label: 'output' } })

  const playbook = { asciidoc: {} }
  ctx.emit('playbookBuilt', { playbook })

  const registry = createRegistryFromPlaybook(playbook)

  const adoc = [
    '[output]',
    '----',
    'First batch: 500000 rows',
    'Read: 6001215 rows',
    '----',
  ].join('\n')

  const html = asciidoctor.convert(adoc, {
    extension_registry: registry,
    attributes: playbook.asciidoc.attributes,
  })
  assert.match(html, /class="listingblock output"/)
  assert.match(html, /data-output-label="output"/)
})

test('omits label attribute when label is set to false', () => {
  const ctx = createContext()
  ext.register.call(ctx, { config: { role: 'output', label: false } })

  const playbook = { asciidoc: {} }
  ctx.emit('playbookBuilt', { playbook })

  const registry = createRegistryFromPlaybook(playbook)

  const html = asciidoctor.convert('[output]\n----\ntext\n----', {
    extension_registry: registry,
    attributes: playbook.asciidoc.attributes,
  })
  assert.match(html, /class="listingblock output"/)
  assert.doesNotMatch(html, /data-output-label=/)
})

test('converts test/test.adoc with [output] blocks styled and [source] blocks untouched', (t) => {
  const ctx = createContext()
  ext.register.call(ctx, { config: { role: 'output', label: 'output' } })

  const playbook = { asciidoc: {} }
  ctx.emit('playbookBuilt', { playbook })

  const registry = createRegistryFromPlaybook(playbook)

  const adocPath = path.join(__dirname, 'test.adoc')
  const adoc = fs.readFileSync(adocPath, 'utf8')
  const html = asciidoctor.convert(adoc, {
    extension_registry: registry,
    attributes: playbook.asciidoc.attributes,
  })

  t.diagnostic('HTML output for test/test.adoc:\n' + html)

  assert.match(html, /<div class="literalblock output" data-output-label="output">\s*<div class="content">\s*<pre>test<\/pre>/)
  assert.match(html, /<div class="listingblock output" data-output-label="output">\s*<div class="content">\s*<pre>test<\/pre>/)

  const sourceMatches = html.match(/<div class="listingblock">\s*<div class="content">\s*<pre class="highlight"><code>test<\/code><\/pre>/g) || []
  assert.equal(sourceMatches.length, 2)
  assert.doesNotMatch(html, /<div class="listingblock"[^>]*data-output-label=/)
  assert.doesNotMatch(html, /<div class="literalblock"[^>]*data-output-label=/)
})

test('injects stylesheet into contentCatalog on contentAggregated', () => {
  const ctx = createContext()
  ext.register.call(ctx, { config: { inject_css: true, css_path: '_/css/output-block.css' } })

  const addedFiles = []
  const contentCatalog = {
    getComponents: () => [{ name: 'docs', versions: [{ version: '1.0' }] }],
    addFile (file) {
      addedFiles.push(file)
    },
  }

  ctx.emit('contentAggregated', { contentCatalog })
  assert.equal(addedFiles.length, 1)
  assert.equal(addedFiles[0].out.path, '_/css/output-block.css')
  assert.match(addedFiles[0].contents.toString('utf8'), /\.doc \.listingblock\.output/)
})