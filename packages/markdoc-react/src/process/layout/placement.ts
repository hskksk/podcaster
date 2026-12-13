import { wrapLabel } from '../../visualization/geometry/text'
import type { Id, Node, ProcessModelV1 } from '../types'
import { frame, type Axes, type Frame } from './axes'
import { isBoundary } from './ranks'
import { GUTTER_PITCH } from './routing'
import type { ProcessLane, ProcessPool, ProcessShape } from './types'

const PAD = 18
const LANE_PAD = 18
const SLOT_GAP = 28
const NODE_LABEL_WIDTH = 164
const BOUNDARY_LABEL_WIDTH = 148
const POOL_HEADER_WIDTH = 168
const LANE_HEADER_WIDTH = 152
const HEADER_LINE = 16
const POOL_GAP = 16

type Draft = Omit<ProcessShape, 'bounds' | 'labelBounds' | 'ports'> & { box: Frame; text: Frame }
type NodeGroup = { laneId: Id; rank: number; length: number; span: number; items: Draft[] }

function label(node: Node, width: number, axes: Axes) {
  const labelLines = wrapLabel(node.label, width, 14, true)
  const detailLines = node.detail ? wrapLabel(node.detail, width, 12, true) : []
  // Room for the renderer's execution, event or gateway description.
  const size = axes.size(width, labelLines.length * 18 + detailLines.length * 15 + 32)
  return { labelLines, detailLines, size }
}

function draft(node: Node, rank: number, token: ProcessShape['token'], box: Frame, text: Frame,
  lines: Pick<ProcessShape, 'labelLines' | 'detailLines'>): Draft {
  return { node, laneId: node.laneId, rank, elementRef: { kind: 'node', id: node.id }, token, box, text,
    labelLines: lines.labelLines, detailLines: lines.detailLines }
}

function groupNode(node: Node, rank: number, children: Node[], axes: Axes): NodeGroup {
  const main = label(node, NODE_LABEL_WIDTH, axes)
  const { length: textLength, span: textSpan } = main.size
  if (node.kind === 'event' || node.kind === 'gateway') {
    const symbolSize = node.kind === 'event' ? 42 : 54
    const length = Math.max(symbolSize, textLength)
    const box = frame((length - symbolSize) / 2, 0, symbolSize, symbolSize)
    const text = frame((length - textLength) / 2, symbolSize + 10, textLength, textSpan)
    return { laneId: node.laneId, rank, length, span: symbolSize + 10 + textSpan,
      items: [draft(node, rank, node.kind === 'event' ? 'circle' : 'diamond', box, text, main)] }
  }
  const bodyLength = Math.max(52, textLength + 24)
  let bodySpan = Math.max(52, textSpan + 24)
  let length = bodyLength
  const attached: Draft[] = []
  let cross = 58 // Leave a clear exit strip for the owning task's ports.
  for (const child of children) {
    const circleSize = 26
    const details = label(child, BOUNDARY_LABEL_WIDTH, axes)
    const box = frame(bodyLength - circleSize / 2, cross, circleSize, circleSize)
    const text = frame(bodyLength + 8, cross + circleSize + 6, details.size.length, details.size.span)
    attached.push(draft(child, rank, 'circle', box, text, details))
    length = Math.max(length, text.advance + text.length, box.advance + box.length)
    cross = text.cross + text.span + 10
  }
  if (attached.length) bodySpan = Math.max(bodySpan, cross)
  const body = draft(node, rank, node.kind, frame(0, 0, bodyLength, bodySpan),
    frame((bodyLength - textLength) / 2, (bodySpan - textSpan) / 2, textLength, textSpan), main)
  return { laneId: node.laneId, rank, length, span: bodySpan, items: [body, ...attached] }
}

function groupsFor(nodes: Node[], ranks: Map<Id, number>, axes: Axes) {
  const attached = new Map<Id, Node[]>()
  for (const node of nodes) {
    if (!isBoundary(node)) continue
    const group = attached.get(node.attachedTo!) ?? []
    group.push(node)
    attached.set(node.attachedTo!, group)
  }
  const byLane = new Map<Id, Map<number, NodeGroup[]>>()
  for (const node of nodes) {
    if (isBoundary(node)) continue
    const rank = ranks.get(node.id)!
    const ranksInLane = byLane.get(node.laneId) ?? new Map<number, NodeGroup[]>()
    const groups = ranksInLane.get(rank) ?? []
    groups.push(groupNode(node, rank, attached.get(node.id) ?? [], axes))
    ranksInLane.set(rank, groups)
    byLane.set(node.laneId, ranksInLane)
  }
  return byLane
}

function spanOf(groups: NodeGroup[]): number {
  return groups.reduce((total, group) => total + group.span, 0) + Math.max(0, groups.length - 1) * SLOT_GAP
}

export function placeGraph(
  model: ProcessModelV1, nodes: Node[], ranks: Map<Id, number>, gapLengths: number[], gutterCounts: Map<Id, number>,
  axes: Axes, topDown: boolean,
) {
  const byLane = groupsFor(nodes, ranks, axes)
  const rankLengths = Array(Math.max(-1, ...ranks.values()) + 1).fill(0) as number[]
  const laneDrafts = model.lanes.map(lane => {
    const ranksInLane = byLane.get(lane.id) ?? new Map<number, NodeGroup[]>()
    for (const [rank, groups] of ranksInLane) {
      rankLengths[rank] = Math.max(rankLengths[rank], ...groups.map(group => group.length))
    }
    const labelLines = wrapLabel(lane.label, (topDown ? 196 : LANE_HEADER_WIDTH) - 24, 14, true)
    const minSpan = topDown ? 196 : Math.max(112, labelLines.length * HEADER_LINE + 16)
    const span = Math.max(minSpan, ...Array.from(ranksInLane.values(), groups => spanOf(groups) + 2 * LANE_PAD))
    return { lane, ranksInLane, labelLines, span }
  })
  const poolDrafts = model.participants.map(participant => {
    const lanes = laneDrafts.filter(entry => entry.lane.participantId === participant.id)
    const gutterCount = gutterCounts.get(participant.id) ?? 0
    const gutterWidth = gutterCount ? (gutterCount - 1) * GUTTER_PITCH + 28 : 0
    const laneSpan = lanes.reduce((size, entry) => size + entry.span, 0)
    const labelLines = wrapLabel(participant.label, (topDown ? Math.max(196, laneSpan) : POOL_HEADER_WIDTH) - 24, 14, true)
    const minSpan = topDown ? 196 : Math.max(112, labelLines.length * HEADER_LINE + 16)
    return { participant, lanes, labelLines, laneSpan, span: Math.max(minSpan, laneSpan + gutterWidth) }
  })
  const headerLength = (rows: { labelLines: string[] }[]) => Math.max(34, ...rows.map(row => row.labelLines.length * HEADER_LINE + 16))
  const poolHeaderLength = topDown ? headerLength(poolDrafts) : POOL_HEADER_WIDTH
  const laneHeaderLength = topDown ? headerLength(laneDrafts) : LANE_HEADER_WIDTH
  const laneStart = PAD + poolHeaderLength
  const contentStart = laneStart + laneHeaderLength
  const gapStarts = [contentStart]
  const rankStarts: number[] = []
  for (let rank = 0; rank < rankLengths.length; rank++) {
    const start = gapStarts[rank] + gapLengths[rank]
    rankStarts.push(start)
    gapStarts.push(start + rankLengths[rank])
  }
  const advance = Math.max(contentStart + 100, gapStarts.at(-1)! + (gapLengths[rankLengths.length] ?? 0))
  let cross = PAD
  const pools: ProcessPool[] = []
  const lanes: ProcessLane[] = []
  const shapes: ProcessShape[] = []
  const gutterStarts = new Map<Id, number>()
  for (const pool of poolDrafts) {
    const { participant, span } = pool
    pools.push({ participantId: participant.id, label: participant.label, labelLines: pool.labelLines,
      bounds: axes.bounds(frame(PAD, cross, advance - PAD, span)),
      headerBounds: axes.bounds(frame(PAD, cross, poolHeaderLength, span)) })
    let laneCross = cross
    for (const { lane, ranksInLane, labelLines, span } of pool.lanes) {
      lanes.push({ laneId: lane.id, participantId: participant.id, label: lane.label, labelLines,
        bounds: axes.bounds(frame(laneStart, laneCross, advance - laneStart, span)),
        headerBounds: axes.bounds(frame(laneStart, laneCross, laneHeaderLength, span)) })
      for (const [rank, groups] of ranksInLane) {
        let slot = laneCross + (span - spanOf(groups)) / 2
        for (const group of groups) {
          const start = rankStarts[rank] + (rankLengths[rank] - group.length) / 2
          const place = (local: Frame) => axes.bounds(frame(start + local.advance, slot + local.cross, local.length, local.span))
          for (const { box, text, ...shape } of group.items) {
            shapes.push({ ...shape, bounds: place(box), labelBounds: place(text), ports: [] })
          }
          slot += group.span + SLOT_GAP
        }
      }
      laneCross += span
    }
    gutterStarts.set(participant.id, cross + pool.laneSpan + 14)
    cross += span + POOL_GAP
  }
  // Keep semantic and keyboard ordering independent of visual lane placement.
  const order = new Map(nodes.map((node, index) => [node.id, index]))
  shapes.sort((a, b) => order.get(a.node.id)! - order.get(b.node.id)!)
  return { extent: axes.bounds(frame(0, 0, advance + PAD, Math.max(320, cross - POOL_GAP + PAD))),
    pools, lanes, shapes, gapStarts, gutterStarts }
}
