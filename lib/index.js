'use strict'

const path = require('node:path')

const DEFAULT_CSS = `/* Antora Output Blocks Extension stylesheet */
.doc .output,
.doc .output-block {
  position: relative;
}

.doc .listingblock.output > .content > pre,
.doc .literalblock.output > .content > pre,
.doc .output-block > pre,
.doc .output-block .content > pre {
  background: seashell !important;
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

function computeRelativeAssetHref (pageOutPath, assetOutPath) {
  const pageDir = path.posix.dirname(pageOutPath)
  const rel = path.posix.relative(pageDir, assetOutPath)
  return rel || path.posix.basename(assetOutPath)
}

module.exports.register = function ({ config = {} } = {}) {
  const role = config.role ?? 'output'
  const label = config.label === false ? null : (config.label ?? 'output')
  const injectCss = config.inject_css ?? config.injectCss ?? true
  const cssPath = config.css_path ?? config.cssPath ?? '_/css/output-block.css'
  const normalizedOutPath = String(cssPath).replace(/^\/+/, '')

  const logger = typeof this.getLogger === 'function'
    ? this.getLogger('antora-output-blocks-extension')
    : console

  this.on('playbookBuilt', ({ playbook }) => {
    const targetPlaybook = playbook || {}
    targetPlaybook.asciidoc = targetPlaybook.asciidoc || {}
    targetPlaybook.asciidoc.extensions = targetPlaybook.asciidoc.extensions || []
    targetPlaybook.asciidoc.attributes = targetPlaybook.asciidoc.attributes || {}

    const ascExtPath = path.resolve(__dirname, 'asciidoctor-extension.js')
    if (!targetPlaybook.asciidoc.extensions.includes(ascExtPath)) {
      targetPlaybook.asciidoc.extensions.push(ascExtPath)
    }

    targetPlaybook.asciidoc.attributes['output-blocks-role'] = String(role)
    targetPlaybook.asciidoc.attributes['output-blocks-label'] = label ? String(label) : 'false'

    if (typeof logger.debug === 'function') {
      logger.debug(`Registered output block processor for role "${role}"`)
    }
  })

  if (injectCss) {
    this.on('contentAggregated', ({ contentCatalog }) => {
      if (!contentCatalog || typeof contentCatalog.addFile !== 'function') return
      const target = resolveTargetComponentVersion(contentCatalog)
      if (!target) return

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

this.on('beforePublish', ({ siteCatalog }) => {
      if (!siteCatalog || typeof siteCatalog.getFiles !== 'function') return

      let cssAdded = false
      if (typeof siteCatalog.addFile === 'function') {
        const existing = siteCatalog.getFiles().find((f) => f.out && f.out.path === normalizedOutPath)
        if (!existing) {
          siteCatalog.addFile({
            contents: Buffer.from(DEFAULT_CSS, 'utf8'),
            out: { path: normalizedOutPath },
          })
          cssAdded = true
        }
      }

      let updatedHtmlCount = 0
      for (const file of siteCatalog.getFiles()) {
        if (!file.out || !file.out.path || !file.out.path.endsWith('.html') || !file.contents) continue
        const html = file.contents.toString('utf8')
        if (!html.includes('</head>') || html.includes(normalizedOutPath)) continue
        const href = computeRelativeAssetHref(file.out.path, normalizedOutPath)
        const linkTag = `<link rel="stylesheet" href="${href}">\n`
        file.contents = Buffer.from(html.replace('</head>', `${linkTag}</head>`), 'utf8')
        updatedHtmlCount += 1

        if (file.out.path.endsWith('index.html')) {
          logger.info(`Injected ${href} into ${file.out.path}`)
        }
      }

      logger.info(`beforePublish finished: cssAdded=${cssAdded}, updatedHtmlCount=${updatedHtmlCount}, normalizedOutPath=${normalizedOutPath}`)
    })
  }
}