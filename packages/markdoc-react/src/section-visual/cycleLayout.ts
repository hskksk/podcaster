import { stronglyConnectedComponents } from '../visualization/geometry/graph'
import type { NewVisualSpec } from './parse-v2'

export type CycleSpec = Extract<NewVisualSpec, { type: 'cycle' }>

export type CycleBox = {
  id: string
  label: string
  detail?: string
  lines: string[]
  detailLines: string[]
  x: number
  y: number
  width: number
  height: number
  cx: number
  cy: number
  component: number
  layer: number
}

export type CycleEdgeLayout = {
  from: string
  to: string
  text: string | null
  polarity?: '+' | '-' | 'unknown'
  path: string
  kind: 'forward' | 'back' | 'side' | 'self'
  marker: 'positive' | 'negative' | 'neutral'
  labelX: number
  labelY: number
  labelWidth: number
  labelHeight: number
}

export type CycleLayout = {
  width: number
  height: number
  nodes: CycleBox[]
  edges: CycleEdgeLayout[]
}

type Rect = { x: number; y: number; width: number; height: number }
type Point = { x: number; y: number }

const H_MARGIN = 28
const V_MARGIN = 24
const LAYER_GAP = 88
const COMPONENT_GAP = 30
const CELL_GAP = 26
const LABEL_MAX = 156
const DETAIL_MAX = 172
const LINE_HEIGHT = 16
const DETAIL_LINE_HEIGHT = 14
const LABEL_HEIGHT = 18
const CJK = /[\u1100-\u11ff\u2e80-\u9fff\ua960-\ua97f\uac00-\ud7af\uf900-\ufaff\ufe10-\ufe1f\ufe30-\ufe4f\uff00-\uffef]/

function isWide(char: string): boolean {
  return CJK.test(char)
}

function charWidth(char: string): number {
  return isWide(char) ? 12 : 6.4
}

function measure(text: string): number {
  let width = 0
  for (const char of text) width += charWidth(char)
  return width
}

function splitLong(token: string, maxWidth: number): string[] {
  const parts: string[] = []
  let part = ''
  for (const char of token) {
    if (part && measure(part + char) > maxWidth) {
      parts.push(part)
      part = char
    } else {
      part += char
    }
  }
  if (part) parts.push(part)
  return parts
}

function trimToWidth(text: string, maxWidth: number): string {
  let out = ''
  for (const char of text) {
    if (out.endsWith('…')) break
    if (measure(out + char) > maxWidth) return out + '…'
    out += char
  }
  return out
}

function wrap(text: string, maxWidth: number, maxLines: number): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return ['']
  const tokens: string[] = []
  let buffer = ''
  for (const char of normalized) {
    if (isWide(char) || char === ' ') {
      if (buffer) {
        tokens.push(buffer)
        buffer = ''
      }
      tokens.push(char)
    } else {
      buffer += char
    }
  }
  if (buffer) tokens.push(buffer)

  const lines: string[] = []
  let line = ''
  for (const token of tokens) {
    const pieces = token === ' ' || measure(token) <= maxWidth ? [token] : splitLong(token, maxWidth)
    for (const piece of pieces) {
      if (piece === ' ') {
        if (line && measure(line + ' ') <= maxWidth) line += ' '
        continue
      }
      if (line && measure(line + piece) > maxWidth) {
        lines.push(line)
        line = piece
      } else {
        line += piece
      }
    }
  }
  if (line) lines.push(line)
  if (!lines.length) lines.push('')
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = trimToWidth(kept[maxLines - 1], maxWidth)
  return kept
}

function makeBox(
  node: CycleSpec['nodes'][number],
  component: number,
  layer: number,
): CycleBox {
  const lines = wrap(node.label, LABEL_MAX, 4)
  const detailLines = node.detail ? wrap(node.detail, DETAIL_MAX, 2) : []
  const textWidth = Math.max(
    0,
    ...lines.map(measure),
    ...detailLines.map(measure),
  )
  const width = Math.max(72, Math.ceil(textWidth) + 24)
  const height = lines.length * LINE_HEIGHT + detailLines.length * DETAIL_LINE_HEIGHT + 20 + (detailLines.length ? 4 : 0)
  return {
    id: node.id,
    label: node.label,
    detail: node.detail,
    lines,
    detailLines,
    x: 0,
    y: 0,
    width,
    height,
    cx: 0,
    cy: 0,
    component,
    layer,
  }
}

function componentLevels(
  nodes: CycleSpec['nodes'],
  edges: CycleSpec['edges'],
  groups: string[][],
  componentOf: Map<string, number>,
): { levels: number[]; backEdges: number } {
  const nodeIndex = new Map(nodes.map((node, i) => [node.id, i]))
  const minimum = groups.map((group) => Math.min(...group.map((id) => nodeIndex.get(id) ?? 0)))
  const adjacency = groups.map(() => new Set<number>())
  const indegree = groups.map(() => 0)
  for (const edge of edges) {
    const a = componentOf.get(edge.from)
    const b = componentOf.get(edge.to)
    if (a === undefined || b === undefined || a === b) continue
    if (!adjacency[a].has(b)) {
      adjacency[a].add(b)
      indegree[b] += 1
    }
  }

  const available = groups.map((_, i) => i).filter((i) => indegree[i] === 0)
  const order: number[] = []
  while (available.length) {
    available.sort((a, b) => minimum[a] - minimum[b])
    const current = available.shift()!
    order.push(current)
    const next = [...adjacency[current]].sort((a, b) => minimum[a] - minimum[b])
    for (const target of next) {
      indegree[target] -= 1
      if (indegree[target] === 0) available.push(target)
    }
  }
  const levels = groups.map(() => 0)
  for (const current of order) {
    for (const target of adjacency[current]) {
      levels[target] = Math.max(levels[target], levels[current] + 1)
    }
  }
  const backEdges = edges.filter((edge) => {
    const a = componentOf.get(edge.from)
    const b = componentOf.get(edge.to)
    return a !== undefined && b !== undefined && levels[b] < levels[a]
  }).length
  return { levels, backEdges }
}

function grid(count: number): { columns: number; rows: number } {
  if (count <= 1) return { columns: 1, rows: 1 }
  if (count <= 4) return { columns: 2, rows: Math.ceil(count / 2) }
  if (count <= 9) return { columns: 3, rows: Math.ceil(count / 3) }
  const columns = Math.ceil(Math.sqrt(count))
  return { columns, rows: Math.ceil(count / columns) }
}

function cubicPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  }
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

function placeLabel(
  desired: Point,
  width: number,
  height: number,
  occupied: Rect[],
  canvas: { width: number; height: number },
): Point {
  const candidates: Point[] = [
    desired,
    { x: desired.x, y: desired.y - 18 },
    { x: desired.x, y: desired.y + 18 },
    { x: desired.x, y: desired.y - 34 },
    { x: desired.x, y: desired.y + 34 },
    { x: desired.x - (width / 2 + 6), y: desired.y },
    { x: desired.x + (width / 2 + 6), y: desired.y },
    { x: desired.x, y: desired.y - 50 },
    { x: desired.x, y: desired.y + 50 },
  ]
  for (const candidate of candidates) {
    const rect = {
      x: Math.min(Math.max(4, candidate.x - width / 2), Math.max(4, canvas.width - width - 4)),
      y: Math.min(Math.max(4, candidate.y - height / 2), Math.max(4, canvas.height - height - 4)),
      width,
      height,
    }
    if (!occupied.some((item) => overlaps(rect, item))) return { x: rect.x, y: rect.y }
  }
  const fallback = {
    x: Math.min(Math.max(4, desired.x - width / 2), Math.max(4, canvas.width - width - 4)),
    y: Math.min(Math.max(4, desired.y - height / 2), Math.max(4, canvas.height - height - 4)),
  }
  return fallback
}

export function layoutCycle(spec: CycleSpec): CycleLayout {
  const { groups, componentOf } = stronglyConnectedComponents(spec.nodes, spec.edges)
  const { levels, backEdges } = componentLevels(spec.nodes, spec.edges, groups, componentOf)
  const lanes = Math.min(backEdges, 8)
  const topPad = V_MARGIN + lanes * 16 + 16

  const boxes = new Map<string, CycleBox>()
  const componentBoxes: CycleBox[][] = groups.map(() => [])
  for (const node of spec.nodes) {
    const component = componentOf.get(node.id)!
    const box = makeBox(node, component, levels[component])
    boxes.set(node.id, box)
    componentBoxes[component].push(box)
  }

  const componentSizes = componentBoxes.map((list) => {
    const { columns, rows } = grid(list.length)
    const cellWidth = Math.max(...list.map((box) => box.width)) + CELL_GAP
    const cellHeight = Math.max(...list.map((box) => box.height)) + CELL_GAP
    return {
      columns,
      rows,
      cellWidth,
      cellHeight,
      width: columns * cellWidth - CELL_GAP,
      height: rows * cellHeight - CELL_GAP,
    }
  })

  const maximumLevel = Math.max(0, ...levels)
  const layerComponents: number[][] = Array.from({ length: maximumLevel + 1 }, () => [])
  groups.forEach((_, i) => layerComponents[levels[i]].push(i))
  const minimum = groups.map((group) => Math.min(...group.map((id) => spec.nodes.findIndex((node) => node.id === id))))
  layerComponents.forEach((list) => list.sort((a, b) => minimum[a] - minimum[b]))

  const layerWidths = layerComponents.map((list) => Math.max(0, ...list.map((i) => componentSizes[i].width)))
  const layerHeights = layerComponents.map((list) =>
    list.reduce((sum, i) => sum + componentSizes[i].height, 0) + Math.max(0, list.length - 1) * COMPONENT_GAP,
  )
  const tallest = Math.max(0, ...layerHeights)
  const width = Math.max(220, H_MARGIN * 2 + layerWidths.reduce((sum, value) => sum + value, 0) + Math.max(0, layerWidths.length - 1) * LAYER_GAP)
  const height = Math.max(160, topPad + tallest + V_MARGIN)

  let cursorX = H_MARGIN
  layerComponents.forEach((list, layer) => {
    let cursorY = topPad + (tallest - layerHeights[layer]) / 2
    for (const component of list) {
      const size = componentSizes[component]
      const offsetX = cursorX + (layerWidths[layer] - size.width) / 2
      const offsetY = cursorY
      componentBoxes[component].forEach((box, index) => {
        const column = index % size.columns
        const row = Math.floor(index / size.columns)
        box.x = offsetX + column * size.cellWidth + (size.cellWidth - CELL_GAP - box.width) / 2
        box.y = offsetY + row * size.cellHeight + (size.cellHeight - CELL_GAP - box.height) / 2
        box.cx = box.x + box.width / 2
        box.cy = box.y + box.height / 2
      })
      cursorY += size.height + COMPONENT_GAP
    }
    cursorX += layerWidths[layer] + LAYER_GAP
  })

  const occupied: Rect[] = [...boxes.values()].map((box) => ({
    x: box.x - 4,
    y: box.y - 4,
    width: box.width + 8,
    height: box.height + 8,
  }))
  const selfLoops = new Map<string, number>()
  const parallels = new Map<string, number>()
  const key = (a: string, b: string) => `${a}\u0000${b}`

  const edges: CycleEdgeLayout[] = spec.edges.map((edge) => {
    const from = boxes.get(edge.from)!
    const to = boxes.get(edge.to)!
    const polarity = edge.polarity
    const marker = polarity === '+' ? 'positive' : polarity === '-' ? 'negative' : 'neutral'
    const textParts = [edge.label, polarity === 'unknown' ? '?' : polarity].filter(Boolean) as string[]
    const text = textParts.length ? textParts.join(' ') : null
    const labelWidth = text ? Math.ceil(measure(text)) + 12 : 0
    const labelHeight = LABEL_HEIGHT

    if (edge.from === edge.to) {
      const index = selfLoops.get(edge.from) ?? 0
      selfLoops.set(edge.from, index + 1)
      const spread = 14 + index * 12
      const lift = 44 + index * 13
      const path = `M ${from.cx - 10} ${from.y} C ${from.cx - 26 - spread} ${from.y - lift}, ${from.cx + 26 + spread} ${from.y - lift}, ${from.cx + 10} ${from.y}`
      const point = placeLabel(
        { x: from.cx, y: from.y - lift - 2 },
        labelWidth || 1,
        labelHeight,
        occupied,
        { width, height },
      )
      if (text) occupied.push({ x: point.x, y: point.y, width: labelWidth, height: labelHeight })
      return {
        from: edge.from,
        to: edge.to,
        text,
        polarity,
        path,
        kind: 'self',
        marker,
        labelX: point.x,
        labelY: point.y,
        labelWidth,
        labelHeight,
      }
    }

    const reverse = spec.edges.some((other) => other !== edge && other.from === edge.to && other.to === edge.from)
    const direction = edge.from < edge.to ? 1 : -1
    const parallelKey = key(edge.from, edge.to)
    const parallelIndex = parallels.get(parallelKey) ?? 0
    parallels.set(parallelKey, parallelIndex + 1)
    const pairOffset = reverse ? 18 + parallelIndex * 13 : parallelIndex * 11

    const sameLayer = from.layer === to.layer
    const backward = to.layer < from.layer

    if (sameLayer) {
      const above = direction > 0
      const p0 = { x: from.cx, y: above ? from.y : from.y + from.height }
      const p3 = { x: to.cx, y: above ? to.y : to.y + to.height }
      const bend = (above ? -1 : 1) * (36 + pairOffset + parallelIndex * 10)
      const p1 = { x: p0.x, y: p0.y + bend }
      const p2 = { x: p3.x, y: p3.y + bend }
      const path = `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`
      const middle = cubicPoint(p0, p1, p2, p3, 0.5)
      const point = placeLabel(middle, labelWidth || 1, labelHeight, occupied, { width, height })
      if (text) occupied.push({ x: point.x, y: point.y, width: labelWidth, height: labelHeight })
      return {
        from: edge.from,
        to: edge.to,
        text,
        polarity,
        path,
        kind: 'side',
        marker,
        labelX: point.x,
        labelY: point.y,
        labelWidth,
        labelHeight,
      }
    }

    if (backward) {
      const lane = Math.min(lanes - 1, parallelIndex + (reverse ? 1 : 0))
      const laneY = topPad - 16 - Math.max(0, lane) * 16
      const p0 = { x: from.cx, y: from.y }
      const p3 = { x: to.cx, y: to.y }
      const p1 = { x: from.cx, y: laneY }
      const p2 = { x: to.cx, y: laneY }
      const path = `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`
      const middle = cubicPoint(p0, p1, p2, p3, 0.5)
      const point = placeLabel(middle, labelWidth || 1, labelHeight, occupied, { width, height })
      if (text) occupied.push({ x: point.x, y: point.y, width: labelWidth, height: labelHeight })
      return {
        from: edge.from,
        to: edge.to,
        text,
        polarity,
        path,
        kind: 'back',
        marker,
        labelX: point.x,
        labelY: point.y,
        labelWidth,
        labelHeight,
      }
    }

    const rightward = to.cx >= from.cx
    const p0 = { x: rightward ? from.x + from.width : from.x, y: from.cy }
    const p3 = { x: rightward ? to.x : to.x + to.width, y: to.cy }
    const offset = direction * (12 + pairOffset)
    const p1 = { x: p0.x + (p3.x - p0.x) * 0.35, y: p0.y + offset }
    const p2 = { x: p0.x + (p3.x - p0.x) * 0.65, y: p3.y + offset }
    const path = `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`
    const middle = cubicPoint(p0, p1, p2, p3, 0.5)
    const point = placeLabel(middle, labelWidth || 1, labelHeight, occupied, { width, height })
    if (text) occupied.push({ x: point.x, y: point.y, width: labelWidth, height: labelHeight })
    return {
      from: edge.from,
      to: edge.to,
      text,
      polarity,
      path,
      kind: 'forward',
      marker,
      labelX: point.x,
      labelY: point.y,
      labelWidth,
      labelHeight,
    }
  })

  return { width, height, nodes: [...boxes.values()], edges }
}
