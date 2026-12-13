import type {
  Comparison, ElementRef, EvidenceRef, Id, Named, ProcessModelV1, ProcessResult, Touchpoint,
} from './types'
import { validateProcessDocument } from './validate'

type Side = 'baseline' | 'current'
type Element = Named | Touchpoint
type FieldValue = string | boolean | Id[] | EvidenceRef[]
type Fields = Partial<Record<string, FieldValue>>

export type ProcessDiffElement = {
  ref: ElementRef
  label: string
  graphId?: Id
  evidence: EvidenceRef[]
}

export type ProcessDiffField = {
  name: string
  before?: FieldValue
  after?: FieldValue
}

export type ProcessDiffRow =
  | { kind: 'added'; after: ProcessDiffElement }
  | { kind: 'removed'; before: ProcessDiffElement }
  | { kind: 'changed' | 'unchanged'; before: ProcessDiffElement; after: ProcessDiffElement; fields: ProcessDiffField[] }

export type ProcessDiffEvidence =
  | { kind: 'added'; after: EvidenceRef }
  | { kind: 'removed'; before: EvidenceRef }
  | { kind: 'changed'; before: EvidenceRef; after: EvidenceRef }

export type ProcessDiff = {
  current: ProcessModelV1
  baseline: ProcessModelV1
  mode: Comparison['mode']
  note?: string
  rows: ProcessDiffRow[]
  metadata: ProcessDiffField[]
  evidence: ProcessDiffEvidence[]
}

type ModelIndex = {
  elements: Map<string, { element: Element; ref: ElementRef }>
  nodes: Map<Id, ProcessModelV1['nodes'][number]>
  evidence: Map<Id, EvidenceRef>
}

function elementKey(ref: ElementRef) {
  return `${ref.kind}:${ref.id}`
}

function indexModel(model: ProcessModelV1): ModelIndex {
  const groups: Record<ElementRef['kind'], Element[]> = {
    participant: model.participants,
    lane: model.lanes,
    graph: model.graphs,
    node: model.nodes,
    edge: model.edges,
    data: model.dataObjects,
    touchpoint: model.touchpoints,
    rule: model.rules,
  }
  const elements: ModelIndex['elements'] = new Map()
  for (const kind of Object.keys(groups) as ElementRef['kind'][]) {
    for (const element of groups[kind]) {
      const ref = { kind, id: element.id }
      elements.set(elementKey(ref), { ref, element })
    }
  }
  return {
    elements,
    nodes: new Map(model.nodes.map(node => [node.id, node])),
    evidence: new Map(model.evidence.map(evidence => [evidence.id, evidence])),
  }
}

function describeElement(index: ModelIndex, { ref, element }: { ref: ElementRef; element: Element }): ProcessDiffElement {
  const graphId = 'graphId' in element && typeof element.graphId === 'string' ? element.graphId
    : ref.kind === 'graph' ? ref.id
    : 'nodeId' in element ? index.nodes.get(element.nodeId)?.graphId
    : undefined
  return {
    ref,
    label: element.label ?? ('operation' in element ? element.operation : element.id),
    ...(graphId === undefined ? {} : { graphId }),
    evidence: (element.annotation?.evidenceIds ?? []).map(id => index.evidence.get(id)!),
  }
}

function semanticFields(element: Element, evidence: EvidenceRef[]): Fields {
  const { id: _id, annotation, ...fields } = element
  return {
    ...fields,
    ...(annotation && {
      confidence: annotation.confidence,
      ...('note' in annotation && { 'annotation.note': annotation.note }),
      evidence: [...evidence].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    }),
  }
}

function canonical(value: unknown): string | undefined {
  return JSON.stringify(value, (_name, item: unknown) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return item
    return Object.fromEntries(Object.entries(item).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
  })
}

const referenceKind: Record<string, ElementRef['kind']> = {
  participantId: 'participant',
  rootGraphId: 'graph',
  graphId: 'graph',
  childGraphId: 'graph',
  laneId: 'lane',
  nodeId: 'node',
  attachedTo: 'node',
  pairId: 'node',
  from: 'node',
  to: 'node',
  dataId: 'data',
  subjectIds: 'node',
  ruleIds: 'rule',
}

/** Explicit mappings take priority, including over an available same-ID match. */
function matchElements(baseline: ModelIndex, current: ModelIndex, comparison: Comparison, sameModel: boolean) {
  const pairs = new Map<string, string>()
  const claimed = new Set<string>()
  for (const { before, after } of comparison.mappings ?? []) {
    const afterKey = elementKey(after)
    pairs.set(elementKey(before), afterKey)
    claimed.add(afterKey)
  }
  if (sameModel) {
    for (const key of baseline.elements.keys()) {
      if (!pairs.has(key) && !claimed.has(key) && current.elements.has(key)) {
        pairs.set(key, key)
        claimed.add(key)
      }
    }
  }
  return { pairs, claimed }
}

function compareFields(before: Fields, after: Fields, pairs: ReadonlyMap<string, string>, sameModel: boolean) {
  const fields: ProcessDiffField[] = []
  function normalize(name: string, value: unknown, side: Side): unknown {
    const kind = referenceKind[name]
    if (!kind) return value
    function normalizeId(id: unknown) {
      if (typeof id !== 'string') return id
      const key = elementKey({ kind, id })
      if (side === 'current') return ['current', key]
      const matched = pairs.get(key)
      return matched === undefined ? ['baseline', key] : ['current', matched]
    }
    if (Array.isArray(value)) return value.map(normalizeId).map(canonical).sort()
    return normalizeId(value)
  }
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const left = before[name]
    const right = after[name]
    const changed = canonical(normalize(name, left, 'baseline')) !== canonical(normalize(name, right, 'current'))
    // Equal local evidence IDs across different models cannot establish correspondence.
    const separateEvidence = name === 'evidence' && !sameModel && Array.isArray(left) && left.length > 0
    if (changed || separateEvidence) {
      fields.push({ name, ...(left !== undefined && { before: left }), ...(right !== undefined && { after: right }) })
    }
  }
  return fields
}

function compareEvidence(before: ModelIndex, after: ModelIndex, sameModel: boolean) {
  const changes: ProcessDiffEvidence[] = []
  for (const [id, evidence] of before.evidence) {
    const current = sameModel ? after.evidence.get(id) : undefined
    if (!current) changes.push({ kind: 'removed', before: evidence })
    else if (canonical(evidence) !== canonical(current)) changes.push({ kind: 'changed', before: evidence, after: current })
  }
  for (const [id, evidence] of after.evidence) {
    if (!sameModel || !before.evidence.has(id)) changes.push({ kind: 'added', after: evidence })
  }
  return changes
}

function modelFields(model: ProcessModelV1): Fields {
  return {
    title: model.title,
    caption: model.caption,
    basis: model.basis,
    rootGraphId: model.rootGraphId,
    'scope.description': model.scope.description,
    'scope.population': model.scope.population,
    'scope.asOf': model.scope.asOf,
  }
}

/** Compare semantic fields in validated models, ignoring positional layout and author array order. */
export function diffProcessModels(model: ProcessModelV1, comparison: Comparison): ProcessResult<ProcessDiff> {
  const validated = validateProcessDocument({ model, comparison })
  if (!validated.ok) return validated
  const current = validated.spec.model
  const checked = validated.spec.comparison!
  const baseline = checked.baseline
  const sameModel = baseline.identity.namespace === current.identity.namespace && baseline.identity.id === current.identity.id
  const beforeIndex = indexModel(baseline)
  const afterIndex = indexModel(current)
  const { pairs, claimed } = matchElements(beforeIndex, afterIndex, checked, sameModel)
  const rows: ProcessDiffRow[] = []
  for (const [key, entry] of beforeIndex.elements) {
    const before = describeElement(beforeIndex, entry)
    const currentKey = pairs.get(key)
    if (currentKey === undefined) {
      rows.push({ kind: 'removed', before })
      continue
    }
    const next = afterIndex.elements.get(currentKey)!
    const after = describeElement(afterIndex, next)
    const fields = compareFields(semanticFields(entry.element, before.evidence), semanticFields(next.element, after.evidence), pairs, sameModel)
    rows.push({ kind: fields.length ? 'changed' : 'unchanged', before, after, fields })
  }
  for (const [key, entry] of afterIndex.elements) {
    if (!claimed.has(key)) rows.push({ kind: 'added', after: describeElement(afterIndex, entry) })
  }
  return {
    ok: true,
    warnings: validated.warnings,
    spec: {
      current,
      baseline,
      mode: checked.mode,
      ...(checked.note !== undefined && { note: checked.note }),
      rows,
      metadata: compareFields(modelFields(baseline), modelFields(current), pairs, sameModel),
      evidence: compareEvidence(beforeIndex, afterIndex, sameModel),
    },
  }
}
