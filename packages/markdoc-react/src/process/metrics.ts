import type { Edge, Id, MetricObservation, MetricSet, Node, ProcessModelV1, ScopeRef } from './types'

export type ProcessMetricCompatibility =
  | { comparable: true }
  | { comparable: false; reason: 'missing' | 'measure' | 'unit' | 'basis' | 'statistic' | 'population' | 'period' | 'denominator' }

type DurationMeasure = Extract<MetricObservation['measure'], 'workDuration' | 'waitDuration' | 'elapsedDuration'>
type Sequence = Extract<Edge, { kind: 'sequence' }>
type Task = Extract<Node, { kind: 'task' }>
type KnownObservation = MetricObservation & { value: number }

export type ProcessCriticalPathResult =
  | {
      ok: true
      measure: DurationMeasure
      durationSeconds: number
      nodeIds: Id[]
      edgeIds: Id[]
    }
  | {
      ok: false
      reason: 'graph' | 'boundary' | 'unsupported-node' | 'external-wait' | 'conditional' | 'cycle' |
        'topology' | 'duration' | 'comparison' | 'overflow'
    }

const isDuration = (measure: MetricObservation['measure']): measure is DurationMeasure =>
  measure === 'workDuration' || measure === 'waitDuration' || measure === 'elapsedDuration'

const isRatio = (observation: MetricObservation) =>
  observation.statistic === 'rate' || ['automationPotential', 'branchProbability', 'reworkRate'].includes(observation.measure)

function isKnown(observation: MetricObservation): observation is KnownObservation {
  const { value, measure, basis, denominator } = observation
  if (value === null || !Number.isFinite(value) || (value < 0 && measure !== 'custom')) return false
  return !isRatio(observation) || (
    value >= 0 && value <= 1 && denominator !== 0 && (basis !== 'observed' || denominator !== undefined)
  )
}

function sameRevision(a: ScopeRef, b: ScopeRef) {
  return a.namespace === b.namespace && a.id === b.id && a.revision === b.revision
}

/** Compare two observations already scoped to the same model revision. */
export function compareProcessMetrics(left: MetricObservation, right: MetricObservation): ProcessMetricCompatibility {
  if (!isKnown(left) || !isKnown(right)) return { comparable: false, reason: 'missing' }
  if (left.measure !== right.measure || (left.measure === 'custom' && left.label !== right.label)) {
    return { comparable: false, reason: 'measure' }
  }
  if (left.unit !== right.unit) return { comparable: false, reason: 'unit' }
  if (left.basis !== right.basis) return { comparable: false, reason: 'basis' }
  if (left.statistic !== right.statistic) return { comparable: false, reason: 'statistic' }
  if (left.scope !== right.scope || left.caseGrain !== right.caseGrain) return { comparable: false, reason: 'population' }
  if (
    (left.basis === 'observed' && (!left.period || !right.period)) ||
    left.period?.from !== right.period?.from || left.period?.to !== right.period?.to
  ) return { comparable: false, reason: 'period' }
  if (isRatio(left) && left.denominator !== right.denominator) return { comparable: false, reason: 'denominator' }
  return { comparable: true }
}

/** Keep overlapping observation IDs distinct, and ignore sets from another revision. */
export function getProcessMetricRows(model: ProcessModelV1, sets: readonly MetricSet[]) {
  return sets.filter(set => sameRevision(model.identity, set.model))
    .flatMap(set => set.observations.map(observation => ({ setId: set.id, observation })))
}

type UnsupportedGraph = Extract<ProcessCriticalPathResult, { ok: false }>
type ExecutionGraph = {
  ok: true
  start: Node
  end: Node
  ordered: Node[]
  incoming: Map<Id, Sequence[]>
  outgoing: Map<Id, Sequence[]>
}

function executionGraph(model: ProcessModelV1, graphId: Id): ExecutionGraph | UnsupportedGraph {
  if (!model.graphs.some(graph => graph.id === graphId)) return { ok: false, reason: 'graph' }
  const nodes = model.nodes.filter(node => node.graphId === graphId)
  const edges = model.edges.filter(edge => edge.graphId === graphId)
  const starts = nodes.filter(node => node.kind === 'event' && node.phase === 'start')
  const ends = nodes.filter(node => node.kind === 'event' && node.phase === 'end')
  if (starts.length !== 1 || ends.length !== 1) return { ok: false, reason: 'boundary' }
  if (nodes.some(node => node.kind === 'subprocess' || node.kind === 'unknown' ||
    (node.kind === 'gateway' && node.gateway !== 'and') ||
    (node.kind === 'event' && node.phase === 'boundary')
  )) return { ok: false, reason: 'unsupported-node' }
  if (edges.some(edge => edge.kind === 'message') ||
    nodes.some(node => node.kind === 'event' && node.trigger !== 'none')
  ) return { ok: false, reason: 'external-wait' }

  const byId = new Map(nodes.map(node => [node.id, node]))
  const incoming = new Map<Id, Sequence[]>(nodes.map(node => [node.id, []]))
  const outgoing = new Map<Id, Sequence[]>(nodes.map(node => [node.id, []]))
  for (const edge of edges) {
    if (edge.kind !== 'sequence' || edge.condition !== undefined || edge.default !== undefined) {
      return { ok: false, reason: 'conditional' }
    }
    const from = outgoing.get(edge.from)
    const to = incoming.get(edge.to)
    if (!from || !to) return { ok: false, reason: 'topology' }
    from.push(edge)
    to.push(edge)
  }

  const remaining = new Map(nodes.map(node => [node.id, incoming.get(node.id)!.length]))
  const ordered = nodes.filter(node => remaining.get(node.id) === 0)
  for (let i = 0; i < ordered.length; i++) {
    for (const edge of outgoing.get(ordered[i].id)!) {
      const count = remaining.get(edge.to)! - 1
      remaining.set(edge.to, count)
      if (count === 0) ordered.push(byId.get(edge.to)!)
    }
  }
  if (ordered.length !== nodes.length) return { ok: false, reason: 'cycle' }

  const start = starts[0]
  const end = ends[0]
  for (const node of ordered) {
    const inbound = incoming.get(node.id)!.length
    const outbound = outgoing.get(node.id)!.length
    const oneIn = node === start ? inbound === 0 : inbound === 1
    const oneOut = node === end ? outbound === 0 : outbound === 1
    if (node.kind === 'gateway') {
      if (node.direction === 'split' ? !oneIn || outbound < 2 : inbound < 2 || !oneOut) {
        return { ok: false, reason: 'topology' }
      }
    } else if (!oneIn || !oneOut) {
      return { ok: false, reason: 'topology' }
    }
  }
  return { ok: true, start, end, ordered, incoming, outgoing }
}

/** Each branch must reach its declared join before it can leave the parallel block. */
function hasPairedBranches(graph: ExecutionGraph) {
  type Branch = { parent: Branch | undefined; split: Id; edge: Id }
  const branchByEdge = new Map<Id, Branch | undefined>()
  const nodeById = new Map(graph.ordered.map(node => [node.id, node]))

  for (const node of graph.ordered) {
    const inbound = graph.incoming.get(node.id)!
    const outgoing = graph.outgoing.get(node.id)!
    const branch = inbound.length ? branchByEdge.get(inbound[0].id) : undefined
    let next = branch

    if (node.kind === 'gateway' && node.direction === 'join') {
      const split = node.pairId === undefined ? undefined : nodeById.get(node.pairId)
      if (!branch || split?.kind !== 'gateway' || split.direction !== 'split' || split.pairId !== node.id ||
        branch.split !== split.id || inbound.length !== graph.outgoing.get(split.id)!.length
      ) return false
      const joined = inbound.map(edge => branchByEdge.get(edge.id))
      if (joined.some(path => path?.split !== split.id || path.parent !== branch.parent) ||
        new Set(joined.map(path => path?.edge)).size !== inbound.length
      ) return false
      next = branch.parent
    }
    if (node === graph.end && next !== undefined) return false
    for (const edge of outgoing) {
      branchByEdge.set(edge.id, node.kind === 'gateway' && node.direction === 'split'
        ? { parent: next, split: node.id, edge: edge.id }
        : next)
    }
  }
  return true
}

function taskObservations(tasks: readonly Task[], observations: readonly MetricObservation[]) {
  const taskIds = new Set(tasks.map(task => task.id))
  const byTask = new Map<Id, MetricObservation[]>()
  for (const observation of observations) {
    if (observation.target.kind !== 'node' || !taskIds.has(observation.target.id)) continue
    const list = byTask.get(observation.target.id) ?? []
    list.push(observation)
    byTask.set(observation.target.id, list)
  }
  return byTask
}

function decimalParts(value: number) {
  const [mantissa, exponent = '0'] = String(value).split('e')
  const [whole, fraction = ''] = mantissa.split('.')
  return { digits: BigInt(whole + fraction), exponent: Number(exponent) - fraction.length }
}

/**
 * Compute the idealized longest path for explicit AND / sequence execution.
 * Supply one set of comparable, non-observed point durations for the selected graph.
 * The returned IDs are the union of all tied critical paths.
 */
export function computeProcessCriticalPath(
  model: ProcessModelV1, graphId: Id, observations: readonly MetricObservation[],
): ProcessCriticalPathResult {
  const graph = executionGraph(model, graphId)
  if (!graph.ok) return graph
  if (!hasPairedBranches(graph)) return { ok: false, reason: 'topology' }

  const tasks = graph.ordered.filter((node): node is Task => node.kind === 'task')
  const byTask = taskObservations(tasks, observations.filter(observation => isDuration(observation.measure)))
  const durations = new Map<Id, ReturnType<typeof decimalParts>>()
  let reference: KnownObservation | undefined
  for (const task of tasks) {
    const values = byTask.get(task.id)
    const observation = values?.[0]
    if (
      !observation || values?.length !== 1 || !isKnown(observation) || observation.value < 0 ||
      observation.unit !== 's' || observation.statistic !== 'point' || observation.basis === 'observed'
    ) return { ok: false, reason: 'duration' }
    if (reference && !compareProcessMetrics(reference, observation).comparable) return { ok: false, reason: 'comparison' }
    reference = observation
    durations.set(task.id, decimalParts(observation.value))
  }
  if (!reference || !isDuration(reference.measure)) return { ok: false, reason: 'duration' }

  // Use the decimal values supplied by the caller so that 0.1 + 0.2 ties with 0.3.
  const exponent = Math.min(...Array.from(durations.values(), value => value.exponent))
  const totals = new Map<Id, bigint>()
  const predecessors = new Map<Id, Sequence[]>()
  for (const node of graph.ordered) {
    const incoming = graph.incoming.get(node.id)!
    const best = incoming.reduce(
      (maximum, edge) => totals.get(edge.from)! > maximum ? totals.get(edge.from)! : maximum, 0n,
    )
    predecessors.set(node.id, incoming.filter(edge => totals.get(edge.from) === best))
    const duration = durations.get(node.id)
    const own = duration ? duration.digits * 10n ** BigInt(duration.exponent - exponent) : 0n
    totals.set(node.id, best + own)
  }
  const durationSeconds = Number(totals.get(graph.end.id)!.toString() + 'e' + exponent)
  if (!Number.isFinite(durationSeconds)) return { ok: false, reason: 'overflow' }

  const nodeIds = new Set<Id>()
  const edgeIds = new Set<Id>()
  const pending = [graph.end.id]
  while (pending.length) {
    const id = pending.pop()!
    if (nodeIds.has(id)) continue
    nodeIds.add(id)
    for (const edge of predecessors.get(id)!) {
      edgeIds.add(edge.id)
      pending.push(edge.from)
    }
  }
  return {
    ok: true,
    measure: reference.measure,
    durationSeconds,
    nodeIds: model.nodes.filter(node => nodeIds.has(node.id)).map(node => node.id),
    edgeIds: model.edges.filter(edge => edgeIds.has(edge.id)).map(edge => edge.id),
  }
}

/** A common capacity scale is a bottleneck calculation only for a single serial route. */
export function projectProcessBottleneck(
  model: ProcessModelV1, graphId: Id, observations: readonly MetricObservation[],
) {
  const graph = executionGraph(model, graphId)
  if (!graph.ok || graph.ordered.some(node => node.kind === 'gateway')) return undefined
  const tasks = graph.ordered.filter((node): node is Task => node.kind === 'task')
  if (tasks.length < 2) return undefined
  const byTask = taskObservations(tasks, observations.filter(observation => observation.measure === 'capacity'))
  let reference: KnownObservation | undefined
  const stages = []
  for (const task of tasks) {
    const values = byTask.get(task.id)
    const observation = values?.[0]
    if (!observation || values?.length !== 1 || !isKnown(observation) || observation.value < 0 ||
      observation.statistic !== 'point' || (reference && !compareProcessMetrics(reference, observation).comparable)
    ) return undefined
    reference = observation
    stages.push({ id: task.id, label: task.label, capacity: observation.value, required: 1 })
  }
  if (!reference) return undefined
  return { type: 'bottleneck' as const, title: '直列工程の処理能力', unit: reference.unit, stages }
}
