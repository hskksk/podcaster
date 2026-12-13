import Markdoc from '@markdoc/markdoc'
import type { Config, Node, Schema, ValidationError } from '@markdoc/markdoc/dist/src/types.js'
import { firstContentFence, resolveBlockSource } from './blockSource'

import { parseVisualSpec } from '../section-visual/parse-visual'

import { declarativeTag } from './declarativeTag'
import { readProcessTag } from '../process/authoring'
import { parseGraphicsSpec } from '../graphics/schema'

import { parseModelSpec } from '../model/schema'

const { Tag } = Markdoc

export const callout: Schema = {
  render: 'Callout',
  attributes: {
    type: {
      type: String,
      default: 'note',
      matches: ['note', 'tip', 'warning', 'error'],
    },
  },
}

export const tabs: Schema = {
  render: 'Tabs',
}

export const tab: Schema = {
  render: 'Tab',
  attributes: {
    label: { type: String, required: true },
  },
}

export const details: Schema = {
  render: 'Details',
  attributes: {
    summary: { type: String },
    open: { type: Boolean, default: false },
  },
}

export const badge: Schema = {
  render: 'Badge',
  attributes: {
    type: {
      type: String,
      default: 'default',
      matches: ['default', 'info', 'success', 'warning', 'danger'],
    },
  },
}

export const kbd: Schema = {
  render: 'Kbd',
}

export const math: Schema = {
  render: 'Math',
  attributes: {
    display: { type: Boolean, default: true },
  },
}

export const diagram: Schema = {
  render: 'Diagram',
  attributes: {
    type: { type: String, default: 'mermaid', matches: ['mermaid', 'd2'] },
    source: { type: String },
  },
  transform(node: Node, config: Config) {
    const attributes = node.transformAttributes(config)
    const fence = firstContentFence(node)
    const lang = typeof fence?.attributes.language === 'string' ? fence.attributes.language : undefined
    const explicit = node.attributes.type
    const type = explicit === 'd2' || explicit === 'mermaid'
      ? explicit
      : lang?.toLowerCase() === 'd2'
        ? 'd2'
        : 'mermaid'

    const source = resolveBlockSource(node)
    const next: Record<string, unknown> = { ...attributes, type }
    if (source) next.source = source
    else delete next.source
    return new Tag('Diagram', next, [])
  },
}

function jsonBlockTag(name: 'Chart' | 'Graph'): Schema {
  return {
    render: name,
    attributes: {
      engine: { type: String, required: true },
      source: { type: String },
      height: { type: String },
    },
    transform(node: Node, config: Config) {
      const attributes = node.transformAttributes(config)
      const source = resolveBlockSource(node)
      const next: Record<string, unknown> = { ...attributes }
      if (source) next.source = source
      else delete next.source
      return new Tag(name, next, [])
    },
  }
}

export const chart: Schema = {
  ...jsonBlockTag('Chart'),
  attributes: {
    engine: { type: String, required: true, matches: ['echarts', 'vega-lite'] },
    source: { type: String },
    height: { type: String },
  },
}

export const graph: Schema = {
  ...jsonBlockTag('Graph'),
  attributes: {
    engine: { type: String, required: true, matches: ['cytoscape'] },
    source: { type: String },
    height: { type: String },
  },
}

function readVisualSource(node: Node): string | undefined {
  const fence = firstContentFence(node)
  const language = typeof fence?.attributes.language === 'string' ? fence.attributes.language.toLowerCase() : undefined
  return node.children.length === 1 && language === 'json' ? fence?.attributes.content : undefined
}

export const visual: Schema = {
  render: 'Visual',
  attributes: {
    engine: { type: String, required: true },
    version: { type: String, required: true },
    alt: { type: String, required: true },
  },
  transform(node: Node, config: Config) {
    const attributes = node.transformAttributes(config)
    const result = parseVisualSpec(attributes.engine, attributes.version, attributes.alt, readVisualSource(node))
    return new Tag('Visual', result.ok
      ? { visual: result.spec }
      : { alt: typeof attributes.alt === 'string' ? attributes.alt.slice(0, 240) : 'Diagram unavailable' }, [])
  },
  validate(node: Node, config: Config) {
    const attributes = node.transformAttributes(config)
    const result = parseVisualSpec(attributes.engine, attributes.version, attributes.alt, readVisualSource(node))
    if (result.ok) return []
    return result.issues.map((issue): ValidationError => ({
      id: `visual-${issue.code}`,
      level: 'error',
      message: `${issue.path}: ${issue.message}`,
    }))
  },
}

export const graphics = declarativeTag('Graphics', parseGraphicsSpec)

export const model = declarativeTag('Model', parseModelSpec)

export const process: Schema = {
  render: 'Process',
  attributes: {
    version: { type: String, required: true },
    alt: { type: String, required: true },
  },
  transform(node, config) {
    const { alt, result } = readProcessTag(node, config)
    return new Tag('Process', result.ok ? { alt, spec: result.spec } : { alt }, [])
  },
  validate(node, config) {
    const { result } = readProcessTag(node, config)
    return (result.ok ? result.warnings : result.issues).map(issue => ({
      id: `process-${issue.code}`,
      level: issue.severity,
      message: `${issue.path}: ${issue.message}`,
    }))
  },
}

export const builtinTags: Record<string, Schema> = {
  process,
  callout,
  tabs,
  tab,
  details,
  badge,
  kbd,
  math,
  diagram,
  chart,
  graph,
  visual,
  graphics,
  model,
}
