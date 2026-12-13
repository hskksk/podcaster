import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MarkdocView } from '../index'
import { parseVisualSpec } from '../server'

const payload = JSON.stringify({type:'cards',title:'Inline visual',items:[{label:'Alpha'},{label:'Beta'}]})
const source = (version: string, json: string) => [
  'Before', '', '{% visual engine="article-visual" version="'+version+'" alt="Diagram summary" %}', '',
  '```json', json, '```', '', '{% /visual %}', '', 'After',
].join('\n')

describe('inline visual', () => {
  it('validates and renders existing v1 content', () => {
    expect(parseVisualSpec('article-visual','1','Diagram summary',payload).ok).toBe(true)
    render(<MarkdocView source={source('1',payload)} />)
    expect(screen.getByText('Inline visual')).toBeInTheDocument()
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })
  it('keeps surrounding text with an unsupported version', () => {
    render(<MarkdocView source={source('99',payload)} />)
    expect(screen.getByText('Diagram summary')).toBeInTheDocument()
    expect(screen.getByText('After')).toBeInTheDocument()
  })
  it('rejects prototype keys, malformed JSON and oversized input', () => {
    for (const bad of ['{"__proto__":{}}', '{', ' '.repeat(65537)]) {
      expect(parseVisualSpec('article-visual','1','alt',bad).ok).toBe(false)
    }
  })
})
