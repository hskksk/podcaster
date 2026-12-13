import type { ProcessLayout } from './layout'
import type { Edge, Execution, Node } from './types'

const execution: Record<Execution, string> = {
  human: 'Human', system: 'System', ai: 'AI', collaboration: 'Collaborative', unknown: 'Execution unknown',
}
const executionIcon: Record<Execution, string> = {
  human: '♙', system: '⚙', ai: '✦', collaboration: '⊕', unknown: '?',
}

const purpose = { work: '', decision: 'Decision', verification: 'Verification', wait: 'Wait' }
const phase = { start: 'Start event', end: 'End event', intermediate: 'Intermediate event', boundary: 'Boundary event' }
const trigger = { none: '', message: 'Message', timer: 'Timer', error: 'Error', signal: 'Signal', unknown: 'Trigger unknown' }
const eventGlyph = { none: '', message: '✉', timer: '◷', error: '!', signal: '△', unknown: '?' }
const gateway = { xor: 'XOR gateway', and: 'AND gateway', or: 'OR gateway', event: 'Event gateway', unknown: 'Unknown gateway' }
const gatewayGlyph = { xor: '×', and: '+', or: '○', event: '◇', unknown: '?' }

export function describeProcessNode(node: Node) {
  switch (node.kind) {
    case 'task':
      return { kind: 'Task', detail: [execution[node.execution], purpose[node.purpose]].filter(Boolean).join(' · '), glyph: '' }
    case 'subprocess':
      return { kind: 'Subprocess', detail: execution[node.execution], glyph: '' }
    case 'event':
      return {
        kind: phase[node.phase],
        detail: trigger[node.trigger],
        glyph: eventGlyph[node.trigger],
      }
    case 'gateway':
      return {
        kind: gateway[node.gateway],
        detail: node.direction === 'split' ? 'Split' : 'Join',
        glyph: gatewayGlyph[node.gateway],
      }
    case 'unknown':
      return { kind: 'Unknown', detail: '', glyph: '' }
  }
}

export function describeProcessEdge(edge: Edge, exception: boolean) {
  if (edge.kind === 'message') return 'Message flow'
  if (exception) return 'Exception flow'
  return 'Sequence flow'
}

export function processNodeSubtitle(node: Node) {
  const { kind, detail } = describeProcessNode(node)
  if (node.kind === 'task' || node.kind === 'subprocess') {
    const executionLabel = node.execution === 'unknown' ? 'Unknown execution' : execution[node.execution]
    return [`${executionIcon[node.execution]} ${executionLabel}`, node.kind === 'task' ? purpose[node.purpose] : ''].filter(Boolean)
  }
  return [kind, detail].filter(Boolean)
}

export function processNodeShape(shape: ProcessLayout['shapes'][number]) {
  const { x, y, width, height } = shape.bounds
  const cx = x + width / 2
  const cy = y + height / 2
  switch (shape.token) {
    case 'circle':
      return { kind: 'circle' as const, cx, cy, r: Math.min(width, height) / 2 }
    case 'diamond':
      return { kind: 'polygon' as const, points: `${cx},${y} ${x + width},${cy} ${cx},${y + height} ${x},${cy}` }
    default:
      return { kind: 'rect' as const, x, y, width, height, rx: 9 }
  }
}

export function processRoutePath(points: ProcessLayout['routes'][number]['points']) {
  return points.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' ')
}
