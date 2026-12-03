'use strict'

const ROLE_ATTR = 'output-blocks-role'
const LABEL_ATTR = 'output-blocks-label'

function escapeRegExp (str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function escapeHtmlAttr (str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function isOutputBlock (block, role) {
  if (!block || !role) return false
  const style = typeof block.getStyle === 'function' ? block.getStyle() : null
  const roles = typeof block.getRoles === 'function' ? block.getRoles() || [] : []
  return style === role || roles.includes(role)
}

module.exports.register = function (registry) {
  registry.treeProcessor(function () {
    const self = this
    self.process(function (doc) {
      const role = doc.getAttribute(ROLE_ATTR) || 'output'
      const walk = (blocks) => {
        if (!Array.isArray(blocks)) return
        for (const block of blocks) {
          if (typeof block.getBlocks === 'function') {
            walk(block.getBlocks())
          }
          if (isOutputBlock(block, role) && typeof block.addRole === 'function') {
            block.addRole(role)
          }
        }
      }
      walk(doc.getBlocks())
      return doc
    })
  })

  registry.postprocessor(function () {
    const self = this
    self.process(function (doc, output) {
      if (typeof output !== 'string') return output
      const role = doc.getAttribute(ROLE_ATTR) || 'output'
      const labelAttr = doc.getAttribute(LABEL_ATTR)
      const label = labelAttr === '' || labelAttr === 'false' ? null : (labelAttr || 'output')

      if (!label || !output.includes(role)) return output

      const escapedRole = escapeRegExp(role)
      const escapedLabel = escapeHtmlAttr(label)
      const classAttrRe = new RegExp(`(<[^>]*\\bclass="[^"]*\\b${escapedRole}\\b[^"]*"[^>]*)(>)`, 'g')

      return output.replace(classAttrRe, (_, openTag, closeBracket) => {
        if (/data-output-label=/.test(openTag)) {
          return `${openTag}${closeBracket}`
        }
        return `${openTag} data-output-label="${escapedLabel}"${closeBracket}`
      })
    })
  })
}
