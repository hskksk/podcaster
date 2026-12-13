import { describe, expect, it } from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import { layoutProcess } from '../process/layout'
import { renderProcessHtml, renderProcessSvg } from '../process/static'
import { parseProcessModel } from '../process/validate'

function validated(input: unknown = fixture.model) {
  const result = parseProcessModel(input)
  if (!result.ok) throw new Error(JSON.stringify(result.issues))
  return result.spec
}

function parseSvg(markup: string) {
  const document = new DOMParser().parseFromString(markup, 'image/svg+xml')
  expect(document.querySelector('parsererror')).toBeNull()
  return document.documentElement
}

function parseHtml(markup: string) {
  return new DOMParser().parseFromString(markup, 'text/html')
}

describe('static process output', () => {
  it('serializes the selected orientation and each route from the pure layout', () => {
    const model = validated()
    const options = { alt: 'Order process', orientation: 'left-right', theme: 'dark' } as const
    const layout = layoutProcess(model, options)
    expect(layout.fallback).toBe(false)
    const markup = renderProcessSvg(model, options)
    const svg = parseSvg(markup)
    expect(svg.querySelector('title')?.textContent).toBe(options.alt)
    expect(svg.querySelector('desc')?.textContent).toContain('不足項目なし')
    expect(svg.querySelector('[id]')).toBeNull()
    expect([...svg.querySelectorAll('[data-node-id]')].map((node) => node.getAttribute('data-node-id'))).toEqual(layout.shapes.map((shape) => shape.node.id))
    expect(svg.querySelectorAll('[data-edge-id]')).toHaveLength(layout.routes.length)
    for (const route of layout.routes) {
      const edge = svg.querySelector(`[data-edge-id="${route.edgeId}"]`)
      const first = route.points[0]
      const last = route.points.at(-1)!
      expect(edge?.querySelector('path')?.getAttribute('d')).toMatch(new RegExp(`^M${first.x} ${first.y}`))
      expect(edge?.querySelector('polygon')?.getAttribute('points')?.split(' ')[0]).toBe(`${last.x},${last.y}`)
    }
    expect(svg.querySelector('[data-edge-id="m1"] path')?.hasAttribute('stroke-dasharray')).toBe(true)
    expect(renderProcessSvg(model, options)).toBe(markup)
    expect(renderProcessSvg(model, { ...options, orientation: 'top-down' })).not.toBe(markup)
  })

  it('includes graph-scoped data operations, conditions, and evidence in the semantic HTML', () => {
    const model = validated()
    const html = parseHtml(renderProcessHtml(model, { alt: 'Order process' }))
    const table = (name: string) => [...html.querySelectorAll('table')].find((entry) => entry.caption?.textContent === name)
    const row = (name: string, id: string) => [...(table(name)?.querySelectorAll('tbody tr') ?? [])].find((entry) => entry.querySelector('th')?.textContent === id)
    expect(row('Connections', 'e4')?.textContent).toContain('不足項目なし')
    expect(row('Connections', 'e5')?.textContent).toContain('Yes')
    expect(row('Data operations', 'tp2')?.textContent).toContain('read注文記録 (orders)')
    expect(row('Evidence', 'ev1')?.textContent).toContain('untestedsynthetic-demo / hypothesis / 1')
    expect(row('Process elements', 'detail-task')).toBeUndefined()
    const detail = parseHtml(renderProcessHtml(model, { alt: 'Order process detail', graphId: 'detail' }))
    expect(detail.querySelector('figure')?.dataset.processGraph).toBe('detail')
    expect(detail.querySelector('[data-node-id="detail-task"]')).toBeTruthy()
    expect(detail.querySelector('[data-node-id="verify"]')).toBeNull()
  })

  it('preserves authored text while excluding markup and external resource references', () => {
    const authored = `Review <script>example</script> & "quote"`
    const alt = `Order <img src="test.gif" onerror="example()"> & 'more'`
    const input = structuredClone(fixture.model)
    input.title = authored
    input.nodes[0].label = authored
    input.evidence[0].summary = 'Source details\u0000 remain text'
    const model = validated(input)
    const html = parseHtml(renderProcessHtml(model, { alt }))
    const svg = parseSvg(renderProcessSvg(model, { alt }))
    expect(html.querySelector('figcaption')?.textContent).toContain(alt)
    expect(svg.querySelector('title')?.textContent).toBe(alt)
    expect(svg.querySelector('desc')?.textContent).toContain(authored)
    expect(svg.querySelector('desc')?.textContent).toContain('Source details� remain text')
    for (const output of [html, svg]) {
      expect(output.querySelector('script, img, image, foreignObject, [href], [src], [onerror]')).toBeNull()
    }
  })

  it('preserves the complete semantic fallback when a valid graph outgrows the layout budget', () => {
    const [participant] = fixture.model.participants
    const [lane] = fixture.model.lanes
    const [graph] = fixture.model.graphs
    const model = validated({
      ...fixture.model,
      participants: [participant], lanes: [lane], graphs: [graph],
      nodes: Array.from({ length: 48 }, (_, index) => ({
        id: `node-${index}`, label: `Activity ${index}`, kind: 'task', execution: 'human', purpose: 'work',
        graphId: graph.id, laneId: lane.id, detail: 'Long activity description. '.repeat(17).trim(),
      })),
      edges: [], dataObjects: [], touchpoints: [], rules: [], evidence: [],
    })
    const options = { alt: 'Orders', orientation: 'left-right' } as const
    const layout = layoutProcess(model, options)
    expect(layout.fallback).toBe(true)
    const html = parseHtml(renderProcessHtml(model, options))
    const svg = parseSvg(renderProcessSvg(model, options))
    expect(html.querySelector('svg')).toBeNull()
    expect(html.querySelector('figure')?.textContent).toContain(layout.diagnostics[0].message)
    expect(html.querySelector('figure')?.textContent).toContain('node-47')
    expect(svg.querySelector('desc')?.textContent).toContain('node-47')
    expect(svg.querySelector('text')?.textContent).toContain('Diagram layout unavailable')
  })
})
