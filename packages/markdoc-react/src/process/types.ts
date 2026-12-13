export type Id = string
export type Revision = string
export type ScopeRef = { namespace: string; id: Id; revision: Revision }
export type ElementRef =
  | { kind: 'participant'|'lane'|'graph'|'node'|'edge'|'data'|'touchpoint'|'rule'; id: Id }
export type Confidence = 'high'|'medium'|'low'|'unknown'
export type EvidenceStatus = 'supported'|'contradicted'|'untested'|'unavailable'|'stale'
export type EvidenceRef = {
  id: Id
  source: ScopeRef // opaque reference, never a path or executable URL
  label: string
  kind: 'observation'|'inference'|'testimony'|'external'|'assumption'
  status: EvidenceStatus
  summary?: string // sanitized; no raw records required
}
export type Annotation = {
  confidence: Confidence
  evidenceIds: Id[]
  note?: string
}
export type Named = { id: Id; label: string; detail?: string; annotation?: Annotation }

export type Participant = Named & {
  kind: 'organization'|'team'|'role'|'person'|'system'|'external'|'unknown'
}
export type Lane = Named & { participantId: Id }
export type Execution = 'human'|'system'|'ai'|'collaboration'|'unknown'
export type EventTrigger = 'none'|'message'|'timer'|'error'|'signal'|'unknown'
export type CommonNode = Named & { graphId: Id; laneId: Id }
export type Node = CommonNode & (
  | { kind: 'task'; execution: Execution; purpose: 'work'|'decision'|'verification'|'wait'; ruleIds?: Id[] }
  | { kind: 'event'; phase: 'start'|'end'|'intermediate'|'boundary'; trigger: EventTrigger;
      attachedTo?: Id; interrupting?: boolean }
  | { kind: 'gateway'; gateway: 'xor'|'and'|'or'|'event'|'unknown'; direction: 'split'|'join';
      pairId?: Id }
  | { kind: 'subprocess'; childGraphId: Id; execution: Execution }
  | { kind: 'unknown' }
)
export type Edge = Named & { graphId: Id; from: Id; to: Id } & (
  | { kind: 'sequence'; condition?: string; default?: boolean }
  | { kind: 'message' } // cross participant, not control-flow execution
)
export type Graph = Named & { completeness: 'partial'|'declared-complete' }
export type DataObject = Named & {
  kind: 'record'|'table'|'document'|'message'|'store'|'unknown'
  locator?: string // printable identifier, never fetched
  grain?: string // e.g. one row per order line; unknown if absent
}
export type Touchpoint = {
  id: Id; nodeId: Id; operation: 'create'|'read'|'update'|'delete'|'none'|'unknown';
  dataId?: Id; label?: string; annotation?: Annotation
}
export type Rule = Named & { statement: string; subjectIds: Id[] }
export type ProcessModelV1 = {
  schemaVersion: 1
  identity: ScopeRef
  title: string; caption?: string
  basis: 'observed'|'inferred'|'declared'|'illustrative'|'proposed'
  scope: { description: string; asOf?: string; population?: string }
  rootGraphId: Id
  participants: Participant[]; lanes: Lane[]; graphs: Graph[]
  nodes: Node[]; edges: Edge[]
  dataObjects: DataObject[]; touchpoints: Touchpoint[]; rules: Rule[]
  evidence: EvidenceRef[]
}

export type MetricObservation = {
  id: Id; target: ElementRef | {kind:'process'; id: Id}
  measure: 'workDuration'|'waitDuration'|'elapsedDuration'|'cost'|'count'|
    'capacity'|'automationPotential'|'branchProbability'|'reworkRate'|'custom'
  label: string; value: number|null; unit: string
  basis: 'observed'|'estimated'|'illustrative'|'scenario'
  statistic: 'total'|'mean'|'median'|'p95'|'rate'|'point'
  scope: string; period?: {from:string;to:string}
  denominator?: number; sampleSize?: number; caseGrain?: string
  evidenceIds: Id[]; unknownReason?: string
}
export type MetricSet = {
  model: ScopeRef; id: Id; observations: MetricObservation[]
}
export type CaseTrace = {
  id: Id; model: ScopeRef; caseLabel: string
  completeness: 'partial'|'complete'
  events: {
    id: Id; nodeId?: Id; label: string; at?: string;
    // Explicit ordering constraints, not list position or tied timestamps.
    after?: Id[]; evidenceIds: Id[]
  }[]
  traversedEdgeIds?: Id[] // explicitly observed, never inferred from adjacent events
}
export type Comparison = {
  mode: 'revision'|'as-is-to-be'
  baseline: ProcessModelV1
  mappings?: {before: ElementRef; after: ElementRef}[]
  note?: string
}
export type ViewOptions = {
  initial: 'process'|'data'|'evidence'|'analysis'|'diff'|'trace'
  enabled?: ('process'|'data'|'evidence'|'analysis'|'diff'|'trace')[]
  orientation?: 'top-down'|'left-right'
  graphId?: Id; showConfidence?: boolean; showData?: boolean
}
export type ProcessDocumentV1 = {
  model: ProcessModelV1
  metrics?: MetricSet[]
  traces?: CaseTrace[]
  comparison?: Comparison
  view?: ViewOptions
}

export type ProcessIssue = {
  path: string; code: string; message: string; severity: 'error'|'warning'
  element?: ElementRef
}
export type ProcessResult<T> =
  | {ok:true; spec:T; warnings:ProcessIssue[]}
  | {ok:false; issues:ProcessIssue[]}
