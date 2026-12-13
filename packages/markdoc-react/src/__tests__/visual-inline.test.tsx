import Markdoc from '@markdoc/markdoc'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  MarkdocView,
  SectionVisual,
  articleVisualEngine,
  type VisualEngineDefinition,
} from '../index'
import { createMarkdocConfig, parseVisualSpec } from '../server'
import { validArticleVisualSpecs, validSpecList, visualSource } from './fixtures/article-visual-v1'

const payload = JSON.stringify(validArticleVisualSpecs.cards)

function visualErrors(source: string) {
  const config = createMarkdocConfig()
  const ast = Markdoc.parse(source)
  return Markdoc.validate(ast, config).filter((entry) => entry.error.id.startsWith('visual-'))
}

describe('inline visual', () => {
  it('validates and renders existing v1 content', () => {
    expect(parseVisualSpec('article-visual', '1', 'Diagram summary', payload).ok).toBe(true)
    render(<MarkdocView source={visualSource(validArticleVisualSpecs.cards)} />)
    expect(screen.getByText('Three pillars')).toBeInTheDocument()
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })

  it('renders every valid v1 spec inline', () => {
    for (const { name, spec } of validSpecList) {
      const { unmount } = render(<MarkdocView source={visualSource(spec)} />)
      expect(screen.getByRole('figure', { name: spec.title }), name).toBeInTheDocument()
      expect(screen.getByText('After'), name).toBeInTheDocument()
      unmount()
    }
  })

  it('renders the same payload from a sidecar envelope and inline source', () => {
    const parsed = parseVisualSpec('article-visual', '1', 'Same payload', JSON.stringify(validArticleVisualSpecs.flow))
    if (!parsed.ok) throw new Error('fixture must parse')

    const { unmount } = render(
      <SectionVisual
        visual={parsed.spec}
        engines={[articleVisualEngine as VisualEngineDefinition<unknown>]}
      />,
    )
    expect(screen.getByRole('figure', { name: validArticleVisualSpecs.flow.title })).toBeInTheDocument()
    unmount()

    render(<MarkdocView source={visualSource(validArticleVisualSpecs.flow)} />)
    expect(screen.getByRole('figure', { name: validArticleVisualSpecs.flow.title })).toBeInTheDocument()
  })

  it('keeps surrounding text with an unsupported version', () => {
    render(<MarkdocView source={visualSource(validArticleVisualSpecs.cards, { version: '99' })} />)
    expect(screen.getByText('Diagram summary')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })

  it('keeps surrounding text with an invalid schema', () => {
    render(<MarkdocView source={visualSource({ type: 'cards', title: 'Too few', items: [{ label: 'One' }] })} />)
    expect(screen.getByText('Diagram summary')).toBeInTheDocument()
    expect(screen.getByText('Invalid or unsupported visualization.')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })

  it('falls back when the fence is not canonical JSON', () => {
    for (const fenceInfo of ['', 'js', 'yaml']) {
      const { unmount } = render(<MarkdocView source={visualSource(validArticleVisualSpecs.cards, { fenceInfo })} />)
      expect(screen.getByText('Diagram summary')).toBeInTheDocument()
      expect(screen.getByText('After')).toBeInTheDocument()
      unmount()
    }
  })

  it('accepts an uppercase JSON fence language', () => {
    render(<MarkdocView source={visualSource(validArticleVisualSpecs.cards, { fenceInfo: 'JSON' })} />)
    expect(screen.getByText('Three pillars')).toBeInTheDocument()
  })

  it('does not execute Markdoc syntax inside a process=false JSON fence', () => {
    const spec = {
      type: 'cards',
      title: 'Literal tags stay literal',
      items: [{ label: 'Use {% badge %}x{% /badge %} here' }, { label: 'Plain' }],
    }
    render(
      <MarkdocView
        source={visualSource(spec, { fenceInfo: 'json {% process=false %}' })}
      />,
    )
    expect(screen.getByText('After')).toBeInTheDocument()
    expect(document.querySelector('.markdoc-badge')).toBeNull()
  })

  it('rejects prototype keys, malformed JSON, oversized input, depth and non-finite numbers', () => {
    for (const bad of ['{"__proto__":{}}', '{', ' '.repeat(65537), '{"value":1e400}']) {
      expect(parseVisualSpec('article-visual', '1', 'alt', bad).ok).toBe(false)
    }

    let nested = '1'
    for (let i = 0; i < 10; i++) nested = `{"a":${nested}}`
    const depth = parseVisualSpec('article-visual', '1', 'alt', nested)
    expect(depth.ok).toBe(false)
    if (!depth.ok) expect(depth.issues[0].code).toBe('depth')

    const deepProto = JSON.parse('{"type":"cards","title":"t","items":[{"label":"A"},{"label":"B"}],"x":{"__proto__":{}}}')
    expect(parseVisualSpec('article-visual', '1', 'alt', JSON.stringify(deepProto)).ok).toBe(false)

    const oversized = JSON.stringify({
      type: 'cards',
      title: 'Oversized',
      items: [{ label: 'A' }, { label: 'B' }],
      pad: 'x'.repeat(66000),
    })
    expect(parseVisualSpec('article-visual', '1', 'alt', oversized).ok).toBe(false)
  })

  it('reports strict validation errors without blocking the document', () => {
    expect(visualErrors(visualSource(validArticleVisualSpecs.cards))).toEqual([])

    const invalid = visualErrors(visualSource({ type: 'cards', title: 'Too few', items: [{ label: 'One' }] }))
    expect(invalid.length).toBeGreaterThan(0)

    const unsupported = visualErrors(visualSource(validArticleVisualSpecs.cards, { version: '99' }))
    expect(unsupported.length).toBeGreaterThan(0)

    const badJson = visualErrors([
      '{% visual engine="article-visual" version="1" alt="alt" %}',
      '```json',
      '{',
      '```',
      '{% /visual %}',
    ].join('\n'))
    expect(badJson.length).toBeGreaterThan(0)
  })
})
