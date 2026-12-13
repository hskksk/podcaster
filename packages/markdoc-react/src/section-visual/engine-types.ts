import type { ComponentType } from 'react'

export type VisualEngineDefinition<T> = {
  id: string
  versions: readonly string[]
  parse(version: string, spec: unknown): T
  Component: ComponentType<{
    spec: T
    alt: string
    theme?: 'light' | 'dark'
  }>
}
