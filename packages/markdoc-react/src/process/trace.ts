import type { CaseTrace, EvidenceRef, Id, Node, ProcessModelV1, ProcessResult, ScopeRef } from './types'
import { validateProcessDocument } from './validate'

export type ProcessTraceEvent = CaseTrace['events'][number] & {
  node?: Node
  evidence: EvidenceRef[]
  /** Explicit predecessors and events in the immediately preceding known time group. */
  earlierIds: Id[]
  /** Explicit successors and events in the immediately following known time group. */
  laterIds: Id[]
}

export type ProcessTraceGroup = {
  /** A representative input timestamp. An absent value denotes the unordered, undated group. */
  at?: string
  events: ProcessTraceEvent[]
}

export type ProcessTrace = {
  id: Id
  model: ScopeRef
  caseLabel: string
  completeness: CaseTrace['completeness']
  groups: ProcessTraceGroup[]
  /** An absent field means no traversal set was supplied. Empty means no edges were listed. */
  highlightedEdgeIds?: Id[]
}

type TimeGroup = { at: string; second: number; fraction: string; ids: Id[] }

function readTime(at: string): Pick<TimeGroup, 'second' | 'fraction'> {
  // Date.parse truncates sub-millisecond precision; compare the exact fraction separately.
  const fraction = at.match(/\.(\d+)/)?.[1].replace(/0+$/, '') ?? ''
  return { second: Date.parse(at.replace(/\.\d+/, '')), fraction }
}

function timeGroups(events: CaseTrace['events']) {
  const timed = new Map<string, TimeGroup>()
  const undated: Id[] = []
  for (const event of events) {
    if (event.at === undefined) {
      undated.push(event.id)
      continue
    }
    const time = readTime(event.at)
    const key = `${time.second}/${time.fraction}`
    const same = timed.get(key)
    if (same) same.ids.push(event.id)
    else timed.set(key, { ...time, at: event.at, ids: [event.id] })
  }
  const chronological = [...timed.values()].sort((a, b) => a.second - b.second || (a.fraction < b.fraction ? -1 : a.fraction > b.fraction ? 1 : 0))
  return { chronological, undated }
}

function orderLinks(events: CaseTrace['events'], chronological: TimeGroup[]) {
  const earlier = new Map(events.map(event => [event.id, new Set<Id>()]))
  const later = new Map(events.map(event => [event.id, new Set<Id>()]))
  function connect(before: Id, after: Id) {
    later.get(before)!.add(after)
    earlier.get(after)!.add(before)
  }
  for (const event of events) {
    for (const predecessor of event.after ?? []) connect(predecessor, event.id)
  }
  for (let i = 1; i < chronological.length; i++) {
    for (const before of chronological[i - 1].ids) {
      for (const after of chronological[i].ids) connect(before, after)
    }
  }
  return { earlier, later }
}

function isConsistent({ earlier, later }: ReturnType<typeof orderLinks>) {
  const incoming = new Map([...earlier].map(([id, ids]) => [id, ids.size]))
  const ready = [...incoming].filter(([, count]) => count === 0).map(([id]) => id)
  for (let i = 0; i < ready.length; i++) {
    for (const next of later.get(ready[i])!) {
      const remaining = incoming.get(next)! - 1
      incoming.set(next, remaining)
      if (remaining === 0) ready.push(next)
    }
  }
  return ready.length === incoming.size
}

function projectTrace(model: ProcessModelV1, trace: CaseTrace): ProcessTrace | undefined {
  const { chronological, undated } = timeGroups(trace.events)
  const links = orderLinks(trace.events, chronological)
  // Explicit chains through undated events can conflict with time even when no individual link does.
  if (!isConsistent(links)) return undefined
  const nodes = new Map(model.nodes.map(node => [node.id, node]))
  const evidence = new Map(model.evidence.map(ref => [ref.id, ref]))
  const events = new Map<Id, ProcessTraceEvent>()
  for (const event of trace.events) {
    events.set(event.id, {
      ...event,
      ...(event.nodeId !== undefined && { node: nodes.get(event.nodeId)! }),
      evidence: event.evidenceIds.map(id => evidence.get(id)!),
      earlierIds: [...links.earlier.get(event.id)!],
      laterIds: [...links.later.get(event.id)!],
    })
  }
  const groups: ProcessTraceGroup[] = chronological.map(group => ({
    at: group.at,
    events: group.ids.map(id => events.get(id)!),
  }))
  if (undated.length) groups.push({ events: undated.map(id => events.get(id)!) })
  return {
    id: trace.id,
    model: trace.model,
    caseLabel: trace.caseLabel,
    completeness: trace.completeness,
    groups,
    ...(trace.traversedEdgeIds !== undefined && { highlightedEdgeIds: [...new Set(trace.traversedEdgeIds)] }),
  }
}

/** Project a trace's observed partial order and only its explicitly supplied traversals. */
export function projectProcessTrace(model: ProcessModelV1, trace: CaseTrace): ProcessResult<ProcessTrace> {
  const projected = projectProcessTraces(model, [trace])
  return projected.ok ? { ok: true, spec: projected.spec.traces[0], warnings: projected.warnings } : projected
}

/** Validate the entire case set, preserving the independent identity and evidence of each case. */
export function projectProcessTraces(model: ProcessModelV1, traces: readonly CaseTrace[]): ProcessResult<{
  model: ProcessModelV1
  traces: ProcessTrace[]
}> {
  const validated = validateProcessDocument({ model, traces })
  if (!validated.ok) return validated
  const current = validated.spec.model
  const projected: ProcessTrace[] = []
  for (const trace of validated.spec.traces ?? []) {
    const result = projectTrace(current, trace)
    if (!result) {
      return {
        ok: false,
        issues: [{ path: `traces.${trace.id}`, code: 'order', severity: 'error', message: 'Explicit order conflicts with observed times' }],
      }
    }
    projected.push(result)
  }
  return { ok: true, spec: { model: current, traces: projected }, warnings: validated.warnings }
}
