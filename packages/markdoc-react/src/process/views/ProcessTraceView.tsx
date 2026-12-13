import { useMemo, useState } from 'react'
import { projectProcessTraces } from '../trace'
import type { ProcessTrace, ProcessTraceEvent } from '../trace'
import type { CaseTrace, ElementRef, EvidenceRef, Id, ProcessModelV1, ScopeRef, ViewOptions } from '../types'
import { ProcessDiagram } from './ProcessDiagram'

export type ProcessTraceViewProps = {
  model: ProcessModelV1
  traces: readonly CaseTrace[]
  alt: string
  graphId?: Id
  orientation?: ViewOptions['orientation']
  theme?: 'light' | 'dark'
  selection?: ElementRef | null
  /** A mapped event or observed edge may select a step and its graph together. */
  onElementSelect?: (element: ElementRef, graphId?: Id) => void
  onGraphChange?: (graphId: Id) => void
  onEvidenceSelect?: (ref: EvidenceRef, model: ScopeRef) => void
}

type CaseProps = Omit<ProcessTraceViewProps, 'traces'> & { trace: ProcessTrace }

function EventNavigation({ label, ids, events, onSelect }: {
  label: string
  ids: Id[]
  events: ReadonlyMap<Id, ProcessTraceEvent>
  onSelect: (event: ProcessTraceEvent) => void
}) {
  if (!ids.length) return <p>{label} · No order information</p>
  return (
    <label>
      {label}{' '}
      <select value="" onChange={event => {
        const target = events.get(event.currentTarget.value)
        if (target) onSelect(target)
      }}>
        <option value="">Choose an event</option>
        {ids.map(id => <option key={id} value={id}>{events.get(id)!.label} ({id})</option>)}
      </select>
    </label>
  )
}

function TraceCase({
  model, trace, alt, graphId, orientation, theme, selection, onElementSelect, onGraphChange, onEvidenceSelect,
}: CaseProps) {
  const [eventId, setEventId] = useState<Id>()
  const [localGraph, setLocalGraph] = useState<Id>()
  const [localSelection, setLocalSelection] = useState<ElementRef>()
  const events = useMemo(() => new Map(trace.groups.flatMap(group => group.events.map(event => [event.id, event]))), [trace])
  const active = eventId === undefined ? undefined : events.get(eventId)
  const shownGraph = (onGraphChange ? graphId ?? localGraph : localGraph ?? graphId) ?? model.rootGraphId
  const edges = model.edges.filter(edge => trace.highlightedEdgeIds?.includes(edge.id))
  const shownEdges = edges.filter(edge => edge.graphId === shownGraph)
  const activeRef = selection === undefined ? localSelection : selection
  const diagramSelection = activeRef && (!active || active.node) && (
    activeRef.kind === 'edge' && shownEdges.some(edge => edge.id === activeRef.id)
    || activeRef.kind === 'node' && [...events.values()].some(event => event.nodeId === activeRef.id)
  ) ? activeRef : undefined

  function changeGraph(id: Id) {
    setLocalGraph(id)
    onGraphChange?.(id)
  }

  function selectElement(element: ElementRef, graph?: Id) {
    if (graph !== undefined) setLocalGraph(graph)
    setLocalSelection(element)
    if (onElementSelect) onElementSelect(element, graph)
    else if (graph !== undefined) onGraphChange?.(graph)
  }

  function selectEvent(event: ProcessTraceEvent) {
    setEventId(event.id)
    if (event.node) {
      selectElement({ kind: 'node', id: event.node.id }, event.node.graphId)
    } else {
      setLocalSelection(undefined)
    }
  }

  return (
    <>
      <p>{trace.completeness === 'partial' ? 'Partial observation' : 'Observation declared complete'}</p>
      <label>
        Graph{' '}
        <select value={shownGraph} onChange={event => changeGraph(event.currentTarget.value)}>
          {model.graphs.map(graph => <option key={graph.id} value={graph.id}>{graph.label}</option>)}
        </select>
      </label>
      <ProcessDiagram
        model={model} alt={alt} graphId={shownGraph} orientation={orientation} theme={theme}
        selection={diagramSelection} highlightedEdgeIds={shownEdges.map(edge => edge.id)}
        onElementSelect={element => {
          selectElement(element)
          // Selecting a node shared by several events cannot determine which visit was observed.
          const matches = [...events.values()].filter(event => element.kind === 'node' && event.nodeId === element.id)
          if (matches.length === 1) setEventId(matches[0].id)
        }}
        onOpenSubprocess={changeGraph}
      />
      {trace.highlightedEdgeIds === undefined ? <p>No observed traversal set was supplied.</p> : edges.length ? (
        <details>
          <summary>Observed connections ({shownEdges.length} of {edges.length} shown)</summary>
          <ul>
            {edges.map(edge => (
              <li key={edge.id}>
                <button type="button" onClick={() => selectElement({ kind: 'edge', id: edge.id }, edge.graphId)}>
                  {edge.label} ({edge.id})
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : <p>The supplied traversal set is empty.</p>}
      <h3>Observed events</h3>
      {trace.groups.length === 0 && <p>No observed events were supplied.</p>}
      {trace.groups.some(group => group.events.length > 1 || group.at === undefined) && (
        <p>Events with equal or unknown times have an order only where a relationship was supplied.</p>
      )}
      {trace.groups.map(group => (
        <section key={group.at ?? 'unknown-time'}>
          <h4>{group.at === undefined ? 'Time unknown' : <time dateTime={group.at}>{group.at}</time>}</h4>
          <ul>
            {group.events.map(event => (
              <li key={event.id}>
                <button type="button" aria-pressed={active?.id === event.id} onClick={() => selectEvent(event)}>
                  {event.label} ({event.id})
                </button>
                {' · '}{event.node?.label ?? 'No matching process step'}
                {!!event.after?.length && <small> · Explicit predecessors {event.after.join(', ')}</small>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {active && (
        <section aria-label="Selected observed event">
          <h4>{active.label}</h4>
          <p>{active.at === undefined ? 'Time unknown' : <time dateTime={active.at}>{active.at}</time>}{' · '}{active.node?.label ?? 'No matching process step'}</p>
          <div>
            <EventNavigation label="Earlier event" ids={active.earlierIds} events={events} onSelect={selectEvent} />
            {' '}
            <EventNavigation label="Later event" ids={active.laterIds} events={events} onSelect={selectEvent} />
          </div>
          {active.evidence.length > 0 ? (
            <ul aria-label="Evidence">
              {active.evidence.map(ref => (
                <li key={ref.id}>
                  {onEvidenceSelect ? <button type="button" onClick={() => onEvidenceSelect(ref, trace.model)}>{ref.label}</button> : ref.label}
                  {' '}<code>{ref.id}</code> · {ref.status}
                  <small> ({ref.source.namespace}/{ref.source.id} @{ref.source.revision})</small>
                  {ref.summary && <p>{ref.summary}</p>}
                </li>
              ))}
            </ul>
          ) : <p>No evidence supplied.</p>}
        </section>
      )}
    </>
  )
}

export function ProcessTraceView({ model, traces, alt, ...props }: ProcessTraceViewProps) {
  const projected = useMemo(() => projectProcessTraces(model, traces), [model, traces])
  const [caseId, setCaseId] = useState<Id>()
  if (!projected.ok) return <p>{alt} · Trace unavailable.</p>
  const { model: validatedModel, traces: cases } = projected.spec
  const trace = cases.find(item => item.id === caseId) ?? cases[0]
  if (!trace) return <p>No observed cases were supplied.</p>

  return (
    <section className="md-process-trace" aria-label={alt}>
      <label>
        Observed case{' '}
        <select value={trace.id} onChange={event => setCaseId(event.currentTarget.value)}>
          {cases.map(item => <option key={item.id} value={item.id}>{item.caseLabel}</option>)}
        </select>
      </label>
      <TraceCase key={JSON.stringify([trace.model.namespace, trace.model.id, trace.model.revision, trace.id])} model={validatedModel} trace={trace} alt={alt} {...props} />
    </section>
  )
}
