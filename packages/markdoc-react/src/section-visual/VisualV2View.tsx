import { useId } from 'react'
import type { CSSProperties } from 'react'
import { ArticleVisualView } from './ArticleVisualView'
import { layoutCycle } from './cycleLayout'
import { NEW_VISUAL_TYPES, type ArticleVisualSpecV2, type NewVisualSpec } from './parse-v2'
import type { ArticleVisualSpecV1 } from './types'

type Cycle = Extract<NewVisualSpec, { type: 'cycle' }>
type Distribution = Extract<NewVisualSpec, { type: 'distribution' }>
type Bottleneck = Extract<NewVisualSpec, { type: 'bottleneck' }>
type Layers = Extract<NewVisualSpec, { type: 'layers' }>
type Heatmap = Extract<NewVisualSpec, { type: 'heatmap' }>
type Decomposition = Extract<NewVisualSpec, { type: 'decomposition' }>
type Part = Decomposition['parts'][number]

const numberFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })
const fmt = (value: number) => numberFormatter.format(Number(value.toPrecision(6)))
const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))

function isNewType(spec: ArticleVisualSpecV2): spec is NewVisualSpec {
  return NEW_VISUAL_TYPES.includes(spec.type as (typeof NEW_VISUAL_TYPES)[number])
}

function CycleView({ spec, alt }: { spec: Cycle; alt: string }) {
  const layout = layoutCycle(spec)
  const raw = useId()
  const id = 'mdv-' + raw.replace(/[^a-zA-Z0-9_-]/g, '')
  const markers = [
    ['positive', 'md-visual-arrow--positive'],
    ['negative', 'md-visual-arrow--negative'],
    ['neutral', 'md-visual-arrow--neutral'],
  ] as const
  const labelOf = (nodeId: string) => spec.nodes.find((node) => node.id === nodeId)?.label ?? nodeId

  return (
    <>
      <div className="md-visual-scroll">
        <svg
          className="md-visual-svg md-visual-cycle"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          width={layout.width}
          height={layout.height}
          role="img"
          aria-label={alt}
        >
          <defs>
            {markers.map(([tone, className]) => (
              <marker
                key={tone}
                id={`${id}-${tone}`}
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto-start-reverse"
                markerUnits="strokeWidth"
              >
                <path d="M0 0L8 4L0 8Z" className={`md-visual-arrow ${className}`} />
              </marker>
            ))}
          </defs>
          {layout.edges.map((edge, i) => (
            <g
              key={`${edge.from}-${edge.to}-${i}`}
              className={`md-visual-edge md-visual-edge--${edge.marker}`}
              data-kind={edge.kind}
            >
              <path
                className="md-visual-edge-path"
                d={edge.path}
                fill="none"
                markerEnd={`url(#${id}-${edge.marker})`}
              />
              {edge.text ? (
                <>
                  <rect
                    className="md-visual-edge-label-bg"
                    x={edge.labelX}
                    y={edge.labelY}
                    width={edge.labelWidth}
                    height={edge.labelHeight}
                    rx={4}
                  />
                  <text
                    className="md-visual-edge-label"
                    x={edge.labelX + edge.labelWidth / 2}
                    y={edge.labelY + edge.labelHeight / 2 + 4}
                    textAnchor="middle"
                    fontSize={11}
                  >
                    {edge.text}
                  </text>
                </>
              ) : null}
            </g>
          ))}
          {layout.nodes.map((node) => (
            <g key={node.id} className="md-visual-node">
              <rect
                className="md-visual-node-box"
                x={node.x}
                y={node.y}
                width={node.width}
                height={node.height}
                rx={9}
              />
              {node.lines.map((line, i) => (
                <text
                  key={`label-${i}`}
                  className="md-visual-node-label"
                  x={node.cx}
                  y={node.y + 16 + i * 16}
                  textAnchor="middle"
                  fontSize={12}
                >
                  {line}
                </text>
              ))}
              {node.detailLines.map((line, i) => (
                <text
                  key={`detail-${i}`}
                  className="md-visual-node-detail"
                  x={node.cx}
                  y={node.y + 16 + node.lines.length * 16 + i * 14}
                  textAnchor="middle"
                  fontSize={10}
                >
                  {line}
                </text>
              ))}
            </g>
          ))}
        </svg>
      </div>
      <div className="md-visual-key" aria-hidden="true">
        <span className="md-visual-key-item md-visual-key-item--positive">+ 正の影響</span>
        <span className="md-visual-key-item md-visual-key-item--negative">− 負の影響</span>
        <span className="md-visual-key-item md-visual-key-item--neutral">? 不明</span>
      </div>
      <ul className="md-visual-sr-only">
        {spec.edges.map((edge, i) => (
          <li key={i}>
            {labelOf(edge.from)} → {labelOf(edge.to)}
            {edge.label ? `: ${edge.label}` : ''}
            {edge.polarity ? ` (${edge.polarity})` : ''}
          </li>
        ))}
      </ul>
    </>
  )
}

function DistributionView({ spec }: { spec: Distribution }) {
  const width = 640
  const height = 270
  const left = 68
  const right = 22
  const top = 24
  const bottom = 58
  const points = spec.series.flatMap((series) => series.points)
  const min = Math.min(...points.map((point) => point.value))
  const max = Math.max(...points.map((point) => point.value))
  const peakValue = Math.max(...points.map((point) => point.density))
  const peak = peakValue > 0 ? peakValue : 1
  const x = (value: number) => left + ((value - min) / (max - min)) * (width - left - right)
  const y = (density: number) => height - bottom - (density / peak) * (height - top - bottom)
  const base = height - bottom
  const xTicks = [min, (min + max) / 2, max]
  const yTicks = peakValue > 0 ? [0, peak / 2, peak] : [0]
  const unit = spec.unit ? ` ${spec.unit}` : ''
  const labelFor = (point: number) => `${fmt(point)}${unit}`

  return (
    <>
      <div className="md-visual-scroll">
        <svg
          className="md-visual-svg md-visual-distribution"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="img"
          aria-label={`${spec.title}: ${spec.axisLabel} distribution, shared axis ${fmt(min)} to ${fmt(max)}${unit}, density peak ${fmt(peakValue)}`}
        >
          <g className="md-visual-grid">
            {yTicks.map((tick) => (
              <line key={`y-${tick}`} x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} />
            ))}
            {xTicks.map((tick) => (
              <line key={`x-${tick}`} x1={x(tick)} x2={x(tick)} y1={top} y2={base} />
            ))}
          </g>
          <path className="md-visual-axis" d={`M${left} ${top}V${base}H${width - right}`} fill="none" />
          {yTicks.map((tick) => (
            <text key={`yt-${tick}`} className="md-visual-tick" x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize={11}>
              {fmt(tick)}
            </text>
          ))}
          {xTicks.map((tick, i) => (
            <text
              key={`xt-${tick}`}
              className="md-visual-tick"
              x={x(tick)}
              y={base + 17}
              textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
              fontSize={11}
            >
              {labelFor(tick)}
            </text>
          ))}
          <text className="md-visual-axis-label" x={width / 2} y={height - 12} textAnchor="middle" fontSize={12}>
            {spec.axisLabel}
            {spec.unit ? ` (${spec.unit})` : ''}
          </text>
          <text className="md-visual-axis-label" x={left - 8} y={top - 8} textAnchor="end" fontSize={11}>
            密度
          </text>
          {spec.series.map((series, i) => {
            const coords = series.points.map((point) => `${x(point.value)},${y(point.density)}`).join(' ')
            const first = series.points[0]
            const last = series.points[series.points.length - 1]
            const area = `M${x(first.value)} ${base} L${coords.replaceAll(' ', ' L')} L${x(last.value)} ${base} Z`
            return (
              <g key={series.label} className={`md-visual-series md-visual-series--${i % 6}`}>
                <path className="md-visual-series-area" d={area} />
                <polyline className="md-visual-series-line" points={coords} fill="none" />
                {series.points.map((point) => (
                  <circle key={point.value} className="md-visual-series-dot" cx={x(point.value)} cy={y(point.density)} r={2.6} />
                ))}
              </g>
            )
          })}
        </svg>
      </div>
      <div className="md-visual-meta">
        <ul className="md-visual-legend">
          {spec.series.map((series, i) => (
            <li key={series.label}>
              <span className={`md-visual-swatch md-visual-series--${i % 6}`} />
              {series.label}
              <span className="md-visual-legend-meta">{series.points.length} 点</span>
            </li>
          ))}
        </ul>
        <p className="md-visual-note">
          根拠: <strong>{spec.basis}</strong> · 共通尺度: 値 {labelFor(min)}–{labelFor(max)} · 密度の最大 {fmt(peakValue)}
        </p>
      </div>
    </>
  )
}

function BottleneckView({ spec }: { spec: Bottleneck }) {
  const ratios = spec.stages.map((stage) => stage.capacity / stage.required)
  const minimum = Math.min(...ratios)
  const maximum = Math.max(...ratios, Number.MIN_VALUE)
  const tied = ratios.filter((ratio) => same(ratio, minimum)).length
  return (
    <>
      <p className="md-visual-summary">
        出力: <strong>{fmt(minimum)} {spec.unit}</strong>
        {tied > 1 ? ` — ${tied} 工程が同率で最小` : ''}
      </p>
      <ol className="md-visual-bottlenecks">
        {spec.stages.map((stage, i) => {
          const bottleneck = same(ratios[i], minimum)
          return (
            <li key={stage.id} className="md-visual-bottleneck" data-bottleneck={bottleneck || undefined}>
              <div className="md-visual-bottleneck-head">
                <span className="md-visual-bottleneck-label">{stage.label}</span>
                {bottleneck ? <span className="md-visual-badge">ボトルネック</span> : null}
                <span className="md-visual-mono">
                  {fmt(ratios[i])} {spec.unit}
                </span>
              </div>
              <div className="md-visual-track">
                <div
                  className="md-visual-bar"
                  style={{ width: `${Math.max(3, (ratios[i] / maximum) * 100)}%` }}
                />
              </div>
              <div className="md-visual-note">
                能力 {fmt(stage.capacity)} / 必要 {fmt(stage.required)} {spec.unit}
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}

function LayersView({ spec }: { spec: Layers }) {
  return (
    <>
      <ol className="md-visual-layers">
        {spec.layers.map((layer, i) => {
          const position = spec.layers.length === 1 ? 'top' : i === 0 ? 'top' : i === spec.layers.length - 1 ? 'bottom' : 'middle'
          return (
            <li key={`${layer.label}-${i}`} className="md-visual-layer" data-position={position}>
              <div className="md-visual-layer-head">
                <span className="md-visual-layer-pos" aria-hidden="true">
                  {position === 'top' ? '上' : position === 'bottom' ? '下' : i + 1}
                </span>
                <strong>{layer.label}</strong>
              </div>
              {layer.detail ? <p className="md-visual-note">{layer.detail}</p> : null}
              {layer.items.length ? (
                <ul className="md-visual-layer-items">
                  {layer.items.map((item, j) => (
                    <li key={`${item.label}-${j}`}>
                      <span>{item.label}</span>
                      {item.detail ? <span className="md-visual-note"> — {item.detail}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          )
        })}
      </ol>
      <p className="md-visual-note">記載順が上から下の積層を表します。色は順位を表しません。</p>
    </>
  )
}

function heatmapStyle(value: number | string, scale: Heatmap['scale']): CSSProperties | undefined {
  if (value === null) return undefined
  const ratio = scale.kind === 'numeric'
    ? (Number(value) - scale.min) / (scale.max - scale.min)
    : scale.values.indexOf(String(value)) / Math.max(1, scale.values.length - 1)
  const strength = Math.round((0.14 + Math.max(0, Math.min(1, ratio)) * 0.76) * 100)
  return { background: `color-mix(in srgb, var(--md-visual-heat) ${strength}%, transparent)` }
}

function HeatmapView({ spec }: { spec: Heatmap }) {
  const cellKey = (row: string, column: string) => JSON.stringify([row, column])
  const map = new Map(spec.cells.map((cell) => [cellKey(cell.row, cell.column), cell.value]))
  const scale = spec.scale
  const valueLabel = (value: number | string | null | undefined) =>
    value === null || value === undefined ? '—' : typeof value === 'number' ? fmt(value) : value
  return (
    <>
      <div className="md-visual-heat-legend" aria-hidden="true">
        {scale.kind === 'numeric' ? (
          <>
            <span>{fmt(scale.min)}</span>
            <span className="md-visual-heat-ramp" />
            <span>{fmt(scale.max)}</span>
          </>
        ) : (
          scale.values.map((value) => (
            <span key={value} className="md-visual-heat-key">
              <span
                className="md-visual-swatch"
                style={heatmapStyle(value, scale)}
              />
              {value}
            </span>
          ))
        )}
        <span className="md-visual-heat-missing">— 欠損</span>
      </div>
      <div className="md-visual-scroll">
        <table className="md-visual-heatmap">
          <caption className="md-visual-sr-only">
            {spec.title}。尺度は{scale.kind === 'numeric' ? `数値 ${fmt(scale.min)} から ${fmt(scale.max)}` : `順序 ${scale.values.join('、')}`}。— は欠損で、0 ではありません。
          </caption>
          <thead>
            <tr>
              <th scope="col" />
              {spec.columns.map((column) => (
                <th key={column.id} scope="col">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {spec.rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                {spec.columns.map((column) => {
                  const value = map.get(cellKey(row.id, column.id))
                  const missing = value === null || value === undefined
                  return (
                    <td
                      key={column.id}
                      className={missing ? 'md-visual-heat-missing-cell' : 'md-visual-heat-cell'}
                      style={missing ? undefined : heatmapStyle(value, spec.scale)}
                      data-missing={missing || undefined}
                    >
                      {valueLabel(value)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function DecompositionView({ spec }: { spec: Decomposition }) {
  const quantitative = spec.mode === 'quantitative'
  const total = spec.total.value
  const share = (value: number | undefined) =>
    quantitative && total && value !== undefined ? Math.round((value / total) * 1000) / 10 : undefined

  const renderParts = (parts: Part[], depth: number) => (
    <ul className={depth === 0 ? 'md-visual-tree' : 'md-visual-tree md-visual-tree--nested'}>
      {parts.map((part, i) => {
        const percent = share(part.value)
        return (
          <li key={`${part.label}-${i}`} className="md-visual-tree-item">
            <span className="md-visual-tree-label">{part.label}</span>
            {quantitative && part.value !== undefined ? (
              <span className="md-visual-tree-value">
                {fmt(part.value)} {spec.unit ?? ''}
                {percent !== undefined ? ` · ${percent}%` : ''}
              </span>
            ) : null}
            {part.children?.length ? renderParts(part.children, depth + 1) : null}
          </li>
        )
      })}
    </ul>
  )

  return (
    <>
      <p className="md-visual-summary">
        <strong>{spec.total.label}</strong>
        {quantitative && total !== undefined ? ` — ${fmt(total)} ${spec.unit ?? ''}` : ''}
      </p>
      {quantitative && total !== undefined && total > 0 ? (
        <div className="md-visual-stack" role="img" aria-label={`${spec.total.label}の内訳`}>
          {spec.parts.map((part, i) => (
            <div
              key={`${part.label}-${i}`}
              className={`md-visual-stack-part md-visual-series--${i % 6}`}
              style={{ width: `${((part.value ?? 0) / total) * 100}%` }}
              title={`${part.label}: ${fmt(part.value ?? 0)} ${spec.unit ?? ''}`}
            />
          ))}
        </div>
      ) : null}
      {quantitative && total === 0 ? <p className="md-visual-note">合計が 0 のため構成比は表示しません。</p> : null}
      {quantitative ? (
        <ul className="md-visual-legend">
          {spec.parts.map((part, i) => (
            <li key={`${part.label}-legend-${i}`}>
              <span className={`md-visual-swatch md-visual-series--${i % 6}`} />
              {part.label}
              <span className="md-visual-legend-meta">
                {fmt(part.value ?? 0)} {spec.unit ?? ''}
                {share(part.value) !== undefined ? ` · ${share(part.value)}%` : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {renderParts(spec.parts, 0)}
    </>
  )
}

function Body({ spec, alt }: { spec: NewVisualSpec; alt: string }) {
  switch (spec.type) {
    case 'cycle':
      return <CycleView spec={spec} alt={alt} />
    case 'distribution':
      return <DistributionView spec={spec} />
    case 'bottleneck':
      return <BottleneckView spec={spec} />
    case 'layers':
      return <LayersView spec={spec} />
    case 'heatmap':
      return <HeatmapView spec={spec} />
    case 'decomposition':
      return <DecompositionView spec={spec} />
  }
}

export function VisualV2View({
  spec,
  alt,
  theme = 'light',
}: {
  spec: ArticleVisualSpecV2
  alt: string
  theme?: 'light' | 'dark'
}) {
  const titleId = useId()
  const captionId = useId()
  const altId = useId()

  if (!isNewType(spec)) {
    return <ArticleVisualView spec={spec as ArticleVisualSpecV1} alt={alt} theme={theme} />
  }

  const describesAlt = alt.trim() !== '' && alt !== spec.title

  return (
    <figure
      className={`md-visual article-visual--${theme}`}
      aria-labelledby={titleId}
      aria-describedby={[describesAlt ? altId : null, spec.caption ? captionId : null].filter(Boolean).join(' ') || undefined}
      data-visual-type={spec.type}
    >
      <figcaption className="md-visual-caption">
        <span className="md-visual-kicker" aria-hidden="true" translate="no">
          {spec.type}
        </span>
        <p id={titleId} className="md-visual-title">
          {spec.title}
        </p>
        {spec.caption ? (
          <p id={captionId} className="md-visual-note">
            {spec.caption}
          </p>
        ) : null}
      </figcaption>
      {describesAlt ? (
        <p id={altId} className="md-visual-sr-only">
          {alt}
        </p>
      ) : null}
      <div className="md-visual-body">
        <Body spec={spec} alt={alt} />
      </div>
    </figure>
  )
}
