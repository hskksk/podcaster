import { useState } from 'react'
import { projectProcessEvidence } from '../projection'
import type { ElementRef, EvidenceRef, EvidenceStatus, Id, ProcessModelV1, ScopeRef } from '../types'

export interface ProcessEvidenceViewProps {
  model: ProcessModelV1
  graphId?: Id
  selection?: ElementRef
  onElementSelect?: (element: ElementRef) => void
  onEvidenceSelect?: (ref: EvidenceRef, model: ScopeRef) => void
}

const statuses: Record<EvidenceStatus, string> = {
  supported: 'Supported', contradicted: 'Contradicted', untested: 'Untested',
  unavailable: 'Unavailable', stale: 'Stale',
}

export function ProcessEvidenceView({ model, graphId = model.rootGraphId, selection, onElementSelect, onEvidenceSelect }: ProcessEvidenceViewProps) {
  const [filter, setFilter] = useState('')
  const rows = projectProcessEvidence(model, graphId).filter(row => !filter ||
    (filter === 'missing' ? row.evidence.length === 0 : row.evidence.some(ref => ref.status === filter)))
  const selected = rows.find(row => row.element.kind === selection?.kind && row.element.id === selection.id)

  return <section aria-label="Evidence" className="md-process-evidence">
    <label>Evidence status <select value={filter} onChange={event => setFilter(event.target.value)}>
      <option value="">All statuses</option><option value="missing">Evidence not provided</option>
      {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {selected && <h4>Evidence for {selected.label}</h4>}
    {rows.length ? <div className="md-process-table-scroll"><table>
      <caption>Evidence by process element</caption>
      <thead><tr><th scope="col">Element</th><th scope="col">Confidence</th><th scope="col">References</th></tr></thead>
      <tbody>{rows.map(({ element, label, confidence, evidence, note }) => <tr key={`${element.kind}:${element.id}`}
        data-selected={selection?.kind === element.kind && selection.id === element.id}>
        <td>{onElementSelect ? <button type="button" onClick={() => onElementSelect(element)}>{label}</button> : label}
          <div>{element.kind} · {element.id}</div></td>
        <td>{confidence}{note && <div>{note}</div>}</td>
        <td>{evidence.length ? <ul>{evidence.map(ref => <li key={ref.id}>
          {onEvidenceSelect ? <button type="button" onClick={() => onEvidenceSelect(ref, model.identity)}>{ref.label}</button> : ref.label}
          {' · '}{statuses[ref.status]} · {ref.id} · {ref.source.namespace}/{ref.source.id} @{ref.source.revision}
          {ref.summary && <div>{ref.summary}</div>}
        </li>)}</ul> : 'Evidence not provided'}</td>
      </tr>)}</tbody>
    </table></div> : <p>No elements match the evidence filter.</p>}
  </section>
}
