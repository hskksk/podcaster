export { MarkdocView, type MarkdocViewProps } from './renderer/MarkdocView'

export { MarkdocMinimap, type MarkdocMinimapProps } from './minimap/MarkdocMinimap'
export { MarkdocReader, type MarkdocReaderProps, type MinimapVariant } from './minimap/MarkdocReader'
export { MarkdocTreemap, type MarkdocTreemapProps, type TreemapMode, type TreemapTheme } from './treemap/MarkdocTreemap'
export { mockTreemapAi } from './treemap/mockAi'
export { mountTreemap, buildTreemapLinks } from './treemap/legacyMount'
export { parseTreemapDocument, flattenTreemapNodes } from './treemap/api'
export { extractMinimapOutline } from './minimap/extractOutline'
export { createMockMinimapLabeler } from './minimap/mockLabeler'
export type { MinimapBlockKind, MinimapLabeler, MinimapOutline, MinimapSection } from './minimap/types'

export { MarkdocProvider, useMarkdocRuntime, type MarkdocRuntime } from './context/MarkdocProvider'

export { createMarkdocConfig } from './config/createConfig'
export { builtinNodes } from './config/nodes'
export { builtinTags } from './config/tags'
export type { CreateMarkdocConfigOptions, FenceTagMode, MarkdocExtensions } from './config/types'

export { builtinComponents, type MarkdocComponentMap } from './components'
export {
  Badge,
  Callout,
  CodeFence,
  Details,
  Chart,
  Diagram,
  Graph,
  Heading,
  Kbd,
  Math,
  Tab,
  Tabs,
} from './components'

export { childText } from './childText'
export { slugify } from './slugify'

export { createMermaidRenderer, type MermaidLike, type MermaidRenderResult } from './adapters/mermaid'
export { createD2Renderer, type D2CompileResult, type D2Like } from './adapters/d2'
export { createChartRenderer, createGraphRenderer } from './adapters/vizMount'
export { createEChartsChartHandler, type EChartsInstanceLike, type EChartsLike } from './adapters/echarts'
export {
  createVegaLiteChartHandler,
  normalizeVegaLiteSpec,
  type VegaEmbedLike,
  type VegaEmbedResultLike,
} from './adapters/vegaLite'
export { createCytoscapeGraphHandler, type CytoscapeInstanceLike, type CytoscapeLike } from './adapters/cytoscape'
export { createHighlightJsRenderer, type HighlightJsLike } from './adapters/highlightjs'
export { createShikiRenderer, type ShikiHighlighterLike, type ShikiRendererOptions } from './adapters/shiki'
export { createKatexRenderer, type KatexLike } from './adapters/katex'
export type {
  DiagramInput,
  DiagramRenderer,
  DiagramResult,
  DiagramTheme,
  DiagramType,
  ChartEngine,
  ChartHandler,
  ChartInput,
  ChartRenderer,
  GraphEngine,
  GraphHandler,
  GraphInput,
  GraphRenderer,
  Highlighter,
  HighlightInput,
  HighlightResult,
  MathInput,
  MathRenderer,
  VizHandle,
  VizHandlerContext,
  VizMountResult,
} from './adapters/types'

export { SectionVisual, type SectionVisualProps } from './section-visual/SectionVisual'
export { articleVisualEngine } from './section-visual/engine'
export { ArticleVisualView } from './section-visual/ArticleVisualView'
export type { ArticleVisualSpecV1, SectionVisualEnvelope } from './section-visual/types'
export type { VisualEngineDefinition } from './section-visual/engine-types'
export { Visual } from './components/Visual'

export { Graphics } from './components/Graphics'
export { GRAPHICS_LIMITS, type GraphicsSpec } from './graphics/schema'

export { Model } from './components/Model'
export { Process, type ProcessProps } from './components/Process'
export type { ModelSpec } from './model/schema'

export type * from './process/types'
export { ProcessDiagram, type ProcessDiagramProps } from './process/views/ProcessDiagram'
export { ProcessView, type ProcessViewProps, type ProcessViewState, type ProcessSelection } from './process/ProcessView'
export { ProcessDataView, type ProcessDataViewProps } from './process/views/ProcessDataView'
export { ProcessEvidenceView, type ProcessEvidenceViewProps } from './process/views/ProcessEvidenceView'
export { ProcessAnalysisView, type ProcessAnalysisViewProps } from './process/views/ProcessAnalysisView'
export { ProcessDiffView, type ProcessDiffViewProps, type ProcessDiffSelection } from './process/views/ProcessDiffView'
export { ProcessTraceView, type ProcessTraceViewProps } from './process/views/ProcessTraceView'
