import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { compareProcessMetrics, computeProcessCriticalPath, projectProcessBottleneck } from '../process/metrics'
import type { Edge, MetricObservation, Node, ProcessModelV1 } from '../process/types'
import { ProcessAnalysisView } from '../process/views/ProcessAnalysisView'

const common = { graphId: 'root', laneId: 'work' } as const
const start: Node = { ...common, id: 'start', label: '開始', kind: 'event', phase: 'start', trigger: 'none' }
const end: Node = { ...common, id: 'end', label: '終了', kind: 'event', phase: 'end', trigger: 'none' }
const task = (id: string): Node => ({ ...common, id, label: id, kind: 'task', execution: 'human', purpose: 'work' })
const and = (id: string, direction: 'split' | 'join', pairId: string): Node => ({
  ...common, id, label: id, kind: 'gateway', gateway: 'and', direction, pairId,
})
const edge = (from: string, to: string): Edge => ({
  id: from + '-' + to, label: from + ' → ' + to, graphId: 'root', from, to, kind: 'sequence',
})
function model(nodes: Node[], edges: Edge[]): ProcessModelV1 {
  return {
    schemaVersion: 1, identity: { namespace: 'demo', id: 'analysis', revision: '1' },
    title: '処理計画', basis: 'illustrative', scope: { description: 'Analysis fixture' },
    rootGraphId: 'root', participants: [{ id: 'office', label: 'Office', kind: 'organization' }],
    lanes: [{ id: 'work', label: 'Work', participantId: 'office' }], graphs: [{ id: 'root', label: 'Root', completeness: 'declared-complete' }],
    nodes, edges, dataObjects: [], touchpoints: [], rules: [], evidence: [],
  }
}
const duration = (id: string, value: number | null, overrides?: Partial<MetricObservation>): MetricObservation => ({
  id, label: id + ' の予測時間', target: { kind: 'node', id }, measure: 'workDuration', value, unit: 's',
  basis: 'scenario', statistic: 'point', scope: '依頼ごと', evidenceIds: [],
  ...(value === null ? { unknownReason: '記録なし' } : {}), ...overrides,
})
const serial = model([start, task('A'), task('B'), end], [edge('start', 'A'), edge('A', 'B'), edge('B', 'end')])
const parallel = model(
  [start, and('split', 'split', 'join'), task('A'), task('B'), task('C'), and('join', 'join', 'split'), end],
  [edge('start', 'split'), edge('split', 'A'), edge('A', 'B'), edge('B', 'join'),
    edge('split', 'C'), edge('C', 'join'), edge('join', 'end')],
)

describe('process metric comparisons', () => {
  const base = duration('A', 0)
  it('keeps zero and known comparable values distinct from missing values', () => {
    expect(compareProcessMetrics(base, duration('B', 4))).toEqual({ comparable: true })
    expect(compareProcessMetrics(base, duration('B', null))).toEqual({ comparable: false, reason: 'missing' })
  })

  it('checks basis, population, period, statistics, measure, currency, and rate denominator', () => {
    expect(compareProcessMetrics(base, { ...base, basis: 'estimated' })).toEqual({ comparable: false, reason: 'basis' })
    expect(compareProcessMetrics(base, { ...base, scope: '対象外の依頼' })).toEqual({ comparable: false, reason: 'population' })
    expect(compareProcessMetrics(base, { ...base, caseGrain: 'item' })).toEqual({ comparable: false, reason: 'population' })
    expect(compareProcessMetrics(base, { ...base, statistic: 'p95' })).toEqual({ comparable: false, reason: 'statistic' })
    expect(compareProcessMetrics(base, { ...base, measure: 'waitDuration' })).toEqual({ comparable: false, reason: 'measure' })
    const observed = { ...base, basis: 'observed' } as const
    expect(compareProcessMetrics(observed, observed)).toEqual({ comparable: false, reason: 'period' })
    const observedWithPeriod = { ...observed, period: { from: '2025-01-01T00:00:00Z', to: '2025-02-01T00:00:00Z' } }
    expect(compareProcessMetrics(observedWithPeriod, { ...observedWithPeriod, period: { ...observedWithPeriod.period, to: '2025-01-15T00:00:00Z' } }))
      .toEqual({ comparable: false, reason: 'period' })
    const rate = { ...base, statistic: 'rate', unit: 'ratio', denominator: 12 } as const
    expect(compareProcessMetrics(rate, { ...rate, denominator: 15 })).toEqual({ comparable: false, reason: 'denominator' })
    expect(compareProcessMetrics(rate, { ...rate, denominator: 0 })).toEqual({ comparable: false, reason: 'missing' })
    const cost = { ...base, measure: 'cost', unit: 'JPY' } as const
    expect(compareProcessMetrics(cost, { ...cost, unit: 'EUR' })).toEqual({ comparable: false, reason: 'unit' })
  })

  it('projects capacities onto the existing bottleneck renderer only for comparable serial tasks', () => {
    const capacity = (id: string, value: number) => duration(id, value, { measure: 'capacity', unit: 'cases/hr' })
    const values = [capacity('A', 4), capacity('B', 4), capacity('C', 3)]
    expect(projectProcessBottleneck(serial, 'root', values)).toMatchObject({
      type: 'bottleneck', unit: 'cases/hr', stages: [
        { id: 'A', capacity: 4, required: 1 }, { id: 'B', capacity: 4, required: 1 },
      ],
    })
    expect(projectProcessBottleneck(parallel, 'root', values)).toBeUndefined()
    expect(projectProcessBottleneck(serial, 'root', [values[0], { ...values[1], scope: 'other' }])).toBeUndefined()
  })
})

describe('restricted critical path', () => {
  it('sums a serial plan and keeps valid zero durations', () => {
    expect(computeProcessCriticalPath(serial, 'root', [duration('A', 3), duration('B', 0)]))
      .toEqual({ ok: true, measure: 'workDuration', durationSeconds: 3,
        nodeIds: ['start', 'A', 'B', 'end'], edgeIds: ['start-A', 'A-B', 'B-end'] })
  })

  it('uses the slowest AND branch and preserves every tied edge', () => {
    const values = [duration('A', 0.1), duration('B', 0.2), duration('C', 0.3)]
    expect(computeProcessCriticalPath(parallel, 'root', values)).toMatchObject({
      ok: true, durationSeconds: 0.3, edgeIds: parallel.edges.map(item => item.id),
    })
    expect(computeProcessCriticalPath(parallel, 'root', [values[0], values[1], duration('C', 5)])).toMatchObject({
      ok: true, durationSeconds: 5, edgeIds: ['start-split', 'split-C', 'C-join', 'join-end'],
    })
  })

  it('retains nested AND blocks and distinguishes tiny positive durations', () => {
    const nested = model(
      [start, and('outer', 'split', 'end-outer'), and('inner', 'split', 'end-inner'),
        task('A'), task('B'), and('end-inner', 'join', 'inner'), task('C'), and('end-outer', 'join', 'outer'), end],
      [edge('start', 'outer'), edge('outer', 'inner'), edge('outer', 'C'), edge('inner', 'A'), edge('inner', 'B'),
        edge('A', 'end-inner'), edge('B', 'end-inner'), edge('end-inner', 'end-outer'),
        edge('C', 'end-outer'), edge('end-outer', 'end')],
    )
    expect(computeProcessCriticalPath(nested, 'root', [duration('A', 1e-300), duration('B', 2e-300), duration('C', 1e-300)]))
      .toMatchObject({
        ok: true, durationSeconds: 2e-300,
        edgeIds: ['start-outer', 'outer-inner', 'inner-B', 'B-end-inner', 'end-inner-end-outer', 'end-outer-end'],
      })
  })

  it('reports unsupported structures, metrics and comparisons explicitly', () => {
    const values = [duration('A', 1), duration('B', 2), duration('C', 3)]
    const xor = { ...parallel, nodes: parallel.nodes.map(node => node.kind === 'gateway' ? { ...node, gateway: 'xor' as const } : node) }
    const crossed = { ...parallel, nodes: parallel.nodes.map(node => node.id === 'join' ? and('join', 'join', 'C') : node) }
    const loop = { ...serial, edges: [...serial.edges, edge('B', 'A')] }
    const timedStart: Node = { ...start, trigger: 'message' }
    expect(computeProcessCriticalPath(xor, 'root', values)).toEqual({ ok: false, reason: 'unsupported-node' })
    expect(computeProcessCriticalPath(crossed, 'root', values)).toEqual({ ok: false, reason: 'topology' })
    expect(computeProcessCriticalPath(loop, 'root', values)).toEqual({ ok: false, reason: 'cycle' })
    expect(computeProcessCriticalPath({ ...serial, nodes: [timedStart, ...serial.nodes.slice(1)] }, 'root', values))
      .toEqual({ ok: false, reason: 'external-wait' })
    expect(computeProcessCriticalPath(serial, 'root', [duration('A', null), values[1]])).toEqual({ ok: false, reason: 'duration' })
    expect(computeProcessCriticalPath(serial, 'root', [{ ...values[0], statistic: 'p95', basis: 'observed' }, values[1]]))
      .toEqual({ ok: false, reason: 'duration' })
    expect(computeProcessCriticalPath(serial, 'root', [values[0], { ...values[1], scope: 'another' }]))
      .toEqual({ ok: false, reason: 'comparison' })
    expect(computeProcessCriticalPath(serial, 'root', [duration('A', Number.MAX_VALUE), duration('B', Number.MAX_VALUE)]))
      .toEqual({ ok: false, reason: 'overflow' })
  })
})

describe('process Analysis view', () => {
  it('shows scope, missing reasons and zero separately, and publishes a selected target', () => {
    const onElementSelect = vi.fn()
    const current = { id: 'current', model: serial.identity, observations: [duration('A', 0), duration('B', null)] }
    const old = { ...current, id: 'old', model: { ...serial.identity, revision: '0' }, observations: [duration('A', 125)] }
    render(<ProcessAnalysisView model={serial} metrics={[old, current]}
      selectedElement={{ kind: 'node', id: 'A' }} onElementSelect={onElementSelect} />)

    const table = within(screen.getByRole('region', { name: '指標一覧' }))
    expect(table.getByText('0 s')).toBeInTheDocument()
    expect(table.getByText(/不明 · s · 記録なし/)).toBeInTheDocument()
    expect(table.getAllByText(/仮定 · 依頼ごと · 期間の指定なし/)).toHaveLength(2)
    expect(table.queryByText('125 s')).toBeNull()
    expect(screen.queryByRole('meter')).toBeNull()
    const target = table.getByRole('button', { name: 'A' })
    expect(target).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(target)
    expect(onElementSelect).toHaveBeenCalledWith({ kind: 'node', id: 'A' })
  })

  it('highlights only the computed longest path on request', () => {
    const onHighlightEdges = vi.fn()
    const { container } = render(<ProcessAnalysisView model={parallel} metrics={[{ id: 'plan', model: parallel.identity,
      observations: [duration('A', 1), duration('B', 1), duration('C', 4)] }]}
      onHighlightEdges={onHighlightEdges} />)
    expect(container.querySelectorAll('.md-process-node[data-emphasized]')).toHaveLength(3)
    expect(container.querySelectorAll('.md-process-edge[data-highlighted]')).toHaveLength(0)
    fireEvent.click(screen.getByText('計画上の最長経路'))
    expect(screen.getByText('作業時間の合計 4 s')).toBeInTheDocument()
    const highlight = screen.getByRole('button', { name: '最長経路を図で強調' })
    fireEvent.click(highlight)
    expect(container.querySelectorAll('.md-process-edge[data-highlighted]')).toHaveLength(4)
    expect(onHighlightEdges).toHaveBeenCalledWith(['start-split', 'split-C', 'C-join', 'join-end'])
    fireEvent.click(highlight)
    expect(container.querySelectorAll('.md-process-edge[data-highlighted]')).toHaveLength(0)
    expect(onHighlightEdges).toHaveBeenLastCalledWith([])
  })
})
