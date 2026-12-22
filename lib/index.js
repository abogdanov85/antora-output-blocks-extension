'use strict'

const path = require('node:path')

const DEFAULT_BACKGROUND_COLOR = 'seashell'

const OUTPUT_COPY_SCRIPT = `<script data-output-block-copy>
(function () {
  if (window.__outputBlockCopyBound) return;
  window.__outputBlockCopyBound = true;

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      return document.execCommand('copy');
    } catch (e) {
      return false;
    } finally {
      document.body.removeChild(ta);
    }
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function extractBlockText(pre) {
    var clone = pre.cloneNode(true);
    clone.querySelectorAll('.source-toolbox').forEach(function (el) {
      el.remove();
    });
    var text = clone.textContent || '';
    return text.replace(/\\r\\n/g, '\\n');
  }

  document.addEventListener('click', function (event) {
    var btn = event.target && event.target.closest ? event.target.closest('.copy-button') : null;
    if (!btn) return;

    var block = btn.closest('.listingblock, .literalblock, .output-block');
    if (!block) return;

    var pre = block.querySelector('pre');
    if (!pre) return;

    event.preventDefault();
    event.stopPropagation();

    var text = extractBlockText(pre);

    copyText(text).then(function (ok) {
      if (!ok) return;
      var toast = btn.querySelector('.copy-toast');
      if (toast) {
        toast.textContent = 'Copied';
        setTimeout(function () {
          toast.textContent = '';
        }, 1200);
      }
    }).catch(function () {
      // ignore clipboard errors in restricted contexts
    });
  }, true);
})();
</script>`

function sanitizeCssColor (value, fallback = DEFAULT_BACKGROUND_COLOR) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed) return fallback
  if (
    /^#[0-9a-fA-F]{3,8}$/.test(trimmed) ||
    /^(rgb|rgba|hsl|hsla)\([0-9a-zA-Z%,.\s/+-]+\)$/.test(trimmed) ||
    /^var\(--[a-zA-Z0-9_-]+(?:\s*,\s*[^;{}()]+)?\)$/.test(trimmed) ||
    /^[a-zA-Z]{2,32}$/.test(trimmed)
  ) {
    return trimmed
  }
  return fallback
}

function sanitizeCssClassName (value, fallback = 'output') {
  if (typeof value !== 'string') return fallback
  const cleaned = value.trim().replace(/[^a-zA-Z0-9_-]/g, '')
  return cleaned || fallback
}

function escapeRegExp (value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildBlockSelectors (role) {
  const safeRole = sanitizeCssClassName(role, 'output')
  const roles = Array.from(new Set(['output', safeRole]))
  const selectors = []

  for (const r of roles) {
    selectors.push(`.doc .listingblock.${r}`, `.doc .literalblock.${r}`, `.doc .${r}-block`)
  }
  selectors.push('.doc .output-block')

  return Array.from(new Set(selectors))
}

function buildCss (backgroundColor, role = 'output') {
  const bg = sanitizeCssColor(backgroundColor, DEFAULT_BACKGROUND_COLOR)
  const blockSelectors = buildBlockSelectors(role)

  const contentSelectors = blockSelectors.map((s) => `${s} > .content`).join(',\n')
  const preSelectors = blockSelectors
    .flatMap((s) => [`${s} > pre`, `${s} > .content > pre`])
    .join(',\n')
  const codeSelectors = blockSelectors
    .flatMap((s) => [`${s} > pre > code`, `${s} > .content > pre > code`])
    .join(',\n')
  const toolboxSelectors = blockSelectors.map((s) => `${s} .source-toolbox`).join(',\n')
  const toolboxHoverSelectors = blockSelectors
    .flatMap((s) => [`${s}:hover .source-toolbox`, `${s} .source-toolbox:focus-within`])
    .join(',\n')
  const toolboxChildrenSelectors = blockSelectors.map((s) => `${s} .source-toolbox *`).join(',\n')

  return `/* Antora Output Blocks Extension stylesheet */
${contentSelectors} {
  position: relative;
}

${preSelectors} {
  background: ${bg} !important;
  background-color: ${bg} !important;
}

${codeSelectors} {
  background: transparent !important;
  font-family: inherit;
  font-size: inherit;
  line-height: inherit;
}

${toolboxSelectors} {
  z-index: 2;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.15s ease, visibility 0.15s ease;
}

${toolboxHoverSelectors} {
  opacity: 1 !important;
  visibility: visible !important;
}

${toolboxChildrenSelectors} {
  visibility: visible;
}

.doc .source-toolbox--no-label {
  border-left: 0;
}

.doc .source-toolbox--no-label .source-lang,
.doc .source-toolbox .source-lang:empty {
  display: none;
}

.doc .source-toolbox--no-label .source-lang,
.doc .source-toolbox .source-lang:empty {
  border: none !important;
  padding: 0 !important;
  margin: 0 !important;
}

.doc .source-toolbox--no-label .source-lang::before,
.doc .source-toolbox--no-label .source-lang::after,
.doc .source-toolbox .source-lang:empty::before,
.doc .source-toolbox .source-lang:empty::after,
.doc .source-toolbox--no-label .copy-button::before,
.doc .source-toolbox--no-label .copy-button::after {
  content: none !important;
  border: none !important;
  background: none !important;
}
`
}

function escapeHtml (value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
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

function computeRelativeAssetHref (pageOutPath, assetOutPath) {
  const pageDir = path.posix.dirname(pageOutPath)
  const rel = path.posix.relative(pageDir, assetOutPath)
  return rel || path.posix.basename(assetOutPath)
}

function buildSourceToolboxHtml (outPath, labelText) {
  const iconHref = `${computeRelativeAssetHref(outPath, '_/img/octicons-16.svg')}#view-clippy`
  const hasLabel = Boolean(labelText && String(labelText).trim())
  const toolboxClass = hasLabel ? 'source-toolbox' : 'source-toolbox source-toolbox--no-label'
  const langSpan = hasLabel
    ? `<span class="source-lang">${escapeHtml(labelText)}</span>`
    : ''

  return [
    `<div class="${toolboxClass}">`,
    langSpan,
    '<button class="copy-button" title="Copy to clipboard">',
    `<img class="copy-icon" src="${iconHref}" alt="Copy icon">`,
    '<span class="copy-toast"></span>',
    '</button>',
    '</div>',
  ].join('')
}

function injectOutputCopyToolboxes (html, outPath, role = 'output', defaultLabel = '') {
  const safeRole = sanitizeCssClassName(role, 'output')
  const rolePattern = Array.from(new Set(['output', safeRole]))
    .map(escapeRegExp)
    .join('|')

  const blockRegex = new RegExp(
    `<div class="(listingblock|literalblock) (?:${rolePattern})\\b([^>]*)>([\\s\\S]*?)<div class="content">([\\s\\S]*?)<\\/div>(\\s*)<\\/div>`,
    'g',
  )

  return html.replace(blockRegex, (fullMatch, blockType, attrs, beforeContent, innerContent, trailingWs) => {
    if (innerContent.includes('class="source-toolbox"')) return fullMatch

    const labelMatch = attrs.match(/data-output-label="([^"]*)"/)
    const labelText = labelMatch ? labelMatch[1] : defaultLabel
    const toolbox = buildSourceToolboxHtml(outPath, labelText)

    return `<div class="${blockType} ${safeRole}${attrs}">${beforeContent}<div class="content">${innerContent}${toolbox}</div>${trailingWs}</div>`
  })
}

module.exports.register = function (context, extraConfig) {
  const emitter = (context && typeof context.on === 'function')
    ? context
    : this

  if (!emitter || typeof emitter.on !== 'function') {
    throw new Error('antora-output-blocks-extension: EventEmitter is not available in register()')
  }

  const rawConfig =
    (extraConfig && typeof extraConfig === 'object' && extraConfig.config && typeof extraConfig.config === 'object')
      ? extraConfig.config
      : (context && typeof context === 'object' && context.config && typeof context.config === 'object')
        ? context.config
        : (extraConfig && typeof extraConfig === 'object' && !extraConfig.playbook)
          ? extraConfig
          : {}

  const logger = typeof emitter.getLogger === 'function'
    ? emitter.getLogger('antora-output-blocks-extension')
    : console

  const role = sanitizeCssClassName(rawConfig.role ?? 'output', 'output')
  const label = rawConfig.label === false ? null : (rawConfig.label ?? 'output')
  const backgroundColor = sanitizeCssColor(
    rawConfig.background_color ?? rawConfig.backgroundColor ?? rawConfig.background,
    DEFAULT_BACKGROUND_COLOR,
  )
  const injectCss = rawConfig.inject_css ?? rawConfig.injectCss ?? true
  const cssPath = rawConfig.css_path ?? rawConfig.cssPath ?? '_/css/output-block.css'
  const normalizedOutPath = String(cssPath).replace(/^\/+/, '')
  const generatedCss = buildCss(backgroundColor, role)

  emitter.on('playbookBuilt', ({ playbook }) => {
    const targetPlaybook = playbook || (extraConfig && extraConfig.playbook) || (context && context.playbook) || {}
    targetPlaybook.asciidoc = targetPlaybook.asciidoc || {}
    targetPlaybook.asciidoc.extensions = targetPlaybook.asciidoc.extensions || []
    targetPlaybook.asciidoc.attributes = targetPlaybook.asciidoc.attributes || {}

    const ascExtPath = path.resolve(__dirname, 'asciidoctor-extension.js')
    if (!targetPlaybook.asciidoc.extensions.includes(ascExtPath)) {
      targetPlaybook.asciidoc.extensions.push(ascExtPath)
    }

    targetPlaybook.asciidoc.attributes['output-blocks-role'] = String(role)
    targetPlaybook.asciidoc.attributes['output-blocks-label'] = label ? String(label) : 'false'
    targetPlaybook.asciidoc.attributes['output-blocks-background-color'] = backgroundColor

    if (typeof logger.debug === 'function') {
      logger.debug(`Registered output block processor for role "${role}"`)
    }
  })

  if (injectCss) {
    emitter.on('contentAggregated', ({ contentCatalog }) => {
      if (!contentCatalog || typeof contentCatalog.addFile !== 'function') return
      const target = resolveTargetComponentVersion(contentCatalog)
      if (!target) return

      const relativeSrcPath = normalizedOutPath.replace(/^_\/?/, '')

      contentCatalog.addFile({
        contents: Buffer.from(generatedCss, 'utf8'),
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

  emitter.on('beforePublish', ({ contentCatalog, siteCatalog }) => {
    if (!siteCatalog || typeof siteCatalog.getFiles !== 'function') return

    const cssBuffer = Buffer.from(generatedCss, 'utf8')

    if (injectCss) {
      const existing = siteCatalog.getFiles().find((f) => f.out && f.out.path === normalizedOutPath)
      if (existing) {
        existing.contents = cssBuffer
      } else if (typeof siteCatalog.addFile === 'function') {
        siteCatalog.addFile({
          contents: cssBuffer,
          out: { path: normalizedOutPath },
        })
      }
    }

    const pages = contentCatalog && typeof contentCatalog.findBy === 'function'
      ? contentCatalog.findBy({ family: 'page' })
      : []

    for (const page of pages) {
      const outPath = page.out && page.out.path
      if (!outPath || !outPath.endsWith('.html') || !page.contents) continue

      let html = page.contents.toString('utf8')
      let changed = false

      if (injectCss && html.includes('</head>') && !html.includes(normalizedOutPath)) {
        const href = computeRelativeAssetHref(outPath, normalizedOutPath)
        const linkTag = `<link rel="stylesheet" href="${href}">\n`
        html = html.replace('</head>', `${linkTag}</head>`)
        changed = true
      }

      const withToolboxes = injectOutputCopyToolboxes(html, outPath, role, label || '')
      if (withToolboxes !== html) {
        html = withToolboxes
        changed = true
      }

      if (html.includes('</body>') && !html.includes('data-output-block-copy')) {
        html = html.replace('</body>', `${OUTPUT_COPY_SCRIPT}\n</body>`)
        changed = true
      }

      if (changed) {
        page.contents = Buffer.from(html, 'utf8')
      }
    }
  })
}