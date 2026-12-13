import { useState } from 'react'
import { projectProcessData } from '../projection'
import type { ElementRef, Id, ProcessModelV1, Touchpoint } from '../types'

export interface ProcessDataViewProps {
  model: ProcessModelV1
  graphId?: Id
  selection?: ElementRef
  onElementSelect?: (element: ElementRef) => void
}

const operations: Record<Touchpoint['operation'], string> = {
  create: 'Create', read: 'Read', update: 'Update', delete: 'Delete', none: 'None', unknown: 'Unknown',
}

export function ProcessDataView({ model, graphId = model.rootGraphId, selection, onElementSelect }: ProcessDataViewProps) {
  const [operation, setOperation] = useState('')
  const rows = projectProcessData(model, graphId)
  const filtered = rows.filter(row => !operation || row.touchpoint.operation === operation)
  const selectedData = selection?.kind === 'data' ? model.dataObjects.find(object => object.id === selection.id) : undefined

  function element(kind: ElementRef['kind'], id: Id, label: string) {
    return onElementSelect ? <button type="button" aria-pressed={selection?.kind === kind && selection.id === id}
      onClick={() => onElementSelect({ kind, id })}>{label}</button> : label
  }

  return <section aria-label="Data operations" className="md-process-data">
    <label>Operation <select value={operation} onChange={event => setOperation(event.target.value)}>
      <option value="">All operations</option>
      {Object.entries(operations).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {selectedData && <dl className="md-process-facts">
      <dt>Data object</dt><dd>{selectedData.label} ({selectedData.id})</dd>
      <dt>Kind</dt><dd>{selectedData.kind}</dd>
      <dt>Grain</dt><dd>{selectedData.grain ?? 'Unknown'}</dd>
      {selectedData.locator && <><dt>Locator</dt><dd>{selectedData.locator}</dd></>}
      {selectedData.detail && <><dt>Detail</dt><dd>{selectedData.detail}</dd></>}
    </dl>}
    {filtered.length ? <div className="md-process-table-scroll"><table>
      <caption>Data operations by activity</caption>
      <thead><tr><th scope="col">Activity</th><th scope="col">Operation</th><th scope="col">Data object</th></tr></thead>
      <tbody>{filtered.map(({ touchpoint, node, object }) => <tr key={touchpoint.id}
        data-selected={selection?.kind === 'node' && selection.id === node.id || selection?.kind === 'data' && selection.id === object?.id}>
        <td>{element('node', node.id, node.label)}</td>
        <td>{element('touchpoint', touchpoint.id, touchpoint.label ?? operations[touchpoint.operation])}
          {touchpoint.label && <> ({operations[touchpoint.operation]})</>}</td>
        <td>{object ? element('data', object.id, object.label) : touchpoint.operation === 'none' ? 'None' : 'Unknown'}</td>
      </tr>)}</tbody>
    </table></div> : <p>No data operations in this view.</p>}
  </section>
}
