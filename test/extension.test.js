'use strict'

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

test('registers asciidoctor extension and converts output blocks with Asciidoctor', () => {
  const ctx = createContext()
  ext.register.call(ctx, { config: { role: 'output', label: 'output' } })

  const playbook = { asciidoc: {} }
  ctx.emit('playbookBuilt', { playbook })
  assert.equal(playbook.asciidoc.extensions.length, 1)

  const registry = asciidoctor.Extensions.create()
  playbook.asciidoc.extensions[0](registry)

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

  const html = asciidoctor.convert(adoc, { extension_registry: registry })
assert.match(html, /class="literalblock output"/)
  assert.match(html, /data-output-label="output"/)
  assert.match(html, /\|\s*6\s*\|\s*Saturday\s*\|/)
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
  assert.match(addedFiles[0].contents.toString('utf8'), /\.doc \.output/)
})
