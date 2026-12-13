import { bounds, overlaps, type Bounds, type Point } from '../../visualization/geometry/coordinates'
import { measureLabel, wrapLabel } from '../../visualization/geometry/text'
import type { ProcessLayout, ProcessRoute } from './types'

const LABEL_WIDTH = 200
const LABEL_FONT = 12
const LABEL_LINE = 16
const LABEL_GAP = 6

function linesFor(route: ProcessRoute): string[] {
  const { edge, markerKind } = route
  const text = [edge.label]
  if (edge.kind === 'sequence') {
    if (edge.condition) text.push(edge.condition)
    if (edge.default) text.push('Default')
    if (markerKind === 'exception') text.push('Exception')
  }
  return text.flatMap(line => wrapLabel(line, LABEL_WIDTH, LABEL_FONT, true))
}

type Segment = { from: Point; to: Point; horizontal: boolean; length: number; occupied: Bounds }

function segments(route: ProcessRoute): Segment[] {
  return route.points.slice(1).map((to, index) => {
    const from = route.points[index]
    const dx = Math.abs(from.x - to.x)
    const dy = Math.abs(from.y - to.y)
    const occupied = bounds(Math.min(from.x, to.x) - 1, Math.min(from.y, to.y) - 1, dx + 2, dy + 2)
    return { from, to, horizontal: from.y === to.y, length: dx + dy, occupied }
  })
}

function position(segments: Segment[], width: number, height: number, occupied: Bounds[], area: Bounds, inline = false): Bounds | undefined {
  for (const segment of segments) {
    const { from, to, horizontal, length } = segment
    if (length + 16 < (horizontal ? width : height)) continue
    for (const fraction of [.5, .25, .75, .1, .9, .35, .65, .18, .82]) {
      const x = from.x + (to.x - from.x) * fraction
      const y = from.y + (to.y - from.y) * fraction
      for (const side of inline ? [0] : [-1, 1]) {
        const left = horizontal || !side ? x - width / 2 : side < 0 ? x - width - LABEL_GAP : x + LABEL_GAP
        const top = !horizontal || !side ? y - height / 2 : side < 0 ? y - height - LABEL_GAP : y + LABEL_GAP
        const candidate = bounds(left, top, width, height)
        if (left < 6 || top < 6 || left + width > area.width - 6 || top + height > area.height - 6) continue
        if (!occupied.some(obstacle => (!inline || obstacle !== segment.occupied) && overlaps(candidate, obstacle, 2))) return candidate
      }
    }
  }
}

export function placeLabels(layout: Pick<ProcessLayout, 'pools' | 'lanes' | 'shapes' | 'routes' | 'extent'>): string[] {
  const { pools, lanes, shapes, routes, extent } = layout
  const occupied = [...pools, ...lanes].map(band => band.headerBounds)
  for (const shape of shapes) occupied.push(shape.bounds, shape.labelBounds)
  const routeSegments = routes.map(route => segments(route).sort((a, b) => b.length - a.length))
  for (const path of routeSegments) for (const segment of path) occupied.push(segment.occupied)
  const unplaced: string[] = []
  for (const [index, route] of routes.entries()) {
    const path = routeSegments[index]
    route.labelLines = linesFor(route)
    const width = Math.max(28, ...route.labelLines.map(line => measureLabel(line, LABEL_FONT) + 12))
    const height = route.labelLines.length * LABEL_LINE + 8
    let resolved = position(path, width, height, occupied, extent)
    if (!resolved) {
      route.legendNumber = index + 1
      const badgeWidth = route.legendNumber < 100 ? 24 : 30
      resolved = position(path, badgeWidth, 20, occupied, extent, true) ?? position(path, badgeWidth, 20, occupied, extent)
    }
    if (resolved) {
      route.labelBounds = resolved
      occupied.push(resolved)
    } else unplaced.push(route.edgeId)
  }
  return unplaced
}
