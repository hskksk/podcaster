export type Point = { x: number; y: number }
export type Bounds = { x: number; y: number; width: number; height: number }
export type Shape = 'rectangle' | 'circle' | 'diamond'

export function bounds(x: number, y: number, width: number, height: number): Bounds {
  return { x, y, width, height }
}

export function extent(items: readonly Bounds[]): Bounds {
  if (!items.length) return bounds(0, 0, 0, 0)
  const x = Math.min(...items.map(item => item.x))
  const y = Math.min(...items.map(item => item.y))
  return bounds(x, y, Math.max(...items.map(item => item.x + item.width)) - x,
    Math.max(...items.map(item => item.y + item.height)) - y)
}

export function intersectShapeRay(box: Bounds, shape: 'rectangle' | 'circle', target: Point): Point {
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const dx = target.x - x
  const dy = target.y - y
  if (!dx && !dy) return { x, y }
  if (shape === 'circle') {
    const radius = Math.min(box.width, box.height) / 2
    const length = Math.hypot(dx, dy)
    return { x: x + dx / length * radius, y: y + dy / length * radius }
  }
  const scale = Math.min(dx ? box.width / 2 / Math.abs(dx) : Infinity,
    dy ? box.height / 2 / Math.abs(dy) : Infinity)
  return { x: x + dx * scale, y: y + dy * scale }
}

/** Intersection at a given cross-axis offset, with an axis-aligned route leaving the shape. */
export function shapeAdvance(shape: Shape, halfAdvance: number, halfCross: number, offset: number): number {
  const ratio = Math.min(1, Math.abs(offset) / halfCross)
  switch (shape) {
    case 'circle': return halfAdvance * Math.sqrt(1 - ratio * ratio)
    case 'diamond': return halfAdvance * (1 - ratio)
    default: return halfAdvance
  }
}

export function overlaps(a: Bounds, b: Bounds, gap = 0): boolean {
  return a.x < b.x + b.width + gap && b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap && b.y < a.y + a.height + gap
}
