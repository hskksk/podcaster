import { act } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString, renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import { MarkdocView } from '../renderer/MarkdocView'
import { validateDocumentVisualizations } from '../visualization/validate-document'
import type { ProcessDocumentV1 } from '../process/types'

const source = (document: ProcessDocumentV1, attributes = 'version="1" alt="Order process"') =>
  ['{% process ' + attributes + ' %}', '```json', JSON.stringify(document), '```', '{% /process %}'].join('\n')
const fresh = () => structuredClone(fixture) as ProcessDocumentV1

describe('process Markdoc tag', () => {
  it('renders and hydrates with stable IDs', async () => {
    const document = fresh()
    const view = <MarkdocView source={source(document)} />
    const container = window.document.createElement('div')
    container.innerHTML = renderToString(view)
    expect(container.querySelectorAll('.md-process-view')).toHaveLength(1)
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toContain('Order process')
    const onRecoverableError = vi.fn()
    let root: ReturnType<typeof hydrateRoot>
    await act(async () => { root = hydrateRoot(container, view, { onRecoverableError }) })
    expect(onRecoverableError).not.toHaveBeenCalled()
    await act(async () => root.unmount())
  })

  it('returns author warnings and shows the alt fallback for invalid tags', () => {
    const document = fresh()
    document.view = { initial: 'analysis' }
    const warnings = validateDocumentVisualizations(source(document))
    expect(warnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ tag: 'process', code: 'unavailable-view', severity: 'warning' }),
    ]))
    for (const input of [
      source(document, 'version="2" alt="Order process"'),
      source(document, 'version="1" alt="Order process" href="unexpected"'),
      source(document).replace('{% /process %}', '```json\n{}\n```\n{% /process %}'),
    ]) {
      expect(validateDocumentVisualizations(input)).toEqual(expect.arrayContaining([
        expect.objectContaining({ tag: 'process', severity: 'error' }),
      ]))
      const html = renderToStaticMarkup(<MarkdocView source={input} />)
      expect(html).toContain('Order process. Process unavailable.')
      expect(html).not.toContain('<svg')
    }
  })

  it('preserves literal fences and the host off switch', () => {
    const nested = source(fresh(), 'version="no" alt="Order process"')
    const literal = ['~~~~markdoc', nested, '~~~~'].join('\n')
    expect(validateDocumentVisualizations(literal)).toEqual([])
    expect(renderToStaticMarkup(<MarkdocView source={literal} />)).not.toContain('md-process-fallback')
    const enabled = ['~~~~markdoc {% process=true %}', nested, '~~~~'].join('\n')
    expect(validateDocumentVisualizations(enabled)).toEqual(expect.arrayContaining([expect.objectContaining({ tag: 'process', code: 'version' })]))
    expect(validateDocumentVisualizations(enabled, { fenceTags: 'off' })).toEqual([])
    expect(renderToStaticMarkup(<MarkdocView source={enabled} fenceTags="off" />)).not.toContain('md-process-fallback')
  })
})
