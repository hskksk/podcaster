import { useMemo, useState } from 'react'
import { ArticleVisualView } from '../../section-visual/ArticleVisualView'
import { VisualV2View } from '../../section-visual/VisualV2View'
import {
  compareProcessMetrics, computeProcessCriticalPath, getProcessMetricRows, projectProcessBottleneck,
} from '../metrics'
import type { ProcessCriticalPathResult } from '../metrics'
import type { ElementRef, Id, MetricObservation, MetricSet, ProcessModelV1, ViewOptions } from '../types'
import { ProcessDiagram } from './ProcessDiagram'

export type ProcessAnalysisViewProps = {
  model: ProcessModelV1
  metrics: readonly MetricSet[]
  alt?: string
  graphId?: Id
  orientation?: ViewOptions['orientation']
  theme?: 'light' | 'dark'
  zoom?: number
  selectedElement?: ElementRef
  highlightedEdgeIds?: readonly Id[]
  onElementSelect?: (element: ElementRef) => void
  onHighlightEdges?: (edgeIds: Id[]) => void
  onOpenSubprocess?: (graphId: Id) => void
}

const measures: Record<MetricObservation['measure'], string> = {
  workDuration: '作業時間',
  waitDuration: '待機時間',
  elapsedDuration: '経過時間',
  cost: '費用',
  count: '件数',
  capacity: '処理能力',
  automationPotential: '自動化余地',
  branchProbability: '分岐確率',
  reworkRate: '手戻り率',
  custom: 'その他',
}
const statistics: Record<MetricObservation['statistic'], string> = {
  total: '合計', mean: '平均', median: '中央値', p95: '95パーセンタイル', rate: '比率', point: '点推定',
}
const bases: Record<MetricObservation['basis'], string> = {
  observed: '実測', estimated: '推定', illustrative: '例示', scenario: '仮定',
}
const pathReasons: Record<Extract<ProcessCriticalPathResult, { ok: false }>['reason'], string> = {
  graph: '対象のグラフがありません。',
  boundary: '開始と終了のイベントが一つずつ必要です。',
  'unsupported-node': '対象外の分岐、サブプロセス、境界イベント、または不明な要素があります。',
  'external-wait': 'メッセージやイベントの待機条件が含まれています。',
  conditional: '条件付きの経路が含まれています。',
  cycle: '循環する経路が含まれています。',
  topology: '直列の実行順序、または対応する AND 分岐と合流が特定できません。',
  duration: '全タスクに計画用の秒単位の点推定を一つずつ指定してください。',
  comparison: 'タスク間で時間の種類、母集団、期間、または測定条件が異なります。',
  overflow: '合計が表現可能な範囲を超えています。',
}

type MetricRow = ReturnType<typeof getProcessMetricRows>[number]
type ComparisonGroup = { key: string; rows: MetricRow[] }

function groupForComparison(rows: readonly MetricRow[]) {
  const groups: ComparisonGroup[] = []
  for (const row of rows) {
    const metric = row.observation
    if (!compareProcessMetrics(metric, metric).comparable) continue
    const group = groups.find(candidate => compareProcessMetrics(candidate.rows[0].observation, metric).comparable)
    if (group) group.rows.push(row)
    else groups.push({ key: JSON.stringify([row.setId, metric.id]), rows: [row] })
  }
  return groups.filter(group => group.rows.length > 1)
}

function targetLabels(model: ProcessModelV1) {
  const collections = {
    participant: model.participants,
    lane: model.lanes,
    graph: model.graphs,
    node: model.nodes,
    edge: model.edges,
    data: model.dataObjects,
    touchpoint: model.touchpoints,
    rule: model.rules,
    process: [{ id: model.identity.id, label: model.title }],
  }
  const labels = new Map<string, string>()
  for (const [kind, entries] of Object.entries(collections)) {
    for (const { id, label } of entries) labels.set(kind + ':' + id, label ?? id)
  }
  return labels
}

function inGraph(model: ProcessModelV1, graphId: Id) {
  const nodeIds = new Set(model.nodes.filter(node => node.graphId === graphId).map(node => node.id))
  const edgeIds = new Set(model.edges.filter(edge => edge.graphId === graphId).map(edge => edge.id))
  const touchpointIds = new Set(model.touchpoints.filter(point => nodeIds.has(point.nodeId)).map(point => point.id))
  return (target: MetricObservation['target']) => {
    switch (target.kind) {
      case 'graph': return target.id === graphId
      case 'node': return nodeIds.has(target.id)
      case 'edge': return edgeIds.has(target.id)
      case 'touchpoint': return touchpointIds.has(target.id)
      default: return true
    }
  }
}

function periodLabel(observation: MetricObservation) {
  return observation.period ? observation.period.from + ' – ' + observation.period.to : '期間の指定なし'
}

function comparisonLabel(group: ComparisonGroup) {
  const metric = group.rows[0].observation
  return [
    metric.measure === 'custom' ? metric.label : measures[metric.measure],
    statistics[metric.statistic], bases[metric.basis], metric.unit, metric.scope, periodLabel(metric),
    metric.caseGrain, metric.denominator === undefined ? undefined : '母数 ' + metric.denominator,
  ].filter(Boolean).join(' · ')
}

type FilterProps = {
  label: string
  value: string
  options: [value: string, text: string][]
  onChange: (value: string) => void
}
function MetricFilter({ label, value, options, onChange }: FilterProps) {
  return (
    <label>
      {label}{' '}
      <select value={value} onChange={event => onChange(event.target.value)}>
        <option value="">すべて</option>
        {options.map(([name, text]) => <option key={name} value={name}>{text}</option>)}
      </select>
    </label>
  )
}

function MetricComparison({
  group, labelFor, theme,
}: {
  group: ComparisonGroup
  labelFor: (target: MetricObservation['target']) => string
  theme?: ProcessAnalysisViewProps['theme']
}) {
  const unit = group.rows[0].observation.unit
  const values = group.rows.map(({ setId, observation }) => ({
    label: labelFor(observation.target) + ' · ' + setId + '/' + observation.id,
    value: observation.value!,
  }))
  const min = Math.min(0, ...values.map(entry => entry.value))
  const max = Math.max(0, ...values.map(entry => entry.value))

  if (values.length <= 8 && min === 0) {
    return (
      <ArticleVisualView
        spec={{ type: 'chart', title: comparisonLabel(group), variant: 'bar', unit, values }}
        alt="比較可能な指標の共通尺度"
        theme={theme}
      />
    )
  }
  return (
    <ul aria-label="比較可能な指標の共通尺度">
      {values.map(entry => (
        <li key={entry.label}>
          <label>
            {entry.label} {entry.value} {unit}{' '}
            <meter min={min} max={min === max ? 1 : max} value={entry.value} />
          </label>
        </li>
      ))}
    </ul>
  )
}

export function ProcessAnalysisView({
  model, metrics, alt = model.title, graphId = model.rootGraphId, orientation, theme, zoom, selectedElement,
  highlightedEdgeIds, onElementSelect, onHighlightEdges, onOpenSubprocess,
}: ProcessAnalysisViewProps) {
  const rows = useMemo(() => {
    const includes = inGraph(model, graphId)
    return getProcessMetricRows(model, metrics).filter(row => includes(row.observation.target))
  }, [model, graphId, metrics])
  const labels = useMemo(() => targetLabels(model), [model])
  const labelFor = (target: MetricObservation['target']) => labels.get(target.kind + ':' + target.id) ?? target.id
  const [measureFilter, setMeasure] = useState('')
  const [statisticFilter, setStatistic] = useState('')
  const [scopeFilter, setScope] = useState('')
  const [comparison, setComparison] = useState('')
  const [showCriticalPath, setShowCriticalPath] = useState(false)
  const measureOptions = Array.from(new Set(rows.map(row => row.observation.measure)))
  const statisticOptions = Array.from(new Set(rows.map(row => row.observation.statistic)))
  const scopeOptions = Array.from(new Set(rows.map(row => row.observation.scope)))
  const measure = measureOptions.find(option => option === measureFilter) ?? ''
  const statistic = statisticOptions.find(option => option === statisticFilter) ?? ''
  const scope = scopeOptions.find(option => option === scopeFilter) ?? ''
  const filtered = rows.filter(({ observation }) =>
    (!measure || observation.measure === measure) && (!statistic || observation.statistic === statistic) &&
    (!scope || observation.scope === scope),
  )
  const groups = groupForComparison(filtered)
  const selectedGroup = groups.find(group => group.key === comparison) ?? groups[0]
  const observations = filtered.map(row => row.observation)
  const path = computeProcessCriticalPath(model, graphId, observations)
  const bottleneck = projectProcessBottleneck(model, graphId, observations)
  const overlayRows = selectedGroup?.rows ?? (measure ? filtered : [])
  const emphasizedElements: ElementRef[] = []
  for (const { observation } of overlayRows) {
    if (observation.target.kind !== 'process') emphasizedElements.push(observation.target)
  }

  if (!rows.length) return <p>このプロセスに対応する指標は提示されていません。</p>

  return (
    <section className="md-process-analysis" aria-label="業務指標">
      <div>
        <MetricFilter label="指標" value={measure} options={measureOptions.map(name => [name, measures[name]])} onChange={setMeasure} />{' '}
        <MetricFilter label="統計量" value={statistic} options={statisticOptions.map(name => [name, statistics[name]])} onChange={setStatistic} />{' '}
        <MetricFilter label="母集団" value={scope} options={scopeOptions.map(name => [name, name])} onChange={setScope} />
      </div>
      {filtered.length > 0 ? (
        <div className="md-process-tables md-process-table-scroll" role="region" aria-label="指標一覧" tabIndex={0}>
          <table>
            <thead>
              <tr><th scope="col">対象</th><th scope="col">指標</th><th scope="col">値</th><th scope="col">測定条件</th></tr>
            </thead>
            <tbody>
              {filtered.map(({ setId, observation }) => {
                const { target, unit, value } = observation
                const selected = selectedElement?.kind === target.kind && selectedElement.id === target.id
                return (
                  <tr key={JSON.stringify([setId, observation.id])}>
                    <th scope="row">
                      {target.kind !== 'process' && onElementSelect ? (
                        <button type="button" aria-pressed={selected} onClick={() => onElementSelect(target)}>
                          {labelFor(target)}
                        </button>
                      ) : labelFor(target)}
                    </th>
                    <td>{observation.label} <small>{measures[observation.measure]} · {statistics[observation.statistic]}</small></td>
                    <td>{value === null ? <>不明 · {unit} · {observation.unknownReason ?? '理由の指定なし'}</> : <>{value} {unit}</>}</td>
                    <td>
                      {bases[observation.basis]} · {observation.scope} · {periodLabel(observation)}
                      {observation.caseGrain && <> · 単位 {observation.caseGrain}</>}
                      {observation.denominator !== undefined && <> · 母数 {observation.denominator}</>}
                      {observation.sampleSize !== undefined && <> · 標本数 {observation.sampleSize}</>}
                      {observation.evidenceIds.length > 0 && <> · 根拠 {observation.evidenceIds.join(', ')}</>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : <p>条件に一致する指標はありません。</p>}

      {groups.length > 1 && (
        <label>
          共通尺度{' '}
          <select value={selectedGroup?.key} onChange={event => setComparison(event.target.value)}>
            {groups.map(group => <option key={group.key} value={group.key}>{comparisonLabel(group)}</option>)}
          </select>
        </label>
      )}
      {selectedGroup && <MetricComparison group={selectedGroup} labelFor={labelFor} theme={theme} />}
      {bottleneck && <VisualV2View spec={bottleneck} alt="直列工程の処理能力の比較" theme={theme} />}

      <details>
        <summary>計画上の最長経路</summary>
        {path.ok ? (
          <>
            <p>{measures[path.measure]}の合計 {path.durationSeconds} s</p>
            <ul aria-label="最長経路に含まれる活動">
              {path.nodeIds.map(id => <li key={id}>{labelFor({ kind: 'node', id })}</li>)}
            </ul>
            <button type="button" aria-pressed={showCriticalPath} onClick={() => {
              setShowCriticalPath(!showCriticalPath)
              onHighlightEdges?.(showCriticalPath ? [] : path.edgeIds)
            }}>最長経路を図で強調</button>
          </>
        ) : <p>{pathReasons[path.reason]}</p>}
      </details>
      <ProcessDiagram
        model={model} alt={alt} graphId={graphId} orientation={orientation} theme={theme} zoom={zoom}
        selection={selectedElement} emphasizedElements={emphasizedElements}
        highlightedEdgeIds={path.ok && showCriticalPath ? path.edgeIds : highlightedEdgeIds}
        onElementSelect={onElementSelect} onOpenSubprocess={onOpenSubprocess}
      />
    </section>
  )
}
