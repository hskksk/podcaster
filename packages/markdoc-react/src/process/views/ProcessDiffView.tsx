import { useMemo, useState } from 'react'
import { diffProcessModels } from '../diff'
import type { ProcessDiff, ProcessDiffElement, ProcessDiffField, ProcessDiffRow } from '../diff'
import type { Comparison, ElementRef, EvidenceRef, Id, ProcessModelV1, ScopeRef, ViewOptions } from '../types'
import { ProcessDiagram } from './ProcessDiagram'

type DiffSide = 'baseline' | 'current'

export type ProcessDiffSelection = { side: DiffSide; element: ElementRef }

export type ProcessDiffViewProps = {
  model: ProcessModelV1
  comparison: Comparison
  alt: string
  graphId?: Id
  orientation?: ViewOptions['orientation']
  theme?: 'light' | 'dark'
  selection?: ProcessDiffSelection | null
  /** The selection and its current-side graph can be applied in the same state update. */
  onElementSelect?: (selection: ProcessDiffSelection, currentGraphId?: Id) => void
  onEvidenceSelect?: (ref: EvidenceRef, model: ScopeRef) => void
}

const changeLabel = { added: '+ Added', removed: '− Removed', changed: 'Changed', unchanged: 'Unchanged' }
const sideLabel = { baseline: 'Baseline', current: 'Current' }
const elementLabel: Record<ElementRef['kind'], string> = {
  participant: 'Participant', lane: 'Lane', graph: 'Graph', node: 'Step', edge: 'Connection',
  data: 'Data', touchpoint: 'Data operation', rule: 'Rule',
}
const fieldLabel: Record<string, string> = {
  title: 'Title', caption: 'Caption', basis: 'Basis', label: 'Label', detail: 'Detail', kind: 'Type',
  rootGraphId: 'Root graph', graphId: 'Graph', laneId: 'Lane', participantId: 'Participant',
  execution: 'Execution', purpose: 'Purpose', ruleIds: 'Rules', statement: 'Rule statement', subjectIds: 'Subjects',
  from: 'From', to: 'To', condition: 'Condition', default: 'Default branch',
  phase: 'Event phase', trigger: 'Trigger', attachedTo: 'Attachment', interrupting: 'Interrupts the step',
  gateway: 'Gateway', direction: 'Split or join', pairId: 'Paired gateway', childGraphId: 'Subprocess graph',
  nodeId: 'Step', operation: 'Operation', dataId: 'Data object', locator: 'Locator', grain: 'Grain',
  completeness: 'Completeness', confidence: 'Confidence', evidence: 'Evidence', 'annotation.note': 'Annotation note',
  'scope.description': 'Scope', 'scope.population': 'Population', 'scope.asOf': 'As of',
}

function selectedOn(row: ProcessDiffRow, side: DiffSide): ProcessDiffElement | undefined {
  if (side === 'baseline') return 'before' in row ? row.before : undefined
  return 'after' in row ? row.after : undefined
}

function displayedField(value: ProcessDiffField['before']) {
  if (value === undefined) return 'Unspecified'
  if (Array.isArray(value)) {
    if (!value.length) return 'None'
    return value.map(item => typeof item === 'string' ? item : `${item.label} (${item.id}, ${item.status})`).join(', ')
  }
  return typeof value === 'boolean' ? value ? 'Yes' : 'No' : value
}

function FieldsTable({ fields, caption }: { fields: ProcessDiffField[]; caption: string }) {
  return (
    <div className="md-process-table-scroll">
      <table>
        <caption>{caption}</caption>
        <thead><tr><th scope="col">Field</th><th scope="col">Baseline</th><th scope="col">Current</th></tr></thead>
        <tbody>
          {fields.map(({ name, before, after }) => (
            <tr key={name}>
              <th scope="row">{fieldLabel[name] ?? name}</th>
              <td>{displayedField(before)}</td>
              <td>{displayedField(after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EvidenceEntry({ refValue, model, onSelect }: {
  refValue: EvidenceRef
  model: ScopeRef
  onSelect?: ProcessDiffViewProps['onEvidenceSelect']
}) {
  return (
    <>
      {onSelect ? <button type="button" onClick={() => onSelect(refValue, model)}>{refValue.label}</button> : refValue.label}
      {' '}<code>{refValue.id}</code> · {refValue.status}
      <small> ({refValue.source.namespace}/{refValue.source.id} @{refValue.source.revision})</small>
      {refValue.summary && <p>{refValue.summary}</p>}
    </>
  )
}

function selectFromRow(row: ProcessDiffRow): ProcessDiffSelection {
  return row.kind === 'removed' ? { side: 'baseline', element: row.before.ref } : { side: 'current', element: row.after.ref }
}

function counterpartGraph(diff: ProcessDiff, side: DiffSide, graphId: Id) {
  const opposite = side === 'current' ? 'baseline' : 'current'
  const pair = diff.rows.find(row => {
    const ref = selectedOn(row, side)?.ref
    return ref?.kind === 'graph' && ref.id === graphId
  })
  return pair && selectedOn(pair, opposite)?.ref.id
}

function ModelScope({ model }: { model: ProcessModelV1 }) {
  const { identity, scope } = model
  return (
    <>
      <p>{model.title} · <code>{identity.namespace}/{identity.id} @{identity.revision}</code> · {model.basis}</p>
      <p>{scope.description}</p>
      {scope.population && <p>Population · {scope.population}</p>}
      {scope.asOf && <p>As of · {scope.asOf}</p>}
    </>
  )
}

function comparisonDiagramModel(diff: ProcessDiff): ProcessModelV1 {
  const order = new Map(diff.rows.flatMap((row, index) =>
    'after' in row ? [[`${row.after.ref.kind}:${row.after.ref.id}`, index] as const] : [],
  ))
  function aligned<T extends { id: Id }>(items: T[], kind: ElementRef['kind']) {
    return [...items].sort((a, b) => order.get(`${kind}:${a.id}`)! - order.get(`${kind}:${b.id}`)!)
  }
  return {
    ...diff.current,
    participants: aligned(diff.current.participants, 'participant'),
    lanes: aligned(diff.current.lanes, 'lane'),
    nodes: aligned(diff.current.nodes, 'node'),
    edges: aligned(diff.current.edges, 'edge'),
  }
}

export function ProcessDiffView({
  model, comparison, alt, graphId, orientation, theme, selection, onElementSelect, onEvidenceSelect,
}: ProcessDiffViewProps) {
  const projected = useMemo(() => diffProcessModels(model, comparison), [model, comparison])
  const [localSelection, setLocalSelection] = useState<ProcessDiffSelection | null>(null)
  const currentDiagram = useMemo(() => projected.ok ? comparisonDiagramModel(projected.spec) : model, [projected, model])
  if (!projected.ok) return <p>{alt} · Comparison unavailable.</p>

  const diff = projected.spec
  const active = selection === undefined ? localSelection : selection
  const activeRow = active && diff.rows.find(row => {
    const ref = selectedOn(row, active.side)?.ref
    return ref?.kind === active.element.kind && ref.id === active.element.id
  })
  const before = activeRow && selectedOn(activeRow, 'baseline')
  const after = activeRow && selectedOn(activeRow, 'current')
  const selectedCurrentGraph = after?.graphId ?? (before?.graphId && counterpartGraph(diff, 'baseline', before.graphId))
  const currentGraph = (selection === undefined ? selectedCurrentGraph ?? graphId : graphId ?? selectedCurrentGraph) ?? diff.current.rootGraphId
  const selectedBaselineGraph = selectedCurrentGraph === undefined || selectedCurrentGraph === currentGraph ? before?.graphId : undefined
  const baselineGraph = selectedBaselineGraph ?? counterpartGraph(diff, 'current', currentGraph) ?? diff.baseline.rootGraphId
  const changes = diff.rows.filter(row => row.kind !== 'unchanged')

  function select(next: ProcessDiffSelection) {
    if (selection === undefined) setLocalSelection(next)
    const row = diff.rows.find(item => {
      const ref = selectedOn(item, next.side)?.ref
      return ref?.kind === next.element.kind && ref.id === next.element.id
    })
    const beforeGraph = row && selectedOn(row, 'baseline')?.graphId
    const afterGraph = row && selectedOn(row, 'current')?.graphId
    onElementSelect?.(next, afterGraph ?? (beforeGraph && counterpartGraph(diff, 'baseline', beforeGraph)))
  }

  return (
    <section className="md-process-diff" aria-label={alt}>
      <p>{diff.mode === 'revision' ? 'Revision comparison' : 'As-is and to-be comparison'}{diff.note && ` · ${diff.note}`}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(22rem, 100%), 1fr))', gap: '1rem' }}>
        {(['baseline', 'current'] as const).map(side => {
          const target = side === 'baseline' ? diff.baseline : currentDiagram
          const selected = side === 'baseline' ? before : after
          const shownGraph = side === 'baseline' ? baselineGraph : currentGraph
          const emphasized = changes.flatMap(row => {
            const item = selectedOn(row, side)
            return item ? [item.ref] : []
          })
          function openGraph(id: Id) { select({ side, element: { kind: 'graph', id } }) }
          return (
            <section key={side} aria-label={sideLabel[side]} style={{ minWidth: 0 }}>
              <h3>{sideLabel[side]}</h3>
              <ModelScope model={target} />
              <label>
                Graph{' '}
                <select aria-label={`${sideLabel[side]} graph`} value={shownGraph} onChange={event => openGraph(event.currentTarget.value)}>
                  {target.graphs.map(graph => <option key={graph.id} value={graph.id}>{graph.label}</option>)}
                </select>
              </label>
              <ProcessDiagram
                model={target} alt={`${sideLabel[side]} · ${alt}`} graphId={shownGraph} orientation={orientation} theme={theme}
                selection={selected?.ref} emphasizedElements={emphasized} onElementSelect={element => select({ side, element })}
                onOpenSubprocess={openGraph}
              />
              {activeRow && (selected
                ? <p>Selected · {selected.label} <code>{selected.ref.id}</code></p>
                : <p>No corresponding element</p>)}
            </section>
          )
        })}
      </div>
      {diff.metadata.length > 0 && <FieldsTable fields={diff.metadata} caption="Model and observation scope changes" />}
      <h3>Element changes</h3>
      {changes.length ? (
        <ul>
          {changes.map(row => {
            const next = selectFromRow(row)
            const primary = selectedOn(row, next.side)!
            return (
              <li key={`${next.side}.${next.element.kind}.${next.element.id}`}>
                <button type="button" aria-pressed={activeRow === row} onClick={() => select(next)}>
                  {changeLabel[row.kind]} · {elementLabel[primary.ref.kind]} · {primary.label} ({primary.ref.id})
                </button>
              </li>
            )
          })}
        </ul>
      ) : <p>No element changes.</p>}
      {activeRow && (
        <div>
          {activeRow.kind === 'changed' && <FieldsTable fields={activeRow.fields} caption="Selected element changes" />}
          {(['baseline', 'current'] as const).map(side => {
            const item = selectedOn(activeRow, side)
            if (!item) return null
            return (
              <section key={side} aria-label={`${sideLabel[side]} element evidence`}>
                <h4>{sideLabel[side]} evidence</h4>
                {item.evidence.length > 0 ? (
                  <ul>{item.evidence.map(ref => <li key={ref.id}><EvidenceEntry refValue={ref} model={diff[side].identity} onSelect={onEvidenceSelect} /></li>)}</ul>
                ) : <p>No evidence supplied.</p>}
              </section>
            )
          })}
        </div>
      )}
      {diff.evidence.length > 0 && (
        <details>
          <summary>Evidence changes ({diff.evidence.length})</summary>
          <ul>
            {diff.evidence.map(row => (
              <li key={`${row.kind}.${'before' in row ? row.before.id : row.after.id}`}>
                {changeLabel[row.kind]}
                <ul>
                  {'before' in row && <li>Baseline <EvidenceEntry refValue={row.before} model={diff.baseline.identity} onSelect={onEvidenceSelect} /></li>}
                  {'after' in row && <li>Current <EvidenceEntry refValue={row.after} model={diff.current.identity} onSelect={onEvidenceSelect} /></li>}
                </ul>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
