import type { Bounds, Point } from '../../visualization/geometry/coordinates'
import type { Edge, Id, Node, ProcessIssue } from '../types'

export type ProcessOrientation = 'top-down' | 'left-right'
export type ProcessLayoutOptions = { graphId?: Id; orientation?: ProcessOrientation }

export type ProcessPool = {
  participantId: Id
  label: string
  bounds: Bounds
  headerBounds: Bounds
  labelLines: string[]
}

export type ProcessLane = ProcessPool & { laneId: Id }

export type ProcessPort = { edgeId: Id; role: 'start' | 'end'; point: Point }

export type ProcessShape = {
  elementRef: { kind: 'node'; id: Id }
  laneId: Id
  rank: number
  bounds: Bounds
  labelBounds: Bounds
  labelLines: string[]
  detailLines: string[]
  token: 'task' | 'subprocess' | 'unknown' | 'circle' | 'diamond'
  node: Node
  ports: ProcessPort[]
}

export type ProcessRoute = {
  edgeId: Id
  kind: Edge['kind']
  markerKind: 'sequence' | 'message' | 'exception'
  points: Point[]
  edge: Edge
  labelLines: string[]
  labelBounds?: Bounds
  legendNumber?: number
  classification: 'forward' | 'same-rank' | 'skip' | 'feedback' | 'self' | 'message'
}

export type ProcessLayout = {
  graphId: Id
  orientation: ProcessOrientation
  extent: Bounds
  pools: ProcessPool[]
  lanes: ProcessLane[]
  shapes: ProcessShape[]
  routes: ProcessRoute[]
  diagnostics: ProcessIssue[]
  fallback: boolean
}
