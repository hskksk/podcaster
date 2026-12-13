/**
 * Server / RSC-safe entry (no `"use client"`). Use for `Markdoc.parse` +
 * `transform` in Next.js App Router and other server runtimes, where importing
 * the client entry would pull React components and adapters into the bundle.
 */
export { createMarkdocConfig } from './config/createConfig'
export { builtinNodes, createFenceSchema } from './config/nodes'
export { builtinTags } from './config/tags'
export type { CreateMarkdocConfigOptions, FenceTagMode, MarkdocExtensions } from './config/types'
export { childText } from './childText'
export { slugify } from './slugify'
export { extractMinimapOutline } from './minimap/extractOutline'
export type { MinimapBlockKind, MinimapOutline, MinimapSection } from './minimap/types'

export * from './section-visual/section-visual-server'
export { parseVisualSpec, type VisualResult } from './section-visual/parse-visual'

export { parseArticleVisualSpecV2, NEW_VISUAL_TYPES, type ArticleVisualSpecV2 } from './section-visual/parse-v2'

export { parseGraphicsSpec, GRAPHICS_LIMITS, type GraphicsSpec } from './graphics/schema'

export { parseModelSpec, type ModelSpec } from './model/schema'
export { parseExpression, compileExpressions, evaluateExpression } from './model/expression'

export { validateDocumentVisualizations, type DocumentVisualIssue } from './visualization/validate-document'

export * from './process/server'
