
'use strict'

const DEFAULT_CSS = `/* Antora Output Blocks Extension stylesheet */
.doc .output,
.doc .output-block {
  position: relative;
}

.doc .output.listingblock > .content > pre,
.doc .output.literalblock > .content > pre,
.doc .output-block > pre,
.doc .output-block .content > pre {
  background: seashell;
  box-shadow: inset 0 0 1.75px #e1e1e1;
  display: block;
  overflow-x: auto;
  padding: 0.875em;
  font-family: monospace;
}

.doc [data-output-label]::after {
  content: attr(data-output-label);
  position: absolute;
  top: 0.25rem;
  right: 0.5rem;
  font-size: 0.75rem;
  font-family: monospace;
  opacity: 0;
  transition: opacity 0.15s ease;
  pointer-events: none;
}

.doc [data-output-label]:hover::after {
  opacity: 0.7;
}
`

function hasOutputRole (block, role) {
  if (!block || !role) return false
  const styles = typeof block.getStyle === 'function' ? [block.getStyle()].filter(Boolean) : []
  const roles = typeof block.getRoles === 'function' ? block.getRoles() || [] : []
  return styles.includes(role) || roles.includes(role)
}

function createOutputBlocksAsciidoctorExtension ({ role, label }) {
  return function (registry) {
    registry.treeProcessor(function () {
      const self = this
      self.process(function (doc) {
        const walk = (blocks) => {
          if (!Array.isArray(blocks)) return
          for (const block of blocks) {
            if (typeof block.getBlocks === 'function') {
              walk(block.getBlocks())
            }
            if (hasOutputRole(block, role)) {
              if (typeof block.addRole === 'function') {
                block.addRole(role)
              }
              if (label && typeof block.setAttribute === 'function') {
                block.setAttribute('output-label', String(label))
              }
            }
          }
        }
        walk(doc.getBlocks())
        return doc
      })
    })
  }
}

function resolveTargetComponentVersion (contentCatalog) {
  if (!contentCatalog || typeof contentCatalog.getComponents !== 'function') return null
  const components = contentCatalog.getComponents()
  if (!Array.isArray(components) || components.length === 0) return null
  for (const comp of components) {
    if (Array.isArray(comp.versions) && comp.versions.length > 0) {
      return {
        component: comp.name,
        version: comp.versions[0].version,
      }
    }
  }
  return null
}

module.exports.register = function ({ config = {} } = {}) {
  const role = config.role ?? 'output'
  const label = config.label === false ? null : (config.label ?? 'output')
  const injectCss = config.inject_css ?? config.injectCss ?? true
  const cssPath = config.css_path ?? config.cssPath ?? '_/css/output-block.css'

  const logger = typeof this.getLogger === 'function'
    ? this.getLogger('antora-output-blocks-extension')
    : console

  this.on('playbookBuilt', ({ playbook }) => {
    const targetPlaybook = playbook || {}
    targetPlaybook.asciidoc = targetPlaybook.asciidoc || {}
    targetPlaybook.asciidoc.extensions = targetPlaybook.asciidoc.extensions || []
    targetPlaybook.asciidoc.extensions.push(createOutputBlocksAsciidoctorExtension({ role, label }))
    if (typeof logger.debug === 'function') {
      logger.debug(`Registered output block processor for role "${role}"`)
    }
  })

  if (injectCss) {
    this.on('contentAggregated', ({ contentCatalog }) => {
      if (!contentCatalog || typeof contentCatalog.addFile !== 'function') return
      const target = resolveTargetComponentVersion(contentCatalog)
      if (!target) return

      const normalizedOutPath = String(cssPath).replace(/^\/+/, '')
      const relativeSrcPath = normalizedOutPath.replace(/^_\/?/, '')

      contentCatalog.addFile({
        contents: Buffer.from(DEFAULT_CSS, 'utf8'),
        src: {
          component: target.component,
          version: target.version,
          module: 'ROOT',
          family: 'asset',
          relative: relativeSrcPath,
        },
        out: { path: normalizedOutPath },
      })
    })
  }
}