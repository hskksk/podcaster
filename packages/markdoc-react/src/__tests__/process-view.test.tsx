import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import { ProcessView } from '../process/ProcessView'
import type { ProcessDocumentV1 } from '../process/types'

const fresh = () => structuredClone(fixture) as ProcessDocumentV1

describe('ProcessView', () => {
  it('keeps selection when switching views with the keyboard', () => {
    const document = fresh()
    const onElementSelect = vi.fn()
    render(<ProcessView document={document} alt="Order process" onElementSelect={onElementSelect} />)
    const processTab = screen.getByRole('tab', { name: 'Process' })
    fireEvent.keyDown(processTab, { key: 'ArrowRight' })
    const dataTab = screen.getByRole('tab', { name: 'Data' })
    expect(dataTab).toHaveFocus()
    const dataPanel = screen.getByRole('tabpanel', { name: 'Data' })
    const row = within(dataPanel).getAllByRole('row')[1]
    const activity = within(row).getAllByRole('button')[0]
    fireEvent.click(activity)
    const selection = within(screen.getByRole('complementary', { name: 'Selected element' }))
    expect(selection.getByText(activity.textContent!)).toBeVisible()
    fireEvent.keyDown(dataTab, { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: 'Evidence' })).toHaveFocus()
    expect(selection.getByText(activity.textContent!)).toBeVisible()
    expect(onElementSelect).toHaveBeenCalledWith(expect.objectContaining({ side: 'current' }))
  })

  it('reports unavailable initial views and requests changes from a controlled host', () => {
    const document = fresh()
    const onStateChange = vi.fn()
    render(<ProcessView document={document} alt="Order process"
      state={{ view: 'trace', graphId: document.model.rootGraphId }} onStateChange={onStateChange} />)
    expect(screen.getByRole('status')).toHaveTextContent('Trace is unavailable')
    expect(screen.getByRole('tab', { name: 'Process' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.change(screen.getByRole('combobox', { name: 'Direction' }), { target: { value: 'left-right' } })
    expect(onStateChange).toHaveBeenCalledWith({ view: 'process', graphId: document.model.rootGraphId, orientation: 'left-right' })
    expect(screen.getByRole('combobox', { name: 'Direction' })).toHaveValue('top-down')
  })

  it('sends opaque evidence references and model identity to the host callback', () => {
    const document = fresh()
    const onEvidenceSelect = vi.fn()
    render(<ProcessView document={document} alt="Order process" defaultState={{ view: 'evidence' }} onEvidenceSelect={onEvidenceSelect} />)
    const ref = document.model.evidence[0]
    fireEvent.click(screen.getAllByRole('button', { name: ref.label })[0])
    expect(onEvidenceSelect).toHaveBeenCalledWith(ref, document.model.identity)
  })
})
