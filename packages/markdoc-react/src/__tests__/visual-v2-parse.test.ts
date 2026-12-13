import { describe, expect, it } from 'vitest'
import { NEW_VISUAL_TYPES, parseArticleVisualSpecV2 } from '../section-visual/parse-v2'
import { INVALID_V2_FIXTURES, VALID_V2_FIXTURES } from '../section-visual/fixtures'

function invalidSpec(name: string): unknown {
  const fixture = INVALID_V2_FIXTURES.find((entry) => entry.name === name)
  if (!fixture) throw new Error('missing invalid fixture: ' + name)
  return fixture.spec
}

function firstCode(spec: unknown): string {
  const result = parseArticleVisualSpecV2(spec)
  if (result.ok) throw new Error('expected parse failure')
  return result.issues[0].code
}

const cycleBase = {
  type: 'cycle',
  title: 'Cycle',
  nodes: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  edges: [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'a' },
  ],
}

describe('semantic v2 fixtures', () => {
  for (const fixture of VALID_V2_FIXTURES) {
    it('accepts ' + fixture.name, () => {
      const result = parseArticleVisualSpecV2(fixture.spec)
      expect(result.ok, JSON.stringify(result)).toBe(true)
    })
  }

  for (const fixture of INVALID_V2_FIXTURES) {
    it('rejects ' + fixture.name, () => {
      const result = parseArticleVisualSpecV2(fixture.spec)
      expect(result.ok, fixture.reason).toBe(false)
    })
  }

  it('covers every v2 type with valid and invalid fixtures', () => {
    const validTypes = new Set(VALID_V2_FIXTURES.map((fixture) => fixture.spec.type))
    const invalidTypes = new Set(
      INVALID_V2_FIXTURES.map((fixture) => (fixture.spec as { type?: unknown }).type),
    )
    for (const type of NEW_VISUAL_TYPES) {
      expect(validTypes).toContain(type)
      expect(invalidTypes).toContain(type)
    }
  })
})

describe('semantic v2 parser edge cases', () => {
  it('accepts a cycle self-loop', () => {
    const result = parseArticleVisualSpecV2({
      ...cycleBase,
      edges: [
        { from: 'a', to: 'a', label: 'self' },
        { from: 'a', to: 'b' },
      ],
    })
    expect(result.ok).toBe(true)
  })

  it('accepts bidirectional and parallel cycle edges', () => {
    const result = parseArticleVisualSpecV2({
      ...cycleBase,
      edges: [
        { from: 'a', to: 'b', label: 'forward', polarity: '+' },
        { from: 'b', to: 'a', label: 'backward', polarity: '-' },
        { from: 'a', to: 'b', label: 'parallel', polarity: 'unknown' },
      ],
    })
    expect(result.ok).toBe(true)
  })

  it('accepts tied bottleneck minimum ratios', () => {
    const result = parseArticleVisualSpecV2({
      type: 'bottleneck',
      title: 'Tied minimum',
      unit: 'items',
      stages: [
        { id: 'a', label: 'A', capacity: 10, required: 2 },
        { id: 'b', label: 'B', capacity: 20, required: 4 },
        { id: 'c', label: 'C', capacity: 30, required: 1 },
      ],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const spec = result.spec as Extract<typeof result.spec, { type: 'bottleneck' }>
    const ratios = spec.stages.map((stage) => stage.capacity / stage.required)
    expect(Math.min(...ratios)).toBe(5)
    expect(ratios.filter((ratio) => ratio === 5)).toHaveLength(2)
  })

  it('keeps heatmap null cells distinct from zero', () => {
    const fixture = VALID_V2_FIXTURES.find((entry) => entry.name === 'heatmap-numeric-null-missing')
    if (!fixture) throw new Error('missing heatmap fixture')
    const result = parseArticleVisualSpecV2(fixture.spec)
    expect(result.ok).toBe(true)
    if (!result.ok || result.spec.type !== 'heatmap') throw new Error('expected heatmap')
    const missing = result.spec.cells.find((cell) => cell.row === 'mon' && cell.column === 'pm')
    const zero = result.spec.cells.find((cell) => cell.row === 'tue' && cell.column === 'am')
    expect(missing?.value).toBeNull()
    expect(zero?.value).toBe(0)
    expect(missing?.value).not.toBe(zero?.value)
  })

  it('requires an explicit residual in decomposition totals and child sums', () => {
    const withoutResidual = parseArticleVisualSpecV2({
      type: 'decomposition',
      title: 'Parts',
      mode: 'quantitative',
      total: { label: 'Total', value: 100 },
      parts: [
        { label: 'A', value: 60 },
        { label: 'B', value: 30 },
      ],
    })
    expect(withoutResidual.ok).toBe(false)
    if (!withoutResidual.ok) expect(withoutResidual.issues[0].message).toMatch(/residual/i)

    const withResidual = parseArticleVisualSpecV2({
      type: 'decomposition',
      title: 'Parts',
      mode: 'quantitative',
      total: { label: 'Total', value: 100 },
      parts: [
        { label: 'A', value: 60 },
        { label: 'B', value: 30 },
        { label: 'Residual', value: 10 },
      ],
    })
    expect(withResidual.ok).toBe(true)

    const childMismatch = parseArticleVisualSpecV2({
      type: 'decomposition',
      title: 'Children',
      mode: 'quantitative',
      total: { label: 'Total', value: 100 },
      parts: [
        {
          label: 'A',
          value: 100,
          children: [
            { label: 'x', value: 40 },
            { label: 'y', value: 50 },
          ],
        },
      ],
    })
    expect(childMismatch.ok).toBe(false)
    if (!childMismatch.ok) expect(childMismatch.issues[0].message).toMatch(/residual/i)
  })

  it('rejects a bottleneck stage with required 0', () => {
    const result = parseArticleVisualSpecV2({
      type: 'bottleneck',
      title: 'Zero required',
      unit: 'items',
      stages: [{ id: 'a', label: 'A', capacity: 10, required: 0 }],
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.issues[0].code).toBe('required-positive')
  })

  it('still passes v1 specs through', () => {
    const result = parseArticleVisualSpecV2({
      type: 'cards',
      title: 'Old',
      items: [{ label: 'a' }, { label: 'b' }],
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.spec.type).toBe('cards')
  })

  it('preserves distribution series and point order', () => {
    const result = parseArticleVisualSpecV2({
      type: 'distribution',
      title: 'Order',
      axisLabel: 'x',
      basis: 'modeled',
      series: [
        {
          label: 'second input first',
          points: [
            { value: 5, density: 1 },
            { value: 1, density: 2 },
          ],
        },
      ],
    })
    expect(result.ok).toBe(false)

    const ordered = parseArticleVisualSpecV2({
      type: 'distribution',
      title: 'Order',
      axisLabel: 'x',
      basis: 'modeled',
      series: [
        {
          label: 'z',
          points: [
            { value: 1, density: 1 },
            { value: 5, density: 2 },
          ],
        },
        {
          label: 'a',
          points: [
            { value: 2, density: 3 },
            { value: 4, density: 4 },
          ],
        },
      ],
    })
    expect(ordered.ok).toBe(true)
    if (!ordered.ok || ordered.spec.type !== 'distribution') throw new Error('expected distribution')
    expect(ordered.spec.series.map((series) => series.label)).toEqual(['z', 'a'])
    expect(ordered.spec.series[0].points.map((point) => point.value)).toEqual([1, 5])
  })

  it('rejects unknown fields, non-finite numbers, and oversized arrays', () => {
    expect(parseArticleVisualSpecV2({ ...cycleBase, extra: true }).ok).toBe(false)
    expect(firstCode(invalidSpec('non-finite-density'))).toBe('schema')
    expect(
      parseArticleVisualSpecV2({
        type: 'cycle',
        title: 'Too many nodes',
        nodes: Array.from({ length: 41 }, (_, i) => ({ id: 'n' + i, label: 'N' + i })),
        edges: [{ from: 'n0', to: 'n1' }],
      }).ok,
    ).toBe(false)
    expect(firstCode(invalidSpec('oversized-distribution'))).toBe('schema')
  })

  it('uses distinguishable error codes for semantic failures', () => {
    expect(firstCode(invalidSpec('cycle-unknown-endpoint'))).toBe('unknown-endpoint')
    expect(firstCode(invalidSpec('distribution-negative-density'))).toBe('density-negative')
    expect(firstCode(invalidSpec('distribution-non-increasing-values'))).toBe('values-not-increasing')
    expect(firstCode(invalidSpec('bottleneck-required-zero'))).toBe('required-positive')
    expect(firstCode(invalidSpec('heatmap-unknown-cell'))).toBe('unknown-cell')
    expect(firstCode(invalidSpec('heatmap-out-of-range-cell'))).toBe('cell-out-of-range')
    expect(firstCode(invalidSpec('decomposition-child-sum-mismatch'))).toBe('child-sum')
    expect(firstCode(invalidSpec('decomposition-parts-sum-mismatch'))).toBe('parts-sum')
    expect(firstCode(invalidSpec('decomposition-structure-numeric-total'))).toBe('structure-numeric')
  })
})
