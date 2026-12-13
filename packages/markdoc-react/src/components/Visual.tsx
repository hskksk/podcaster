import { VisualV2View } from '../section-visual/VisualV2View'
import { parseArticleVisualSpecV2 } from '../section-visual/parse-v2'
import { useMarkdocRuntime } from '../context/MarkdocProvider'
import { SectionVisual } from '../section-visual/SectionVisual'
import { articleVisualEngine } from '../section-visual/engine'
import type { SectionVisualEnvelope } from '../section-visual/types'
import type { VisualEngineDefinition } from '../section-visual/engine-types'

export function Visual({ visual, alt }: { visual?: SectionVisualEnvelope; alt?: string }) {
  const { theme } = useMarkdocRuntime()
  const fallbackAlt = typeof alt === 'string' && alt.trim() ? alt : 'Diagram unavailable'
  if (visual?.engineVersion === '2') {
    const parsed = parseArticleVisualSpecV2(visual.spec)
    if (parsed.ok) return <VisualV2View spec={parsed.spec} alt={visual.alt} theme={theme} />
    return <aside className="article-visual-fallback" role="note"><p>{visual.alt?.trim() ? visual.alt : fallbackAlt}</p><p>Invalid or unsupported visualization.</p></aside>
  }
  return visual
    ? <SectionVisual visual={visual} engines={[articleVisualEngine as VisualEngineDefinition<unknown>]} theme={theme} />
    : <aside className="article-visual-fallback" role="note"><p>{fallbackAlt}</p><p>Invalid or unsupported visualization.</p></aside>
}
