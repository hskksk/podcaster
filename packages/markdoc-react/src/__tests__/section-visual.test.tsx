import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  ArticleVisualView,
  SectionVisual,
  articleVisualEngine,
  type SectionVisualEnvelope,
  type VisualEngineDefinition,
} from '../index'
import { parseArticleVisualSpecV1 } from '../server'
import { validSpecList } from './fixtures/article-visual-v1'

describe('Article Visual engine', () => {
  it('renders a cards spec', () => {
    render(
      <ArticleVisualView
        alt="test alt"
        spec={{
          type: 'cards',
          title: 'Three pillars',
          items: [
            { label: 'Alpha', detail: 'one' },
            { label: 'Beta', detail: 'two' },
          ],
        }}
      />,
    )
    expect(screen.getByRole('figure', { name: 'Three pillars' })).toBeInTheDocument()
    expect(screen.getByText('test alt')).toBeInTheDocument()
    expect(screen.getByText('Three pillars')).toBeInTheDocument()
    expect(screen.getByText('Alpha')).toBeInTheDocument()
  })

  it('renders a pros_cons spec', () => {
    render(
      <ArticleVisualView
        alt="praise vs concern"
        spec={{
          type: 'pros_cons',
          title: 'Split reaction',
          sides: [
            { label: 'Pros', items: [{ label: 'Good design' }, { label: 'Runs apps' }] },
            { label: 'Cons', items: [{ label: 'Naming' }, { label: 'Lock-in' }] },
          ],
        }}
      />,
    )
    expect(screen.getByText('Good design')).toBeInTheDocument()
    expect(screen.getByText('Lock-in')).toBeInTheDocument()
    expect(screen.getByText('VS')).toBeInTheDocument()
    expect(document.querySelector('.article-visual__pros-cons-list[data-side="0"]')).toBeTruthy()
  })

  it('falls back to alt when engine version is unsupported', () => {
    render(
      <SectionVisual
        visual={{ engine: 'article-visual', engineVersion: '99', alt: 'fallback text', spec: {} }}
        engines={[articleVisualEngine as VisualEngineDefinition<unknown>]}
      />,
    )
    expect(screen.getByText('fallback text')).toBeInTheDocument()
  })

  it('renders every valid v1 spec through SectionVisual', () => {
    for (const { name, spec } of validSpecList) {
      const visual: SectionVisualEnvelope = {
        engine: 'article-visual',
        engineVersion: '1',
        alt: `${name} alt`,
        spec,
      }
      const { unmount } = render(
        <SectionVisual visual={visual} engines={[articleVisualEngine as VisualEngineDefinition<unknown>]} />,
      )
      expect(screen.getByRole('figure', { name: spec.title })).toBeInTheDocument()
      unmount()
    }
  })

  it('parses every valid v1 fixture', () => {
    for (const { name, spec } of validSpecList) {
      const result = parseArticleVisualSpecV1(spec)
      expect(result.ok, name).toBe(true)
    }
  })

  it('rejects duplicate flow node ids', () => {
    const spec = {
      type: 'flow',
      title: 'Duplicate ids',
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'a', label: 'B' },
        { id: 'c', label: 'C' },
      ],
      edges: [
        { from: 'a', to: 'c' },
        { from: 'a', to: 'c' },
      ],
    }
    expect(parseArticleVisualSpecV1(spec).ok).toBe(false)
  })

  it('rejects duplicate interaction actor ids', () => {
    const spec = {
      type: 'interaction',
      title: 'Duplicate actors',
      actors: [
        { id: 'a', label: 'A' },
        { id: 'a', label: 'B' },
      ],
      steps: [
        { from: 'a', to: 'a', label: 'one' },
        { from: 'a', to: 'a', label: 'two' },
      ],
    }
    expect(parseArticleVisualSpecV1(spec).ok).toBe(false)
  })
})
