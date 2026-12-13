import { useId, useState } from 'react'
import { Tab, Tabs } from '../components/Tabs'
import { getAvailableProcessViews, getProcessElement, projectProcessData, projectProcessEvidence } from './projection'
import type { ElementRef, EvidenceRef, Id, ProcessDocumentV1, ScopeRef, ViewOptions } from './types'
import { ProcessAnalysisView } from './views/ProcessAnalysisView'
import { ProcessDataView } from './views/ProcessDataView'
import { ProcessDiagram } from './views/ProcessDiagram'
import { ProcessEvidenceView } from './views/ProcessEvidenceView'
import { ProcessDiffView } from './views/ProcessDiffView'
import { ProcessTraceView } from './views/ProcessTraceView'

export type ProcessSelection = { side: 'current' | 'baseline'; element: ElementRef }
export interface ProcessViewState {
  view: ViewOptions['initial']
  graphId: Id
  selection?: ProcessSelection
  expanded?: Id[]
  orientation?: ViewOptions['orientation']
  highlightedEdgeIds?: Id[]
}

export interface ProcessViewProps {
  document: ProcessDocumentV1
  alt: string
  theme?: 'light' | 'dark'
  state?: ProcessViewState
  defaultState?: Partial<ProcessViewState>
  onStateChange?: (state: ProcessViewState) => void
  onEvidenceSelect?: (ref: EvidenceRef, model: ScopeRef) => void
  onElementSelect?: (selection: ProcessSelection) => void
}

const viewLabels: Record<ViewOptions['initial'], string> = {
  process: 'Process', data: 'Data', evidence: 'Evidence', analysis: 'Analysis', diff: 'Changes', trace: 'Trace',
}

export function ProcessView({ document, alt, theme, state, defaultState, onStateChange, onEvidenceSelect, onElementSelect }: ProcessViewProps) {
  const { model, view } = document
  const [local, setLocal] = useState<ProcessViewState>(() => ({
    view: view?.initial ?? 'process',
    graphId: view?.graphId ?? model.rootGraphId,
    orientation: view?.orientation ?? 'top-down',
    ...defaultState,
  }))
  const [zoom, setZoom] = useState(1)
  const [path, setPath] = useState<{ graphId: Id; ids: Id[] }>()
  const pathId = useId()
  const requested = state ?? local
  const graphId = model.graphs.some(graph => graph.id === requested.graphId) ? requested.graphId : model.rootGraphId
  const available = getAvailableProcessViews(document)
  const active = available.includes(requested.view) ? requested.view : 'process'
  const currentSelection = requested.selection?.side === 'current' ? requested.selection.element : undefined
  const selectionModel = requested.selection?.side === 'baseline' ? document.comparison?.baseline : model
  const selected = requested.selection && selectionModel && getProcessElement(selectionModel, requested.selection.element)
  const graphEdges = model.edges.filter(edge => edge.graphId === graphId)
  const selectedPath = path?.graphId === graphId ? path.ids : []
  const lastEdge = graphEdges.find(edge => edge.id === selectedPath.at(-1))
  const nextEdges = graphEdges.filter(edge => edge.kind === 'sequence' && (!lastEdge || edge.from === lastEdge.to))
  const dataRows = projectProcessData(model, graphId)
  const evidenceRows = projectProcessEvidence(model, graphId)
  const selectedData = currentSelection?.kind === 'node' ? dataRows.filter(row => row.node.id === currentSelection.id) : []
  const selectedEvidence = evidenceRows.find(row => row.element.id === currentSelection?.id && row.element.kind === currentSelection.kind)
  const pathHighlight = selectedPath.length ? selectedPath : requested.highlightedEdgeIds
  const edgeIds = new Set(graphEdges.map(edge => edge.id))
  const highlighted = pathHighlight?.filter(id => edgeIds.has(id))
  const related = currentSelection?.kind === 'data' ? dataRows
    .filter(row => row.object?.id === currentSelection.id)
    .map(row => ({ kind: 'node' as const, id: row.node.id })) : undefined
  const parents = new Map(model.nodes.flatMap(node => node.kind === 'subprocess' ? [[node.childGraphId, node.graphId] as const] : []))
  const parent = parents.get(graphId)
  const graph = model.graphs.find(item => item.id === graphId)

  function update(changes: Partial<ProcessViewState>) {
    const next = { ...requested, graphId, view: active, ...changes }
    if (state === undefined) setLocal(next)
    onStateChange?.(next)
  }

  function select(selection: ProcessSelection, selectedGraphId?: Id) {
    update({ selection, graphId: selectedGraphId ?? graphId })
    onElementSelect?.(selection)
  }

  function selectElement(element: ElementRef, selectedGraphId?: Id) {
    select({ side: 'current', element }, selectedGraphId)
  }

  function openGraph(id: Id) {
    setPath(undefined)
    update({ graphId: id, expanded: id === parent ? requested.expanded?.filter(item => item !== graphId) :
      [...new Set([...(requested.expanded ?? []), id])] })
  }

  function appendEdge(id: Id) {
    if (id && selectedPath.length < 100 && nextEdges.some(edge => edge.id === id)) {
      setPath({ graphId, ids: [...selectedPath, id] })
    }
  }

  return <section className="md-process-view" data-theme={theme} aria-label={model.title}>
    <div className="md-process-controls">
      {parent && <button type="button" onClick={() => openGraph(parent)}>Back to {model.graphs.find(item => item.id === parent)?.label ?? parent}</button>}
      {graph && <span>{graph.label}</span>}
      <label>Direction <select value={requested.orientation ?? 'top-down'} onChange={event =>
        update({ orientation: event.target.value === 'left-right' ? 'left-right' : 'top-down' })}>
        <option value="top-down">Top to bottom</option><option value="left-right">Left to right</option>
      </select></label>
      {(active === 'process' || active === 'analysis') && <label>Zoom <select value={zoom} onChange={event => setZoom(Number(event.target.value))}>
        <option value={0.75}>75%</option><option value={1}>100%</option><option value={1.25}>125%</option>
        <option value={1.5}>150%</option><option value={2}>200%</option>
      </select></label>}
    </div>
    {active !== requested.view && <p role="status">{viewLabels[requested.view]} is unavailable for this document. Showing the process.</p>}
    <Tabs activeIndex={available.indexOf(active)} onActiveIndexChange={index => update({ view: available[index] })}>
      {available.map(id => <Tab key={id} label={viewLabels[id]}>
        {id === 'process' && <>
          <ProcessDiagram model={model} alt={alt} theme={theme} graphId={graphId} orientation={requested.orientation}
            zoom={zoom} selection={currentSelection} highlightedEdgeIds={highlighted} emphasizedElements={related} onElementSelect={selectElement} onOpenSubprocess={openGraph} />
          {graphEdges.some(edge => edge.kind === 'sequence') && <details className="md-process-path">
            <summary>Highlight a sequence</summary>
            <label htmlFor={pathId}>Add a sequence edge</label>{' '}
            <select id={pathId} value="" disabled={!nextEdges.length || selectedPath.length >= 100} onChange={event => appendEdge(event.target.value)}>
              <option value="">Choose an edge</option>
              {nextEdges.map(edge => <option key={edge.id} value={edge.id}>{edge.label} ({edge.from} → {edge.to})</option>)}
            </select>
            {selectedPath.length > 0 && <>
              <ol>{selectedPath.map((id, index) => <li key={index}>{graphEdges.find(edge => edge.id === id)?.label ?? id}</li>)}</ol>
              <button type="button" onClick={() => setPath(undefined)}>Clear sequence</button>
            </>}
          </details>}
          {selectedData.length > 0 && view?.showData !== false && <ul className="md-process-data-chips" aria-label="Activity data operations">
            {selectedData.map(({ touchpoint, object }) => <li key={touchpoint.id}>
              <button type="button" onClick={() => selectElement(object ? { kind: 'data', id: object.id } : { kind: 'touchpoint', id: touchpoint.id })}>
                {touchpoint.operation} · {object?.label ?? (touchpoint.operation === 'none' ? 'None' : 'Unknown')}
              </button>
            </li>)}
          </ul>}
          {selectedEvidence && view?.showConfidence && <p>Confidence {selectedEvidence.confidence} · {selectedEvidence.evidence.length} evidence references</p>}
        </>}
        {id === 'data' && <ProcessDataView model={model} graphId={graphId} selection={currentSelection} onElementSelect={selectElement} />}
        {id === 'analysis' && document.metrics && <ProcessAnalysisView model={model} metrics={document.metrics}
          alt={alt} graphId={graphId} orientation={requested.orientation} theme={theme} zoom={zoom}
          selectedElement={currentSelection} onElementSelect={selectElement} onOpenSubprocess={openGraph} />}
        {id === 'diff' && document.comparison && <ProcessDiffView model={model} comparison={document.comparison}
          alt={alt} graphId={graphId} orientation={requested.orientation} theme={theme} selection={requested.selection ?? null}
          onElementSelect={select} onEvidenceSelect={onEvidenceSelect} />}
        {id === 'trace' && document.traces && <ProcessTraceView model={model} traces={document.traces}
          alt={alt} graphId={graphId} orientation={requested.orientation} theme={theme} selection={currentSelection ?? null}
          onElementSelect={selectElement} onGraphChange={openGraph} onEvidenceSelect={onEvidenceSelect} />}
        {id === 'evidence' && <ProcessEvidenceView model={model} graphId={graphId} selection={currentSelection}
          onElementSelect={selectElement} onEvidenceSelect={onEvidenceSelect} />}
      </Tab>)}
    </Tabs>
    {requested.selection && <aside className="md-process-selection" aria-label="Selected element">
      <strong>{selected?.label ?? requested.selection.element.id}</strong>{' '}
      <span>{requested.selection.element.kind} · {requested.selection.element.id} · {requested.selection.side}</span>{' '}
      <button type="button" onClick={() => update({ selection: undefined })}>Clear selection</button>
      {selected && 'detail' in selected && selected.detail && <p>{selected.detail}</p>}
      {selected && 'statement' in selected && <p>{selected.statement}</p>}
      {selected && 'graphId' in selected && selected.graphId !== graphId &&
        <button type="button" onClick={() => openGraph(selected.graphId)}>Show selected graph</button>}
    </aside>}
  </section>
}
