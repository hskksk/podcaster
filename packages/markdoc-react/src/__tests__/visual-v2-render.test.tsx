import { renderToStaticMarkup } from 'react-dom/server'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MarkdocView } from '../index'
import { parseVisualSpec } from '../server'
import { layoutCycle } from '../section-visual/cycleLayout'
import { VisualV2View } from '../section-visual/VisualV2View'
import { VALID_V2_FIXTURES } from '../section-visual/fixtures'
import type { NewVisualSpec } from '../section-visual/parse-v2'

function fixture(name: string): NewVisualSpec {
  const found = VALID_V2_FIXTURES.find((item) => item.name === name)
  if (!found) throw new Error(`missing fixture ${name}`)
  return found.spec
}

function overlap(a: { x: number; y: number; width: number; height: number }, b: typeof a) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

describe('cycle layout', () => {
  const spec = fixture('cycle-self-loop-bidirectional-japanese') as Extract<NewVisualSpec, { type: 'cycle' }>

  it('keeps independent nodes in the same layer apart', () => {
    const layout = layoutCycle({
      type: 'cycle',
      title: 'Independent',
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b' }],
    })
    const a = layout.nodes.find((node) => node.id === 'a')!
    const b = layout.nodes.find((node) => node.id === 'b')!
    expect(overlap(a, b)).toBe(false)
    expect(a.x).not.toBe(b.x)
  })

  it('routes self-loops and bidirectional pairs separately', () => {
    const layout = layoutCycle(spec)
    const loops = layout.edges.filter((edge) => edge.kind === 'self')
    expect(loops.length).toBe(1)
    const rainToSoil = layout.edges.find((edge) => edge.from === 'rain' && edge.to === 'soil')!
    const soilToRain = layout.edges.find((edge) => edge.from === 'soil' && edge.to === 'rain')!
    expect(rainToSoil.kind).toBe('side')
    expect(soilToRain.kind).toBe('side')
    expect(rainToSoil.path).not.toBe(soilToRain.path)
    expect(layout.edges.filter((edge) => edge.from === 'rain' && edge.to === 'soil').length).toBe(2)
  })

  it('wraps long Japanese labels and keeps boxes inside the canvas', () => {
    const layout = layoutCycle(spec)
    const long = layout.nodes.find((node) => node.id === 'growth')!
    expect(long.lines.length).toBeGreaterThan(1)
    for (const node of layout.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0)
      expect(node.y).toBeGreaterThanOrEqual(0)
      expect(node.x + node.width).toBeLessThanOrEqual(layout.width)
      expect(node.y + node.height).toBeLessThanOrEqual(layout.height)
    }
  })

  it('is deterministic', () => {
    expect(JSON.stringify(layoutCycle(spec))).toBe(JSON.stringify(layoutCycle(spec)))
  })

  it('labels every drawn edge including self-loops', () => {
    const layout = layoutCycle(spec)
    for (const edge of layout.edges) {
      expect(edge.text).toBeTruthy()
      expect(edge.labelWidth).toBeGreaterThan(0)
    }
  })
})

describe('semantic v2 SSR', () => {
  for (const entry of VALID_V2_FIXTURES) {
    it(`renders ${entry.name} to static markup`, () => {
      const html = renderToStaticMarkup(<VisualV2View spec={entry.spec} alt={`${entry.name} summary`} />)
      expect(html).toContain(entry.spec.title)
      expect(html).toContain('md-visual')
      expect(html).toContain(`${entry.name} summary`)
    })
  }

  it('renders the same markup twice', () => {
    const spec = fixture('heatmap-numeric-null-missing')
    const one = renderToStaticMarkup(<VisualV2View spec={spec} alt="summary" />)
    const two = renderToStaticMarkup(<VisualV2View spec={spec} alt="summary" />)
    expect(one).toBe(two)
  })

  it('keeps missing heatmap cells distinct from zero', () => {
    const html = renderToStaticMarkup(
      <VisualV2View spec={fixture('heatmap-numeric-null-missing')} alt="heatmap" />,
    )
    expect(html).toContain('data-missing="true"')
    expect(html).toContain('>0<')
  })

  it('signals tied bottleneck minima', () => {
    render(<VisualV2View spec={fixture('bottleneck-tied-minimum')} alt="bottleneck" />)
    expect(screen.getByText(/2 工程が同率で最小/)).toBeInTheDocument()
    expect(screen.getAllByText('ボトルネック').length).toBe(2)
  })
})

describe('visual v2 through Markdoc', () => {
  const source = (json: unknown) => [
    'Before',
    '',
    '{% visual engine="article-visual" version="2" alt="Semantic summary" %}',
    '',
    '```json',
    JSON.stringify(json),
    '```',
    '',
    '{% /visual %}',
    '',
    'After',
  ].join('\n')

  it('parses and renders a v2 payload', () => {
    const spec = fixture('decomposition-quantitative-residual')
    expect(parseVisualSpec('article-visual', '2', 'Semantic summary', JSON.stringify(spec)).ok).toBe(true)
    render(<MarkdocView source={source(spec)} />)
    expect(screen.getByText(spec.title)).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })

  it('falls back to alt for an invalid v2 payload but keeps the article', () => {
    render(
      <MarkdocView
        source={source({
          type: 'cycle',
          title: 'Broken',
          nodes: [{ id: 'a', label: 'A' }],
          edges: [{ from: 'a', to: 'missing' }],
        })}
      />,
    )
    expect(screen.getByText('Semantic summary')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })
})
