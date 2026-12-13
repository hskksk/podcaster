import { useId, useMemo } from 'react'
import type { KeyboardEvent, SVGProps } from 'react'
import { layoutProcess, type ProcessLayout } from '../layout'
import { describeProcessEdge, describeProcessNode, processNodeShape, processNodeSubtitle, processRoutePath } from '../presentation'
import type { Edge, ElementRef, Id, Node, ProcessModelV1, ViewOptions } from '../types'

export type ProcessDiagramProps = {
  model: ProcessModelV1
  alt: string
  graphId?: Id
  orientation?: ViewOptions['orientation']
  theme?: 'light' | 'dark'
  /** Display scale, clamped to the range 0.5 through 2. */
  zoom?: number
  selection?: ElementRef
  highlightedEdgeIds?: readonly Id[]
  emphasizedElements?: readonly ElementRef[]
  onElementSelect?: (element: ElementRef) => void
  onOpenSubprocess?: (graphId: Id) => void
}

type Shape = ProcessLayout['shapes'][number]
type Route = ProcessLayout['routes'][number]
type Bounds = Shape['bounds']

const operationLabel = { create: 'Create', read: 'Read', update: 'Update', delete: 'Delete', none: 'None', unknown: 'Unknown' }

function matches(selection: ElementRef | undefined, element: ElementRef) {
  return selection?.kind === element.kind && selection.id === element.id
}

function svgButton(action: (() => void) | undefined, pressed?: boolean): SVGProps<SVGGElement> {
  if (!action) return {}
  return {
    role: 'button', tabIndex: 0, 'aria-pressed': pressed, onClick: action,
    onKeyDown(event: KeyboardEvent<SVGGElement>) {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      action()
    },
  }
}

function TextLines({ lines, x, y, lineHeight, className }: {
  lines: readonly string[]; x: number; y: number; lineHeight: number; className: string
}) {
  return (
    <text className={className} textAnchor="middle" dominantBaseline="middle">
      {lines.map((line, index) => <tspan key={index} x={x} y={y + lineHeight * (index + 0.5)}>{line}</tspan>)}
    </text>
  )
}

function Band({ bounds, headerBounds, labelLines, kind, emphasized }: {
  bounds: Bounds; headerBounds: Bounds; labelLines: readonly string[]; kind: 'pool' | 'lane'; emphasized: boolean
}) {
  return (
    <g className={`md-process-${kind}`} data-emphasized={emphasized || undefined}>
      <rect className="md-process-band" {...bounds} />
      <rect className="md-process-band-header" {...headerBounds} />
      <TextLines lines={labelLines} x={headerBounds.x + headerBounds.width / 2}
        y={headerBounds.y + (headerBounds.height - labelLines.length * 16) / 2} lineHeight={16}
        className="md-process-band-label" />
    </g>
  )
}

function DiagramNode({ shape, selected, emphasized, onSelect, onOpen }: {
  shape: Shape; selected: boolean; emphasized: boolean; onSelect?: () => void; onOpen?: () => void
}) {
  const { node, bounds, labelBounds, labelLines, detailLines } = shape
  const { kind, detail, glyph } = describeProcessNode(node)
  const descriptor = processNodeShape(shape)
  const x = labelBounds.x + labelBounds.width / 2
  const detailY = labelBounds.y + labelLines.length * 18
  const semanticY = detailY + detailLines.length * 15
  const subtitle = processNodeSubtitle(node)
  const openX = bounds.x + bounds.width - 13
  const openY = bounds.y + 13
  return (
    <>
      <g className="md-process-node" data-node-id={node.id} data-kind={node.kind}
        data-phase={node.kind === 'event' ? node.phase : undefined}
        data-interrupting={node.kind === 'event' && node.phase === 'boundary' ? node.interrupting : undefined}
        data-selected={selected || undefined} data-emphasized={emphasized || undefined}
        aria-label={[node.label, kind, detail].filter(Boolean).join(', ')}
        {...svgButton(onSelect, selected)}>
        <title>{node.label}</title>
        {descriptor.kind === 'circle' && <>
          <circle className="md-process-node-shape" cx={descriptor.cx} cy={descriptor.cy} r={descriptor.r} />
          {node.kind === 'event' && (node.phase === 'intermediate' || node.phase === 'boundary') &&
            <circle className="md-process-event-ring" cx={descriptor.cx} cy={descriptor.cy} r={descriptor.r - 4} />}
        </>}
        {descriptor.kind === 'polygon' && <polygon className="md-process-node-shape" points={descriptor.points} />}
        {descriptor.kind === 'rect' && <rect className="md-process-node-shape"
          x={descriptor.x} y={descriptor.y} width={descriptor.width} height={descriptor.height} rx={descriptor.rx} />}
        {glyph && <text className="md-process-node-glyph" textAnchor="middle" dominantBaseline="middle"
          x={bounds.x + bounds.width / 2} y={bounds.y + bounds.height / 2}>{glyph}</text>}
        <TextLines lines={labelLines} x={x} y={labelBounds.y} lineHeight={18} className="md-process-node-label" />
        {detailLines.length > 0 && <TextLines lines={detailLines} x={x} y={detailY} lineHeight={15} className="md-process-node-detail" />}
        <TextLines lines={subtitle} x={x} y={semanticY} lineHeight={16} className="md-process-node-detail" />
      </g>
      {onOpen && <g className="md-process-subprocess" aria-label={`Open subprocess ${node.label}`} {...svgButton(onOpen)}>
        <rect x={openX - 8} y={openY - 8} width={16} height={16} rx={2} />
        <path d={`M${openX - 4} ${openY} h8 M${openX} ${openY - 4} v8`} />
      </g>}
    </>
  )
}

function DiagramRoute({ route, markerId, highlighted, selected, emphasized, onSelect }: {
  route: Route; markerId: string; highlighted: boolean; selected: boolean; emphasized: boolean; onSelect?: () => void
}) {
  const { edge, points, labelBounds, labelLines, legendNumber, markerKind } = route
  const d = processRoutePath(points)
  const lines = legendNumber === undefined ? labelLines : [String(legendNumber)]
  return (
    <g className="md-process-edge" data-edge-id={edge.id} data-kind={edge.kind} data-marker={markerKind}
      data-selected={selected || undefined} data-highlighted={highlighted || undefined} data-emphasized={emphasized || undefined}
      aria-label={[edge.label, describeProcessEdge(edge, markerKind === 'exception')].join(', ')}
      {...svgButton(onSelect, selected)}>
      <title>{labelLines.join(' ') || edge.label}</title>
      {onSelect && <path className="md-process-edge-hit" d={d} fill="none" />}
      <path className="md-process-edge-path" d={d} fill="none" markerEnd={`url(#${markerId}-${markerKind})`} />
      {labelBounds && lines.length > 0 && <g className="md-process-edge-label">
        <rect {...labelBounds} rx={4} />
        <TextLines lines={lines} x={labelBounds.x + labelBounds.width / 2}
          y={labelBounds.y + (labelBounds.height - lines.length * 16) / 2} lineHeight={16}
          className="md-process-edge-text" />
      </g>}
    </g>
  )
}

function semanticDescription(model: ProcessModelV1, graphId: Id) {
  const nodes = model.nodes.filter((node) => node.graphId === graphId)
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const laneById = new Map(model.lanes.map((lane) => [lane.id, lane]))
  const participantById = new Map(model.participants.map((participant) => [participant.id, participant]))
  const dataById = new Map(model.dataObjects.map((data) => [data.id, data]))
  const touchpoints = new Map<Id, ProcessModelV1['touchpoints']>()
  for (const touchpoint of model.touchpoints) {
    if (!nodeById.has(touchpoint.nodeId)) continue
    const list = touchpoints.get(touchpoint.nodeId)
    if (list) list.push(touchpoint)
    else touchpoints.set(touchpoint.nodeId, [touchpoint])
  }
  return {
    graph: model.graphs.find((graph) => graph.id === graphId),
    nodes, nodeById, laneById, participantById, dataById, touchpoints,
    edges: model.edges.filter((edge) => edge.graphId === graphId),
  }
}

function TableLabel({ element, entity, selection, onSelect }: {
  element: ElementRef; entity: Node | Edge; selection?: ElementRef; onSelect?: (element: ElementRef) => void
}) {
  return <>
    {onSelect
      ? <button type="button" aria-pressed={matches(selection, element)} onClick={() => onSelect(element)}>{entity.label}</button>
      : entity.label}
    <br /><code>{entity.id}</code>
  </>
}

function SemanticTables({ description, fallback, selection, onElementSelect, onOpenSubprocess }: {
  description: ReturnType<typeof semanticDescription>; fallback: boolean
} & Pick<ProcessDiagramProps, 'selection' | 'onElementSelect' | 'onOpenSubprocess'>) {
  return (
    <details className="md-process-tables" open={fallback || undefined}>
      <summary>Process steps and connections</summary>
      <div className="md-process-table-scroll">
        <table>
          <caption>Process steps</caption>
          <thead><tr><th scope="col">Step</th><th scope="col">Type</th><th scope="col">Participant and lane</th>
            <th scope="col">Data operations</th><th scope="col">Evidence IDs</th></tr></thead>
          <tbody>{description.nodes.map((node) => {
            const { kind, detail } = describeProcessNode(node)
            const lane = description.laneById.get(node.laneId)
            const participant = lane && description.participantById.get(lane.participantId)
            const touchpoints = description.touchpoints.get(node.id) ?? []
            return <tr key={node.id}>
              <th scope="row"><TableLabel entity={node} element={{ kind: 'node', id: node.id }} selection={selection} onSelect={onElementSelect} />
                {node.detail && <div className="md-process-table-detail">{node.detail}</div>}
                {node.kind === 'subprocess' && onOpenSubprocess && <div><button type="button"
                  aria-label={`Open details for ${node.label}`} onClick={() => onOpenSubprocess(node.childGraphId)}>Open details</button></div>}
              </th>
              <td>{[kind, detail].filter(Boolean).join(' · ')}</td>
              <td>{[participant?.label, lane?.label ?? node.laneId].filter(Boolean).join(' / ')}</td>
              <td>{touchpoints.length ? <ul>{touchpoints.map((touchpoint) => {
                const data = touchpoint.dataId === undefined ? undefined : description.dataById.get(touchpoint.dataId)
                return <li key={touchpoint.id}>
                  {[operationLabel[touchpoint.operation], touchpoint.label, data?.label].filter(Boolean).join(' · ')}
                  {touchpoint.dataId && <> <code>{touchpoint.dataId}</code></>}
                  {touchpoint.annotation?.evidenceIds.length ? <> ({touchpoint.annotation.evidenceIds.join(', ')})</> : null}
                </li>
              })}</ul> : '—'}</td>
              <td>{node.annotation?.evidenceIds.join(', ') || '—'}</td>
            </tr>
          })}</tbody>
        </table>
        <table>
          <caption>Connections</caption>
          <thead><tr><th scope="col">Connection</th><th scope="col">From</th><th scope="col">To</th>
            <th scope="col">Type</th><th scope="col">Condition</th><th scope="col">Evidence IDs</th></tr></thead>
          <tbody>{description.edges.map((edge) => {
            const from = description.nodeById.get(edge.from)
            const to = description.nodeById.get(edge.to)
            return <tr key={edge.id}>
              <th scope="row"><TableLabel entity={edge} element={{ kind: 'edge', id: edge.id }} selection={selection} onSelect={onElementSelect} />
                {edge.detail && <div className="md-process-table-detail">{edge.detail}</div>}</th>
              <td>{from?.label}<br /><code>{edge.from}</code></td>
              <td>{to?.label}<br /><code>{edge.to}</code></td>
              <td>{describeProcessEdge(edge, from?.kind === 'event' && from.phase === 'boundary')}</td>
              <td>{edge.kind === 'sequence' && (edge.condition || edge.default)
                ? [edge.condition, edge.default ? 'Default' : ''].filter(Boolean).join(' · ')
                : '—'}</td>
              <td>{edge.annotation?.evidenceIds.join(', ') || '—'}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
    </details>
  )
}

/** Present a validated process model as a swimlane diagram and semantic tables. */
export function ProcessDiagram({
  model, alt, graphId, orientation, theme, zoom = 1, selection, highlightedEdgeIds, emphasizedElements, onElementSelect, onOpenSubprocess,
}: ProcessDiagramProps) {
  const markerId = `md-process-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const layout = useMemo(() => layoutProcess(model, { graphId, orientation }), [model, graphId, orientation])
  const description = useMemo(() => semanticDescription(model, layout.graphId), [model, layout.graphId])
  const { extent, pools, lanes, routes, shapes, diagnostics, fallback } = layout
  const scale = Number.isFinite(zoom) ? Math.min(Math.max(zoom, 0.5), 2) : 1
  const highlighted = new Set(highlightedEdgeIds)
  const emphasized = new Set(emphasizedElements?.map(({ kind, id }) => `${kind}:${id}`))
  const legend = routes.filter((route) => route.legendNumber !== undefined)
  const title = description.graph?.label ?? model.title
  const caption = layout.graphId === model.rootGraphId ? model.caption : undefined

  return (
    <figure className="md-process-diagram" data-theme={theme}>
      <figcaption className="md-process-caption">{title}{caption && <span>{caption}</span>}</figcaption>
      {fallback ? <p className="md-process-warning" role="status">{alt} The diagram layout is unavailable. See the tables for process steps and connections.</p> : (
        <div className="md-process-scroll" role="region" aria-label={`${title} diagram`} tabIndex={0} dir="ltr">
          <svg className="md-process-svg" role={onElementSelect || onOpenSubprocess ? 'group' : 'img'} aria-label={alt}
            viewBox={`${extent.x} ${extent.y} ${extent.width} ${extent.height}`} width={extent.width * scale} height={extent.height * scale}>
            <defs>{(['sequence', 'message', 'exception'] as const).map((kind) => (
              <marker key={kind} id={`${markerId}-${kind}`} markerWidth={10} markerHeight={10}
                refX={9} refY={5} orient="auto" markerUnits="userSpaceOnUse" viewBox="0 0 10 10">
                <path className="md-process-arrow" data-marker={kind} d="M1 1 L9 5 L1 9 Z" />
              </marker>
            ))}</defs>
            {pools.map((pool) => <Band key={pool.participantId} {...pool} kind="pool" emphasized={emphasized.has(`participant:${pool.participantId}`)} />)}
            {lanes.map((lane) => <Band key={lane.laneId} {...lane} kind="lane" emphasized={emphasized.has(`lane:${lane.laneId}`)} />)}
            {routes.map((route) => {
              const element = { kind: 'edge', id: route.edgeId } as const
              return <DiagramRoute key={route.edgeId} route={route} markerId={markerId} highlighted={highlighted.has(route.edgeId)}
                emphasized={emphasized.has(`edge:${route.edgeId}`)}
                selected={matches(selection, element)} onSelect={onElementSelect && (() => onElementSelect(element))} />
            })}
            {shapes.map((shape) => {
              const { node, elementRef } = shape
              const child = node.kind === 'subprocess' ? node.childGraphId : undefined
              return <DiagramNode key={node.id} shape={shape} selected={matches(selection, elementRef)}
                emphasized={emphasized.has(`node:${node.id}`)}
                onSelect={onElementSelect && (() => onElementSelect(elementRef))}
                onOpen={child !== undefined && onOpenSubprocess ? () => onOpenSubprocess(child) : undefined} />
            })}
          </svg>
        </div>
      )}
      {diagnostics.length > 0 && <ul className="md-process-diagnostics">
        {diagnostics.map((issue, index) => <li key={index}>{issue.message}</li>)}
      </ul>}
      {!fallback && legend.length > 0 && <ol className="md-process-legend" aria-label="Connection labels">
        {legend.map((route) => <li key={route.edgeId} value={route.legendNumber}>{route.labelLines.join(' ') || route.edge.label}</li>)}
      </ol>}
      <SemanticTables description={description} fallback={fallback} selection={selection}
        onElementSelect={onElementSelect} onOpenSubprocess={onOpenSubprocess} />
    </figure>
  )
}
