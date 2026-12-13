import type { Bounds, Point } from '../../visualization/geometry/coordinates'
import type { ProcessOrientation } from './types'

/** The time axis and the cross-lane axis, independent of reading orientation. */
export type Frame = { advance: number; cross: number; length: number; span: number }

export function frame(advance: number, cross: number, length: number, span: number): Frame {
  return { advance, cross, length, span }
}

export function axes(orientation: ProcessOrientation) {
  const topDown = orientation === 'top-down'
  return {
    size: (width: number, height: number) => topDown ? { length: height, span: width } : { length: width, span: height },
    bounds: ({ advance, cross, length, span }: Frame): Bounds => topDown
      ? { x: cross, y: advance, width: span, height: length }
      : { x: advance, y: cross, width: length, height: span },
    frame: ({ x, y, width, height }: Bounds): Frame => topDown
      ? frame(y, x, height, width) : frame(x, y, width, height),
    point: (advance: number, cross: number): Point => topDown ? { x: cross, y: advance } : { x: advance, y: cross },
  }
}

export type Axes = ReturnType<typeof axes>
