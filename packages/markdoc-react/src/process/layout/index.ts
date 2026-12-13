import { bounds } from '../../visualization/geometry/coordinates'
import { PROCESS_LIMITS } from '../schema'
import type { ProcessIssue, ProcessModelV1 } from '../types'
import { axes } from './axes'
import { placeLabels } from './labels'
import { placeGraph } from './placement'
import { isBoundary, rankNodes } from './ranks'
import { planRoutes, routeEdges } from './routing'
import type { ProcessLayout, ProcessLayoutOptions } from './types'

export type {
  ProcessLane, ProcessLayout, ProcessLayoutOptions, ProcessOrientation, ProcessPool, ProcessPort, ProcessRoute, ProcessShape,
} from './types'

const MAX_EXTENT = 18_000

/** Calculate a graph-local layout from a validated process model without DOM measurement. */
export function layoutProcess(model: ProcessModelV1, options: ProcessLayoutOptions = {}): ProcessLayout {
  const graphId = options.graphId ?? model.rootGraphId
  const orientation = options.orientation ?? 'top-down'
  const diagnostics: ProcessIssue[] = []
  function report(code: string, message: string) {
    diagnostics.push({ code, message, severity: 'warning', path: `model.graphs.${graphId}`, element: { kind: 'graph', id: graphId } })
  }
  function fallback(): ProcessLayout {
    return { graphId, orientation, extent: bounds(0, 0, 0, 0), pools: [], lanes: [], shapes: [], routes: [], diagnostics, fallback: true }
  }
  if (!model.graphs.some(graph => graph.id === graphId)) {
    report('layout-graph', 'The requested process graph is unavailable.')
    return fallback()
  }
  const nodes = model.nodes.filter(node => node.graphId === graphId)
  const edges = model.edges.filter(edge => edge.graphId === graphId)
  if (nodes.length > PROCESS_LIMITS.graphNodes || edges.length > PROCESS_LIMITS.graphEdges) {
    report('layout-budget', 'This process exceeds the diagram layout budget.')
    return fallback()
  }
  const byId = new Map(nodes.map(node => [node.id, node]))
  const participantOf = new Map(model.lanes.map(lane => [lane.id, lane.participantId]))
  const participants = new Set(model.participants.map(participant => participant.id))
  if (nodes.some(node => {
    if (!participants.has(participantOf.get(node.laneId)!)) return true
    if (!isBoundary(node)) return false
    const owner = byId.get(node.attachedTo!)
    return !owner || owner.laneId !== node.laneId || owner.kind !== 'task' && owner.kind !== 'subprocess'
  }) || edges.some(edge => {
    const from = byId.get(edge.from)
    const to = byId.get(edge.to)
    if (!from || !to) return true
    const sameParticipant = participantOf.get(from.laneId) === participantOf.get(to.laneId)
    return sameParticipant !== (edge.kind === 'sequence')
  })) {
    report('layout-reference', 'The graph includes unresolved diagram references.')
    return fallback()
  }
  const ranks = rankNodes(nodes, edges)
  const { plans, gapLengths, gutterCounts } = planRoutes(edges, byId, participantOf, ranks)
  const coordinateAxes = axes(orientation)
  const { gapStarts, gutterStarts, ...placement } = placeGraph(model, nodes, ranks, gapLengths, gutterCounts,
    coordinateAxes, orientation === 'top-down')
  if (Math.max(placement.extent.width, placement.extent.height) > MAX_EXTENT) {
    report('layout-budget', 'This process exceeds the diagram size budget.')
    return fallback()
  }
  const routes = routeEdges(plans, placement.shapes, gapStarts, gutterStarts, coordinateAxes)
  const result = { graphId, orientation, diagnostics, ...placement, routes, fallback: false }
  const unplaced = placeLabels(result)
  if (unplaced.length) {
    report('layout-label', `Diagram labels could not be placed for ${unplaced.length} ${unplaced.length === 1 ? 'edge' : 'edges'}.`)
    return fallback()
  }
  return result
}
