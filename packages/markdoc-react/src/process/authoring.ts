import type { Config, Node } from '@markdoc/markdoc/dist/src/types.js'
import { firstContentFence } from '../config/blockSource'
import { getAvailableProcessViews } from './projection'
import type { ProcessDocumentV1, ProcessIssue, ProcessResult } from './types'
import { parseProcessDocument } from './validate'

export function readProcessTag(node: Node, config: Config): {
  alt: string
  version: unknown
  result: ProcessResult<ProcessDocumentV1>
} {
  const attributes = node.transformAttributes(config)
  const alt = typeof attributes.alt === 'string' && attributes.alt.trim()
    ? attributes.alt.slice(0, 240)
    : 'Business process'
  const fence = firstContentFence(node)
  const source = node.children.length === 1 && fence?.attributes.language === 'json' ? fence.attributes.content : undefined
  const parsed = parseProcessDocument(attributes.version, attributes.alt, source)
  const unknownAttributes: ProcessIssue[] = Object.keys(node.attributes)
    .filter(key => key !== 'version' && key !== 'alt')
    .map(key => ({ path: key, code: 'schema', message: 'Unknown tag attribute', severity: 'error' }))
  let result = parsed
  if (unknownAttributes.length) {
    result = { ok: false, issues: [...unknownAttributes, ...(parsed.ok ? [] : parsed.issues)] }
  } else if (parsed.ok && parsed.spec.view) {
    const view = parsed.spec.view
    const availableViews = getAvailableProcessViews(parsed.spec)
    const requested = new Set([view.initial, ...(view.enabled ?? [])])
    const warnings: ProcessIssue[] = [...requested].filter(id => !availableViews.includes(id))
      .map(id => ({ path: 'view', code: 'unavailable-view', message: `View "${id}" is unavailable`, severity: 'warning' }))
    result = { ...parsed, warnings: [...parsed.warnings, ...warnings] }
  }
  return { alt, version: attributes.version, result }
}
