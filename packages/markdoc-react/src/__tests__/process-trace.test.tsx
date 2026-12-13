import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import { projectProcessTrace, projectProcessTraces } from '../process/trace'
import type { CaseTrace, ProcessModelV1 } from '../process/types'
import { ProcessTraceView } from '../process/views/ProcessTraceView'

vi.mock('../process/views/ProcessDiagram', () => ({
  ProcessDiagram: ({ alt, highlightedEdgeIds }: { alt: string; highlightedEdgeIds: string[] }) => (
    <output aria-label={alt}>{highlightedEdgeIds.join(',')}</output>
  ),
}))

function sample() {
  const model = structuredClone(fixture.model) as ProcessModelV1
  const trace: CaseTrace = {
    id: 'sample',
    model: model.identity,
    caseLabel: 'Observed order',
    completeness: 'partial',
    events: [
      { id: 'late', nodeId: 'verify', at: '2026-01-01T12:00:00Z', label: 'Verification', evidenceIds: ['ev1'] },
      { id: 'early', nodeId: 'submit', at: '2026-01-01T11:59:59Z', label: 'Received', evidenceIds: [] },
      { id: 'same', at: '2026-01-01T13:00:00+01:00', label: 'Imported', evidenceIds: [] },
      { id: 'unknown', label: 'Undated event', after: ['early'], evidenceIds: [] },
      { id: 'unrelated', label: 'Unrelated event', evidenceIds: [] },
    ],
    traversedEdgeIds: ['e3', 'e3'],
  }
  return { model, trace }
}

describe('process trace', () => {
  it('keeps tied and missing times partially ordered and only marks listed edges', () => {
    const { model, trace } = sample()
    const result = projectProcessTrace(model, trace)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.groups.map(group => group.events.map(event => event.id))).toEqual([['early'], ['late', 'same'], ['unknown', 'unrelated']])
    const events = result.spec.groups.flatMap(group => group.events)
    expect(events.find(event => event.id === 'late')).toMatchObject({ earlierIds: ['early'], laterIds: [] })
    expect(events.find(event => event.id === 'same')).toMatchObject({ earlierIds: ['early'], laterIds: [] })
    expect(events.find(event => event.id === 'unknown')).toMatchObject({ earlierIds: ['early'], laterIds: [] })
    expect(events.find(event => event.id === 'unrelated')).toMatchObject({ earlierIds: [], laterIds: [] })
    expect(events.find(event => event.id === 'same')).not.toHaveProperty('node')
    expect(result.spec.highlightedEdgeIds).toEqual(['e3'])
  })

  it('preserves exact fractional time and explicit order within a time group', () => {
    const { model, trace } = sample()
    trace.events = [
      { id: 'c', at: '2026-01-01T11:00:00.1003Z', label: 'C', evidenceIds: [] },
      { id: 'b', at: '2026-01-01T10:00:00.10010-01:00', after: ['a'], label: 'B', evidenceIds: [] },
      { id: 'a', at: '2026-01-01T11:00:00.1001Z', label: 'A', evidenceIds: [] },
    ]
    const result = projectProcessTrace(model, trace)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.groups.map(group => group.events.map(event => event.id))).toEqual([['b', 'a'], ['c']])
    expect(result.spec.groups[0].events[0].earlierIds).toEqual(['a'])
    expect(result.spec.groups[0].events[1].earlierIds).toEqual([])
  })

  it('rejects cross-revision and case references and contradictions through unknown times', () => {
    const { model, trace } = sample()
    expect(projectProcessTrace(model, { ...trace, model: { ...model.identity, revision: 'other' } })).toMatchObject({ ok: false, issues: expect.arrayContaining([expect.objectContaining({ code: 'revision' })]) })
    expect(projectProcessTraces(model, [trace, { ...trace, id: 'another', events: [{ id: 'different', label: 'Different', after: ['early'], evidenceIds: [] }] }])).toMatchObject({ ok: false, issues: expect.arrayContaining([expect.objectContaining({ code: 'reference' })]) })
    trace.events.find(event => event.id === 'unknown')!.after = ['late']
    trace.events.find(event => event.id === 'early')!.after = ['unknown']
    expect(projectProcessTrace(model, trace)).toMatchObject({ ok: false, issues: [expect.objectContaining({ code: 'order' })] })
  })

  it('switches cases and clears event focus and traversal highlights', () => {
    const { model, trace } = sample()
    const other: CaseTrace = {
      id: 'other', model: model.identity, caseLabel: 'Other order', completeness: 'partial',
      events: [{ id: 'first', label: 'New case', evidenceIds: [] }],
    }
    const onEvidenceSelect = vi.fn()
    render(<ProcessTraceView model={model} traces={[trace, other]} alt="trace diagram" onEvidenceSelect={onEvidenceSelect} />)
    expect(screen.getByLabelText('trace diagram', { selector: 'output' })).toHaveTextContent('e3')
    expect(screen.getByLabelText('trace diagram', { selector: 'output' })).not.toHaveTextContent('e2')

    fireEvent.click(screen.getByRole('button', { name: 'Received (early)' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Later event' }), { target: { value: 'late' } })
    expect(screen.getByRole('button', { name: 'Verification (late)' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: model.evidence[0].label }))
    expect(onEvidenceSelect).toHaveBeenCalledWith(model.evidence[0], model.identity)

    fireEvent.change(screen.getByRole('combobox', { name: 'Observed case' }), { target: { value: 'other' } })
    expect(screen.getByLabelText('trace diagram', { selector: 'output' })).toBeEmptyDOMElement()
    expect(screen.getByText('No observed traversal set was supplied.')).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Selected observed event' })).toBeNull()
    expect(screen.getByRole('button', { name: 'New case (first)' })).toBeVisible()
  })

  it('reports event selection and graph together when selecting a subprocess event', () => {
    const { model, trace } = sample()
    trace.events.push({ id: 'detail', nodeId: 'detail-task', label: 'Subprocess event', evidenceIds: [] })
    const onElementSelect = vi.fn()
    const onGraphChange = vi.fn()
    const props = { model, traces: [trace], alt: 'trace', onElementSelect, onGraphChange }
    const view = render(<ProcessTraceView {...props} graphId="root" selection={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'Subprocess event (detail)' }))
    expect(onElementSelect).toHaveBeenCalledWith({ kind: 'node', id: 'detail-task' }, 'detail')
    expect(onGraphChange).not.toHaveBeenCalled()

    view.rerender(<ProcessTraceView {...props} graphId="detail" selection={{ kind: 'node', id: 'detail-task' }} />)
    expect(screen.getByRole('combobox', { name: 'Graph' })).toHaveValue('detail')
    expect(screen.getByLabelText('trace', { selector: 'output' })).toBeEmptyDOMElement()
    fireEvent.change(screen.getByRole('combobox', { name: 'Graph' }), { target: { value: 'root' } })
    expect(onGraphChange).toHaveBeenCalledWith('root')
  })
})
