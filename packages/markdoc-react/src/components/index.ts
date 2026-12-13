import type { ComponentType } from 'react'
import { Model } from './Model'
import { Process } from './Process'
import { Graphics } from './Graphics'
import { Visual } from './Visual'
import { Badge } from './Badge'
import { Callout } from './Callout'
import { CodeFence } from './CodeFence'
import { Details } from './Details'
import { Chart } from './Chart'
import { Diagram } from './Diagram'
import { Graph } from './Graph'
import { Heading } from './Heading'
import { Kbd } from './Kbd'
import { Math } from './Math'
import { Tab, Tabs } from './Tabs'

/* Markdoc passes tag attributes as arbitrary props, so the component map is intentionally loose. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type MarkdocComponentMap = Record<string, ComponentType<any>>

export const builtinComponents: MarkdocComponentMap = {
  Model,
  Process,
  Graphics,
  Visual,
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
}

export { Model, Process, Graphics, Visual, Badge, Callout, Chart, CodeFence, Details, Diagram, Graph, Heading, Kbd, Math, Tab, Tabs }
