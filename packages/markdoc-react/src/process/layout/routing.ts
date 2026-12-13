import { shapeAdvance, type Point } from '../../visualization/geometry/coordinates'
import type { Edge, Id, Node } from '../types'
import type { Axes } from './axes'
import { isBoundary } from './ranks'
import type { ProcessRoute, ProcessShape } from './types'

export const GAP_PAD = 20
const TRACK_PITCH = 24
export const GUTTER_PITCH = 12
const STEM_GAP = 2.5

export type RoutePlan = {
  edge: Edge
  participantId: Id
  sourceGap: number
  targetGap: number
  sourceOffset: number
  targetOffset: number
  gutter?: number
  classification: ProcessRoute['classification']
}

export function planRoutes(edges: Edge[], nodes: Map<Id, Node>, participants: Map<Id, Id>, ranks: Map<Id, number>) {
  const gapCounts = Array(Math.max(0, ...ranks.values()) + 2).fill(0) as number[]
  const gutterCounts = new Map<Id, number>()
  const plans = edges.map(edge => {
    const source = nodes.get(edge.from)!
    const target = nodes.get(edge.to)!
    const sourceRank = ranks.get(source.id)!
    const targetRank = ranks.get(target.id)!
    const participantId = participants.get(source.laneId)!
    const sourceGap = sourceRank + 1
    const targetGap = targetRank + Number(isBoundary(target))
    const track = (gap: number) => GAP_PAD + gapCounts[gap]++ * TRACK_PITCH
    const sourceOffset = track(sourceGap)
    const targetOffset = sourceGap === targetGap ? sourceOffset : track(targetGap)
    const gutter = sourceGap === targetGap ? undefined : gutterCounts.get(participantId) ?? 0
    if (gutter !== undefined) gutterCounts.set(participantId, gutter + 1)
    const classification: ProcessRoute['classification'] = edge.kind === 'message' ? 'message'
      : edge.from === edge.to ? 'self'
      : sourceRank === targetRank ? 'same-rank'
      : sourceRank > targetRank ? 'feedback'
      : targetRank > sourceRank + 1 ? 'skip' : 'forward'
    return { edge, participantId, sourceGap, targetGap, sourceOffset, targetOffset, gutter, classification }
  })
  return { plans, gapLengths: gapCounts.map(count => 2 * GAP_PAD + Math.max(0, count - 1) * TRACK_PITCH), gutterCounts }
}

function compact(points: Point[]): Point[] {
  const result: Point[] = []
  for (const point of points) {
    const last = result.at(-1)
    if (last?.x === point.x && last.y === point.y) continue
    const before = result.at(-2)
    const grows = (a: number, b: number, c: number) => (b - a) * (c - b) > 0
    if (last && before && (
      before.x === last.x && last.x === point.x && grows(before.y, last.y, point.y) ||
      before.y === last.y && last.y === point.y && grows(before.x, last.x, point.x)
    )) result.pop()
    result.push(point)
  }
  return result
}

function spacedPort(from: number, to: number, index: number, count: number, occupied: number[]): number {
  let cross = from + (to - from) * (index + 1) / (count + 1)
  // Dense fans may already use most of the available side. Keep an exact port
  // for each edge, favoring a visible gap when there is enough room.
  for (let distance = 0; distance <= to - from; distance += 1) {
    for (const candidate of distance ? [cross - distance, cross + distance] : [cross]) {
      if (candidate < from || candidate > to) continue
      if (occupied.every(other => Math.abs(other - candidate) >= STEM_GAP)) return candidate
    }
  }
  while (occupied.includes(cross)) cross += .00001
  return cross
}

export function routeEdges(
  plans: RoutePlan[], shapes: ProcessShape[], gapStarts: number[], gutters: Map<Id, number>, axes: Axes,
): ProcessRoute[] {
  const byId = new Map(shapes.map(shape => [shape.node.id, shape]))
  const owners = new Set(shapes.flatMap(shape => isBoundary(shape.node) ? [shape.node.attachedTo!] : []))
  const sideCounts = new Map<Id, [number, number]>()
  const indices = new Map<Id, [number, number]>()
  const usedCross = gapStarts.map(() => [] as number[])
  function side(id: Id, trailing: boolean, counts: Map<Id, [number, number]>) {
    const count = counts.get(id) ?? [0, 0]
    counts.set(id, count)
    return count[Number(trailing)]++
  }
  for (const { edge } of plans) {
    side(edge.from, true, sideCounts)
    side(edge.to, isBoundary(byId.get(edge.to)!.node), sideCounts)
  }
  function port(edge: Edge, shape: ProcessShape, role: 'start' | 'end', gap: number) {
    const trailing = role === 'start' || isBoundary(shape.node)
    const index = side(shape.node.id, trailing, indices)
    const count = sideCounts.get(shape.node.id)![Number(trailing)]
    const box = axes.frame(shape.bounds)
    const token = shape.token === 'circle' || shape.token === 'diamond' ? shape.token : 'rectangle'
    const half = box.span / 2
    const allowed = token === 'rectangle' ? Math.max(2, half - 12) : half * .63
    const center = box.cross + half
    const centerGap = Math.min(3, allowed / 2)
    const attached = trailing && owners.has(shape.node.id)
    const from = attached ? box.cross + 14 : center + (trailing ? -allowed : centerGap)
    const to = attached ? box.cross + 45 : center + (trailing ? -centerGap : allowed)
    const cross = spacedPort(from, to, index, count, usedCross[gap])
    usedCross[gap].push(cross)
    const advance = box.advance + box.length / 2 + (trailing ? 1 : -1) * shapeAdvance(
      token, box.length / 2, half, cross - (box.cross + half),
    )
    const point = axes.point(advance, cross)
    shape.ports.push({ edgeId: edge.id, role, point })
    return { cross, point }
  }
  return plans.map(plan => {
    const { edge, sourceGap, targetGap } = plan
    const source = byId.get(edge.from)!
    const target = byId.get(edge.to)!
    const start = port(edge, source, 'start', sourceGap)
    const end = port(edge, target, 'end', targetGap)
    const firstTrack = gapStarts[sourceGap] + plan.sourceOffset
    const lastTrack = gapStarts[targetGap] + plan.targetOffset
    const gutter = plan.gutter === undefined ? [] : [
      axes.point(firstTrack, gutters.get(plan.participantId)! + plan.gutter * GUTTER_PITCH),
      axes.point(lastTrack, gutters.get(plan.participantId)! + plan.gutter * GUTTER_PITCH),
    ]
    return {
      edgeId: edge.id,
      kind: edge.kind,
      markerKind: edge.kind === 'message' ? 'message' : isBoundary(source.node) ? 'exception' : 'sequence',
      classification: plan.classification,
      points: compact([start.point, axes.point(firstTrack, start.cross), ...gutter,
        axes.point(lastTrack, end.cross), end.point]),
      edge,
      labelLines: [],
    }
  })
}
