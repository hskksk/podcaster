import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import { diffProcessModels } from '../process/diff'
import type { Comparison, ProcessModelV1 } from '../process/types'
import { ProcessDiffView } from '../process/views/ProcessDiffView'

vi.mock('../process/views/ProcessDiagram', () => ({
  ProcessDiagram: ({ alt, selection }: { alt: string; selection?: { id: string } }) => (
    <output aria-label={alt}>{selection?.id ?? 'no selection'}</output>
  ),
}))

function models() {
  const baseline = structuredClone(fixture.model) as ProcessModelV1
  const model = structuredClone(baseline)
  model.identity.revision = '2'
  return { model, baseline }
}

describe('process comparison', () => {
  it('matches revision IDs independent of diagram or property order', () => {
    const { model, baseline } = models()
    model.nodes.reverse()
    model.lanes.reverse()
    model.edges.reverse()
    model.scope = { ...baseline.scope }
    const result = diffProcessModels(model, { mode: 'revision', baseline })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.rows.every(row => row.kind === 'unchanged')).toBe(true)
    expect(result.spec.metadata).toEqual([])
  })

  it('gives explicit mappings precedence and compares corresponding edge endpoints', () => {
    const { model, baseline } = models()
    const original = model.nodes.find(node => node.id === 'submit')!
    original.id = 'submit-v2'
    model.nodes.push({ ...original, id: 'submit' })
    for (const edge of model.edges) {
      if (edge.from === 'submit') edge.from = original.id
      if (edge.to === 'submit') edge.to = original.id
    }
    for (const operation of model.touchpoints) if (operation.nodeId === 'submit') operation.nodeId = original.id

    const result = diffProcessModels(model, {
      baseline, mode: 'revision', mappings: [{ before: { kind: 'node', id: 'submit' }, after: { kind: 'node', id: 'submit-v2' } }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.rows.filter(row => row.kind !== 'unchanged')).toEqual([
      expect.objectContaining({ kind: 'added', after: expect.objectContaining({ ref: { kind: 'node', id: 'submit' } }) }),
    ])
    expect(result.spec.rows.find(row => 'before' in row && row.before.ref.id === 'submit')).toMatchObject({
      kind: 'unchanged', after: { ref: { kind: 'node', id: 'submit-v2' } },
    })
  })

  it('keeps same-named elements and reused evidence IDs separate across scopes', () => {
    const { model, baseline } = models()
    model.identity.namespace = 'other'
    const comparison: Comparison = {
      baseline, mode: 'as-is-to-be', mappings: [{ before: { kind: 'node', id: 'verify' }, after: { kind: 'node', id: 'verify' } }],
    }
    const result = diffProcessModels(model, comparison)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.rows.filter(row => 'after' in row && row.after.ref.id === 'submit')).toMatchObject([{ kind: 'added' }])
    expect(result.spec.rows.filter(row => 'before' in row && row.before.ref.id === 'submit')).toMatchObject([{ kind: 'removed' }])
    expect(result.spec.rows.find(row => 'after' in row && row.after.ref.id === 'verify')).toMatchObject({
      kind: 'changed', fields: expect.arrayContaining([expect.objectContaining({ name: 'evidence' })]),
    })
    expect(result.spec.evidence.map(row => row.kind)).toEqual(['removed', 'added'])
    expect(diffProcessModels(model, { baseline, mode: 'revision' }).ok).toBe(false)
    expect(diffProcessModels(model, { baseline, mode: 'as-is-to-be' }).ok).toBe(false)
  })

  it('shows changes in evidence and scope independent of matching labels', () => {
    const { model, baseline } = models()
    model.evidence[0].source.revision = '2'
    model.evidence[0].status = 'contradicted'
    model.scope.population = 'Eligible orders'
    const result = diffProcessModels(model, { mode: 'revision', baseline })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.spec.evidence).toMatchObject([{ kind: 'changed', before: { status: 'untested' }, after: { status: 'contradicted' } }])
    expect(result.spec.metadata).toEqual([{ name: 'scope.population', after: 'Eligible orders' }])
  })

  it('synchronizes selection while sending evidence callbacks to the correct revision', () => {
    const { model, baseline } = models()
    model.nodes.find(node => node.id === 'verify')!.label = 'Current verification'
    model.evidence[0].label = 'Current evidence'
    baseline.evidence[0].label = 'Prior evidence'
    const onEvidenceSelect = vi.fn()
    render(<ProcessDiffView model={model} comparison={{ mode: 'revision', baseline }} alt="compare" onEvidenceSelect={onEvidenceSelect} />)

    fireEvent.click(screen.getByRole('button', { name: /Changed · Step · Current verification/ }))
    expect(screen.getByLabelText('Baseline · compare')).toHaveTextContent('verify')
    expect(screen.getByLabelText('Current · compare')).toHaveTextContent('verify')
    expect(screen.getByRole('table', { name: 'Selected element changes' })).toHaveTextContent('Current verification')
    fireEvent.click(within(screen.getByRole('region', { name: 'Baseline element evidence' })).getByRole('button', { name: 'Prior evidence' }))
    fireEvent.click(within(screen.getByRole('region', { name: 'Current element evidence' })).getByRole('button', { name: 'Current evidence' }))
    expect(onEvidenceSelect).toHaveBeenNthCalledWith(1, expect.objectContaining({ label: 'Prior evidence' }), baseline.identity)
    expect(onEvidenceSelect).toHaveBeenNthCalledWith(2, expect.objectContaining({ label: 'Current evidence' }), model.identity)
  })

  it('opens both corresponding subprocesses and respects the controlled graph on navigation', () => {
    const { model, baseline } = models()
    model.graphs.find(graph => graph.id === 'detail')!.id = 'detail-v2'
    for (const node of model.nodes) {
      if (node.kind === 'subprocess' && node.childGraphId === 'detail') node.childGraphId = 'detail-v2'
      if (node.graphId === 'detail') node.graphId = 'detail-v2'
    }
    const comparison: Comparison = {
      baseline, mode: 'revision', mappings: [{ before: { kind: 'graph', id: 'detail' }, after: { kind: 'graph', id: 'detail-v2' } }],
    }
    const pick = { side: 'baseline' as const, element: { kind: 'graph' as const, id: 'detail' } }
    const onElementSelect = vi.fn()
    const props = { model, comparison, alt: 'compare', onElementSelect }
    const view = render(<ProcessDiffView {...props} selection={null} graphId="root" />)
    fireEvent.change(screen.getByRole('combobox', { name: 'Baseline graph' }), { target: { value: 'detail' } })
    expect(onElementSelect).toHaveBeenCalledWith(pick, 'detail-v2')

    view.rerender(<ProcessDiffView {...props} selection={pick} graphId="detail-v2" />)
    expect(screen.getByRole('combobox', { name: 'Baseline graph' })).toHaveValue('detail')
    expect(screen.getByRole('combobox', { name: 'Current graph' })).toHaveValue('detail-v2')
    view.rerender(<ProcessDiffView {...props} selection={pick} graphId="root" />)
    expect(screen.getByRole('combobox', { name: 'Baseline graph' })).toHaveValue('root')
    expect(screen.getByRole('combobox', { name: 'Current graph' })).toHaveValue('root')
  })
})
