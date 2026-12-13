import { ARTICLE_VISUAL_ENGINE, parseArticleVisualSpecV1 } from './parse-v1'

import { parseArticleVisualSpecV2 } from './parse-v2'

export type VisualResult =
  | { ok: true; spec: { engine: string; engineVersion: string; alt: string; spec: unknown } }
  | { ok: false; issues: { path: string; code: string; message: string }[] }

const fail = (path: string, code: string, message: string): VisualResult =>
  ({ ok: false, issues: [{ path, code, message }] })

export function parseVisualSpec(engine: unknown, version: unknown, alt: unknown, source: unknown): VisualResult {
  if (engine !== ARTICLE_VISUAL_ENGINE || (version !== '1' && version !== '2')) return fail('version', 'unsupported', 'Unsupported visual engine or version')
  if (typeof alt !== 'string' || !alt.trim() || alt.length > 240) return fail('alt', 'invalid', 'Alt text required (1–240 characters)')
  if (typeof source !== 'string' || source.length > 65536 || new TextEncoder().encode(source).length > 65536) return fail('source', 'invalid', 'Expected JSON fence within 64 KiB')
  try {
    const value: unknown = JSON.parse(source)
    const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }]
    while (stack.length) {
      const { value: item, depth } = stack.pop()!
      if (depth > 8) return fail('source', 'depth', 'Nesting limit exceeded')
      if (typeof item === 'number' && !Number.isFinite(item)) return fail('source', 'number', 'Non-finite number')
      if (item !== null && typeof item === 'object') {
        for (const [key, child] of Object.entries(item)) {
          if (['__proto__', 'prototype', 'constructor'].includes(key)) return fail('source', 'key', 'Forbidden key')
          stack.push({ value: child, depth: depth + 1 })
        }
      }
    }
    if (version === '2') {
      const parsed = parseArticleVisualSpecV2(value)
      if (!parsed.ok) return parsed
      return { ok: true, spec: { engine, engineVersion: version, alt, spec: JSON.parse(JSON.stringify(parsed.spec)) } }
    }
    const parsed = parseArticleVisualSpecV1(value)
    if (!parsed.ok) return fail('spec', 'schema', parsed.errors.join('; '))
    return { ok: true, spec: { engine, engineVersion: version, alt, spec: parsed.spec } }
  } catch {
    return fail('source', 'json', 'Invalid visual JSON')
  }
}
