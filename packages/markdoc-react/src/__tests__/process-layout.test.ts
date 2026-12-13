// @vitest-environment node
import { describe, expect, it } from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import { layoutProcess } from '../process/layout'
import type { ProcessDocumentV1 } from '../process/types'

const fresh = () => structuredClone(fixture) as ProcessDocumentV1

describe('process swimlane layout', () => {
  it.each(['top-down', 'left-right'] as const)('routes the entire synthetic order graph %s', orientation => {
    const { model } = fresh()
    const layout = layoutProcess(model, { orientation })
    expect(layout.fallback, JSON.stringify(layout.diagnostics)).toBe(false)
    expect(layoutProcess(model, { orientation })).toEqual(layout)
    expect(JSON.parse(JSON.stringify(layout))).toEqual(layout)
    expect(layout.shapes.map(shape => shape.elementRef.id).sort()).toEqual(
      model.nodes.filter(node => node.graphId === model.rootGraphId).map(node => node.id).sort(),
    )
    expect(layout.routes.map(route => route.edgeId).sort()).toEqual(
      model.edges.filter(edge => edge.graphId === model.rootGraphId).map(edge => edge.id).sort(),
    )
    expect(layout.lanes.map(lane => lane.laneId)).toEqual(model.lanes.map(lane => lane.id))
    expect(layout.routes.find(route => route.edgeId === 'e11')?.markerKind).toBe('exception')
    expect(layout.routes.find(route => route.edgeId === 'e8')?.classification).toBe('feedback')
    expect(layout.routes.filter(route => route.kind === 'message')).toHaveLength(2)
    const shapeById = new Map(layout.shapes.map(shape => [shape.elementRef.id, shape]))
    for (const route of layout.routes) {
      const from = shapeById.get(route.edge.from)!
      const to = shapeById.get(route.edge.to)!
      expect(route.points[0]).toEqual(from.ports.find(port => port.edgeId === route.edgeId && port.role === 'start')?.point)
      expect(route.points.at(-1)).toEqual(to.ports.find(port => port.edgeId === route.edgeId && port.role === 'end')?.point)
      for (let i = 0; i < route.points.length; i += 1) {
        const point = route.points[i]
        expect(point.x).toBeGreaterThanOrEqual(layout.extent.x)
        expect(point.x).toBeLessThanOrEqual(layout.extent.x + layout.extent.width)
        expect(point.y).toBeGreaterThanOrEqual(layout.extent.y)
        expect(point.y).toBeLessThanOrEqual(layout.extent.y + layout.extent.height)
        if (!i) continue
        const previous = route.points[i - 1]
        expect(point.x === previous.x || point.y === previous.y).toBe(true)
        for (const obstacle of layout.shapes) {
          if (obstacle === from || obstacle === to) continue
          const { x, y, width, height } = obstacle.bounds
          const crossed = point.x === previous.x
            ? x < point.x && point.x < x + width && Math.max(point.y, previous.y) > y && Math.min(point.y, previous.y) < y + height
            : y < point.y && point.y < y + height && Math.max(point.x, previous.x) > x && Math.min(point.x, previous.x) < x + width
          if (obstacle.token === 'task' || obstacle.token === 'subprocess' || obstacle.token === 'unknown') {
            expect(crossed, `${route.edgeId} crosses ${obstacle.elementRef.id}`).toBe(false)
          }
        }
      }
    }
  })

  it('keeps self-loops and represents AND and OR gateways in their own graph', () => {
    const { model } = fresh()
    model.nodes.push(
      { id: 'and', label: 'Parallel', laneId: 'system', graphId: 'detail', kind: 'gateway', gateway: 'and', direction: 'split' },
      { id: 'or', label: 'Optional', laneId: 'system', graphId: 'detail', kind: 'gateway', gateway: 'or', direction: 'join' },
    )
    model.edges.push(
      { id: 'and-or', label: 'Branch', graphId: 'detail', kind: 'sequence', from: 'and', to: 'or' },
      { id: 'or-or', label: 'Repeat', graphId: 'detail', kind: 'sequence', from: 'or', to: 'or' },
    )
    const layout = layoutProcess(model, { graphId: 'detail' })
    expect(layout.fallback, JSON.stringify(layout.diagnostics)).toBe(false)
    expect(layout.shapes.map(shape => shape.elementRef.id).sort()).toEqual(['and', 'detail-task', 'or'])
    expect(layout.shapes.filter(shape => shape.token === 'diamond')).toHaveLength(2)
    expect(layout.routes.find(route => route.edgeId === 'or-or')?.classification).toBe('self')
  })
})
