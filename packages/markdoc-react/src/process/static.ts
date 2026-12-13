import { escapeHtml } from '../text'
import { wrapLabel } from '../visualization/geometry/text'
import { layoutProcess } from './layout'
import type { ProcessLayout } from './layout'
import { describeProcessEdge, describeProcessNode, processNodeShape, processNodeSubtitle, processRoutePath } from './presentation'
import { projectProcessData } from './projection'
import type { Annotation, Id, ProcessModelV1, ScopeRef } from './types'

export type ProcessStaticOptions = {
  alt: string
  graphId?: Id
  orientation?: 'top-down' | 'left-right'
  theme?: 'light' | 'dark'
}

type Bounds = ProcessLayout['extent']
type Shape = ProcessLayout['shapes'][number]
type Route = ProcessLayout['routes'][number]
type Table = { title: string; columns: string[]; rows: string[][] }
type SemanticSummary = { title: string; context: string[]; tables: Table[] }

const palettes = {
  light: { background: '#fff', pool: '#eaf1f7', lane: '#f6f8fa', fill: '#fff', border: '#667a8d', ink: '#172636', muted: '#3f5264', sequence: '#304c67', message: '#365978', exception: '#9e2f32' },
  dark: { background: '#101820', pool: '#24394b', lane: '#182633', fill: '#202f3e', border: '#93a6b8', ink: '#f1f7fc', muted: '#c3d1dd', sequence: '#c4d9ed', message: '#aad3f2', exception: '#fc9c9f' },
}

type Palette = typeof palettes.light

function escape(value: string): string {
  // XML 1.0 excludes these code points even when the text is escaped.
  return escapeHtml(value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu, '\uFFFD'))
}

function formatScope(scope: ScopeRef): string {
  return `${scope.namespace} / ${scope.id} / ${scope.revision}`
}

function formatEvidence(annotation: Annotation | undefined): string {
  if (annotation === undefined) return 'Evidence not provided'
  const ids = annotation.evidenceIds.join(', ') || 'Evidence not provided'
  return [annotation.confidence, ids, annotation.note].filter(Boolean).join(' · ')
}

function summarize(model: ProcessModelV1, graphId: Id): SemanticSummary {
  const graph = model.graphs.find((entry) => entry.id === graphId)
  const nodes = model.nodes.filter((node) => node.graphId === graphId)
  const edges = model.edges.filter((edge) => edge.graphId === graphId)
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const laneById = new Map(model.lanes.map((lane) => [lane.id, lane]))
  const participantById = new Map(model.participants.map((participant) => [participant.id, participant]))
  const dataOperations = projectProcessData(model, graphId)
  const touchpointsByNode = new Map<Id, typeof dataOperations>()
  for (const entry of dataOperations) {
    const existing = touchpointsByNode.get(entry.node.id)
    if (existing) existing.push(entry)
    else touchpointsByNode.set(entry.node.id, [entry])
  }

  const explicitRuleIds = new Set(nodes.flatMap((node) => node.kind === 'task' ? node.ruleIds ?? [] : []))
  const rules = model.rules.filter((rule) => explicitRuleIds.has(rule.id) || rule.subjectIds.some((id) => nodeById.has(id)))
  const dataIds = new Set(dataOperations.map(({ touchpoint }) => touchpoint.dataId))
  const dataObjects = model.dataObjects.filter((data) => dataIds.has(data.id))
  const annotated = [...nodes, ...edges, ...dataOperations.map(({ touchpoint }) => touchpoint), ...rules, ...dataObjects, ...model.lanes, ...model.participants, ...(graph ? [graph] : [])]
  const evidenceIds = new Set(annotated.flatMap((entry) => entry.annotation?.evidenceIds ?? []))
  const labelNode = (id: Id) => {
    const node = nodeById.get(id)
    return node ? `${node.label} (${id})` : id
  }

  const tables: Table[] = [
    {
      title: 'Participants and lanes', columns: ['ID', 'Label', 'Kind', 'Participant', 'Evidence'],
      rows: [
        ...model.participants.map((participant) => [participant.id, participant.label, participant.kind, '—', formatEvidence(participant.annotation)]),
        ...model.lanes.map((lane) => [lane.id, lane.label, 'lane', lane.participantId, formatEvidence(lane.annotation)]),
      ],
    },
    {
      title: 'Process elements', columns: ['ID', 'Label', 'Kind', 'Lane and participant', 'Details', 'Evidence'],
      rows: nodes.map((node) => {
        const lane = laneById.get(node.laneId)
        const participant = lane && participantById.get(lane.participantId)
        const location = [lane ? `${lane.label} (${lane.id})` : node.laneId, participant && `${participant.label} (${participant.id})`].filter(Boolean)
        const presentation = describeProcessNode(node)
        let details = [presentation.kind, presentation.detail, node.detail]
        if (node.kind === 'subprocess') details = [...details, `Graph: ${node.childGraphId}`]
        if (node.kind === 'event' && node.attachedTo) details = [...details, `Attached to ${labelNode(node.attachedTo)}`, node.interrupting ? 'Interrupting' : 'Non-interrupting']
        if (node.kind === 'gateway' && node.pairId) details = [...details, `Paired with ${labelNode(node.pairId)}`]
        return [node.id, node.label, node.kind, location.join(' · '), details.filter(Boolean).join(' · '), formatEvidence(node.annotation)]
      }),
    },
    {
      title: 'Connections', columns: ['ID', 'Label', 'Kind', 'From', 'To', 'Condition', 'Default', 'Details', 'Evidence'],
      rows: edges.map((edge) => [
        edge.id, edge.label, edge.kind, labelNode(edge.from), labelNode(edge.to),
        edge.kind === 'sequence' ? edge.condition ?? '—' : '—',
        edge.kind === 'sequence' && edge.default ? 'Yes' : '—',
        edge.detail ?? '—',
        formatEvidence(edge.annotation),
      ]),
    },
    {
      title: 'Data operations', columns: ['ID', 'Element', 'Operation', 'Data object', 'Description', 'Evidence'],
      rows: nodes.flatMap((node) => {
        const entries = touchpointsByNode.get(node.id)
        if (!entries) return [['—', labelNode(node.id), 'Unknown', '—', 'Operation not provided', 'Evidence not provided']]
        return entries.map(({ touchpoint, object }) => [
          touchpoint.id, labelNode(node.id), touchpoint.operation, object ? `${object.label} (${object.id})` : touchpoint.dataId ?? '—',
          touchpoint.label ?? '—', formatEvidence(touchpoint.annotation),
        ])
      }),
    },
    {
      title: 'Data objects', columns: ['ID', 'Label', 'Kind', 'Locator', 'Grain', 'Description', 'Evidence'],
      rows: dataObjects.map((data) => [data.id, data.label, data.kind, data.locator ?? 'Unknown', data.grain ?? 'Unknown', data.detail ?? '—', formatEvidence(data.annotation)]),
    },
    {
      title: 'Rules', columns: ['ID', 'Label', 'Statement', 'Subjects', 'Evidence'],
      rows: rules.map((rule) => [rule.id, rule.label, rule.statement, rule.subjectIds.map(labelNode).join(', '), formatEvidence(rule.annotation)]),
    },
    {
      title: 'Evidence', columns: ['ID', 'Label', 'Kind', 'Status', 'Source namespace / ID / revision', 'Summary'],
      rows: model.evidence.filter((evidence) => evidenceIds.has(evidence.id)).map((evidence) => [evidence.id, evidence.label, evidence.kind, evidence.status, formatScope(evidence.source), evidence.summary ?? '—']),
    },
  ]

  return {
    title: model.title,
    context: [
      model.caption ?? '', `Model: ${formatScope(model.identity)}`, `Basis: ${model.basis}`,
      `Scope: ${model.scope.description}`, model.scope.population && `Population: ${model.scope.population}`,
      model.scope.asOf && `As of: ${model.scope.asOf}`,
      graph ? `Graph: ${graph.label} (${graph.id}) · ${graph.completeness}` : `Graph: ${graphId}`,
      graph?.annotation && `Graph evidence: ${formatEvidence(graph.annotation)}`,
    ].filter((value): value is string => !!value),
    tables,
  }
}

function rect(bounds: Bounds, properties: string): string {
  return `<rect x="${bounds.x}" y="${bounds.y}" width="${bounds.width}" height="${bounds.height}" ${properties}/>`
}

function textLines(lines: readonly string[], x: number, y: number, step: number, properties: string): string {
  if (!lines.length) return ''
  const spans = lines.map((line, index) => `<tspan x="${x}" y="${y + index * step}">${escape(line)}</tspan>`).join('')
  return `<text ${properties}>${spans}</text>`
}

function heading(lines: readonly string[], bounds: Bounds, palette: Palette, weight = 600): string {
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + (bounds.height - lines.length * 16) / 2 + 12
  return textLines(lines, x, y, 16, `fill="${palette.ink}" font-size="13" font-weight="${weight}" text-anchor="middle"`)
}

function renderShape(shape: Shape, palette: Palette): string {
  const node = shape.node
  const style = processNodeShape(shape)
  const presentation = describeProcessNode(node)
  const strokeWidth = node.kind === 'event' && node.phase === 'end' ? 3 : 1.5
  const dashed = node.kind === 'unknown' || node.kind === 'event' && node.phase === 'boundary' && node.interrupting === false
  const fill = `fill="${palette.fill}" stroke="${palette.border}" stroke-width="${strokeWidth}"${dashed ? ' stroke-dasharray="4 3"' : ''}`
  let artwork: string
  switch (style.kind) {
    case 'circle':
      artwork = `<circle cx="${style.cx}" cy="${style.cy}" r="${style.r}" ${fill}/>`
      if (node.kind === 'event' && (node.phase === 'intermediate' || node.phase === 'boundary')) {
        artwork += `<circle cx="${style.cx}" cy="${style.cy}" r="${style.r - 4}" fill="none" stroke="${palette.border}"/>`
      }
      break
    case 'polygon':
      artwork = `<polygon points="${style.points}" ${fill}/>`
      break
    case 'rect':
      artwork = rect(style, `rx="${style.rx}" ${fill}`)
      break
  }
  if (presentation.glyph) {
    const x = shape.bounds.x + shape.bounds.width / 2
    const y = shape.bounds.y + shape.bounds.height / 2
    artwork += `<text x="${x}" y="${y}" dominant-baseline="central" text-anchor="middle" fill="${palette.ink}" font-size="17">${escape(presentation.glyph)}</text>`
  }
  const x = shape.labelBounds.x + shape.labelBounds.width / 2
  let y = shape.labelBounds.y + 14
  const label = textLines(shape.labelLines, x, y, 18, `fill="${palette.ink}" font-size="14" font-weight="600" text-anchor="middle"`)
  y += shape.labelLines.length * 18
  const description = textLines(shape.detailLines, x, y, 15, `fill="${palette.muted}" font-size="12" text-anchor="middle"`)
  y += shape.detailLines.length * 15
  const subtitle = textLines(processNodeSubtitle(node), x, y, 16, `fill="${palette.muted}" font-size="11" text-anchor="middle"`)
  return `<g data-node-id="${escape(node.id)}"><title>${escape(`${node.label} · ${presentation.kind}`)}</title>${artwork}${label}${description}${subtitle}</g>`
}

function renderRoute(route: Route, palette: Palette): string {
  const path = processRoutePath(route.points)
  const tip = route.points.at(-1)
  const previous = route.points.at(-2)
  const color = palette[route.markerKind]
  let arrow = ''
  if (tip && previous) {
    const length = Math.hypot(tip.x - previous.x, tip.y - previous.y) || 1
    const ux = (tip.x - previous.x) / length
    const uy = (tip.y - previous.y) / length
    const x = tip.x - ux * 9
    const y = tip.y - uy * 9
    const fill = route.markerKind === 'message' ? `fill="${palette.background}" stroke="${color}"` : `fill="${color}"`
    arrow = `<polygon ${fill} points="${tip.x},${tip.y} ${x + uy * 4},${y - ux * 4} ${x - uy * 4},${y + ux * 4}"/>`
  }
  const dash = route.markerKind === 'message' ? '7 5' : route.markerKind === 'exception' ? '3 3' : undefined
  const label = `${describeProcessEdge(route.edge, route.markerKind === 'exception')} · ${route.labelLines.join(' ')}`
  return `<g data-edge-id="${escape(route.edgeId)}"><title>${escape(label)}</title><path d="${path}" fill="none" stroke="${color}" stroke-width="1.8"${dash ? ` stroke-dasharray="${dash}"` : ''}/>${arrow}</g>`
}

function renderRouteLabel(route: Route, palette: Palette): string {
  if (!route.labelBounds) return ''
  const bounds = route.labelBounds
  const lines = route.legendNumber === undefined ? route.labelLines : [String(route.legendNumber)]
  return `<g aria-hidden="true">${rect(bounds, `rx="4" fill="${palette.fill}" stroke="${palette.border}" stroke-width="0.8"`)}${heading(lines, bounds, palette, 500)}</g>`
}

function layoutElements(layout: ProcessLayout, palette: Palette): { markup: string; extent: Bounds } {
  const pools = layout.pools.map((pool) => `<g data-participant-id="${escape(pool.participantId)}">${rect(pool.bounds, `rx="6" fill="${palette.pool}" stroke="${palette.border}"`)}${rect(pool.headerBounds, `fill="${palette.pool}"`)}${heading(pool.labelLines, pool.headerBounds, palette)}</g>`).join('')
  const lanes = layout.lanes.map((lane) => `<g data-lane-id="${escape(lane.laneId)}">${rect(lane.bounds, `fill="${palette.lane}" stroke="${palette.border}"`)}${rect(lane.headerBounds, `fill="${palette.pool}"`)}${heading(lane.labelLines, lane.headerBounds, palette)}</g>`).join('')
  const routes = layout.routes.map((route) => renderRoute(route, palette)).join('')
  const shapes = layout.shapes.map((shape) => renderShape(shape, palette)).join('')
  const labels = layout.routes.map((route) => renderRouteLabel(route, palette)).join('')
  let legend = ''
  let height = layout.extent.height
  const rows = layout.routes.filter((route) => route.legendNumber !== undefined)
  if (rows.length) {
    const x = layout.extent.x + 16
    let y = layout.extent.y + height + 20
    legend = textLines(['Connection labels'], x, y, 16, `fill="${palette.ink}" font-size="14" font-weight="600"`)
    for (const route of rows) {
      y += 18
      const lines = wrapLabel(`${route.legendNumber}. ${route.labelLines.join(' ')}`, layout.extent.width - 32, 12)
      legend += textLines(lines, x, y, 16, `fill="${palette.ink}" font-size="12"`)
      y += (lines.length - 1) * 16
    }
    height = y - layout.extent.y + 18
  }
  return { markup: `${pools}${lanes}${shapes}${routes}${labels}${legend}`, extent: { ...layout.extent, height } }
}

function fallbackElements(alt: string, palette: Palette): { markup: string; extent: Bounds } {
  const width = 520
  const lines = ['Diagram layout unavailable', ...wrapLabel(alt, width - 32, 14)]
  return {
    markup: textLines(lines, 16, 24, 20, `fill="${palette.ink}" font-size="14"`),
    extent: { x: 0, y: 0, width, height: lines.length * 20 + 20 },
  }
}

function renderSvg(layout: ProcessLayout, summary: SemanticSummary, options: ProcessStaticOptions, standalone: boolean): string {
  const palette = options.theme === 'dark' ? palettes.dark : palettes.light
  const { markup, extent } = layout.fallback ? fallbackElements(options.alt, palette) : layoutElements(layout, palette)
  const description = standalone ? [
    summary.title, ...summary.context, ...layout.diagnostics.map((issue) => issue.message),
    ...summary.tables.flatMap(({ title, columns, rows }) => [title, ...rows.map((row) => row.map((cell, index) => `${columns[index]}: ${cell}`).join(' · '))]),
  ].join('\n') : summary.title
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${extent.width}" height="${extent.height}" viewBox="${extent.x} ${extent.y} ${extent.width} ${extent.height}" role="img" font-family="system-ui, sans-serif">` +
    `<title>${escape(options.alt)}</title><desc>${escape(description)}</desc>${rect(extent, `fill="${palette.background}"`)}${markup}</svg>`
}

function renderTable({ title, columns, rows }: Table): string {
  const headings = columns.map((column) => `<th scope="col">${escape(column)}</th>`).join('')
  const body = rows.length
    ? rows.map(([id, ...cells]) => `<tr><th scope="row">${escape(id)}</th>${cells.map((cell) => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${columns.length}">None provided</td></tr>`
  return `<div class="md-process-table-scroll"><table><caption>${escape(title)}</caption><thead><tr>${headings}</tr></thead><tbody>${body}</tbody></table></div>`
}

/** Serialize an already validated model as a standalone, accessible SVG. */
export function renderProcessSvg(model: ProcessModelV1, options: ProcessStaticOptions): string {
  const layout = layoutProcess(model, options)
  return renderSvg(layout, summarize(model, layout.graphId), options, true)
}

/** Serialize an already validated model as an HTML figure with a semantic alternative. */
export function renderProcessHtml(model: ProcessModelV1, options: ProcessStaticOptions): string {
  const layout = layoutProcess(model, options)
  const summary = summarize(model, layout.graphId)
  const metadata = summary.context.map((line) => `<li>${escape(line)}</li>`).join('')
  const diagnostics = layout.diagnostics.length ? `<ul>${layout.diagnostics.map((issue) => `<li>${escape(issue.message)}</li>`).join('')}</ul>` : ''
  const graphic = layout.fallback ? '<p>Diagram layout unavailable. The tables show the selected graph.</p>' : `<div class="md-process-table-scroll" style="overflow:auto" aria-hidden="true">${renderSvg(layout, summary, options, false)}</div>`
  return `<figure class="md-process-static" data-process-graph="${escape(layout.graphId)}" data-process-revision="${escape(model.identity.revision)}">` +
    `<figcaption><strong>${escape(summary.title)}</strong><p>${escape(options.alt)}</p></figcaption>${graphic}${diagnostics}<ul>${metadata}</ul>${summary.tables.map(renderTable).join('')}</figure>`
}
