import { VisualV2View } from '../section-visual/VisualV2View'
import type { ArticleVisualSpecV2 } from '../section-visual/parse-v2'
import { useMarkdocRuntime } from '../context/MarkdocProvider'
import { SectionVisual } from '../section-visual/SectionVisual'
import { articleVisualEngine } from '../section-visual/engine'
import type { SectionVisualEnvelope, VisualEngineDefinition } from '../section-visual/types'

export function Visual({ visual, alt }: { visual?: SectionVisualEnvelope; alt?: string }) {
  const { theme } = useMarkdocRuntime()
  if (visual?.engineVersion === '2') return <VisualV2View spec={visual.spec as ArticleVisualSpecV2} alt={visual.alt} theme={theme} />
  return visual
    ? <SectionVisual visual={visual} engines={[articleVisualEngine as VisualEngineDefinition<unknown>]} theme={theme} />
    : <aside className="article-visual-fallback" role="note"><p>{alt || 'Diagram unavailable'}</p><p>Invalid or unsupported visualization.</p></aside>
}
