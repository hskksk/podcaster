import type { ArticleVisualSpecV1 } from '../../section-visual/types'

export const validArticleVisualSpecs: Record<string, ArticleVisualSpecV1> = {
  cards: {
    type: 'cards',
    title: 'Three pillars',
    caption: 'Parallel points without ordering.',
    items: [
      { label: 'Alpha', detail: 'first', icon: 'timer' },
      { label: 'Beta', detail: 'second', icon: 'document' },
      { label: 'Gamma', detail: 'third', emphasis: true },
    ],
  },
  sequence: {
    type: 'sequence',
    title: 'Request becomes a capability',
    mode: 'steps',
    items: [
      { label: 'Request' },
      { label: 'Verify' },
      { label: 'Issue', emphasis: true },
      { label: 'Expire' },
    ],
  },
  interaction: {
    type: 'interaction',
    title: 'Workspace brokers access',
    actors: [
      { id: 'employee', label: 'Employee' },
      { id: 'workspace', label: 'Workspace' },
      { id: 'gatekeeper', label: 'Gatekeeper' },
    ],
    steps: [
      { from: 'employee', to: 'workspace', label: 'request' },
      { from: 'workspace', to: 'gatekeeper', label: 'check' },
      { from: 'gatekeeper', to: 'workspace', label: 'grant' },
    ],
  },
  comparison: {
    type: 'comparison',
    title: 'Standing keys vs short-lived capabilities',
    sides: [{ label: 'Standing' }, { label: 'Short-lived', emphasis: true }],
    rows: [
      { axis: 'Lifetime', cells: [{ label: 'Until revoked' }, { label: 'Task duration' }] },
      { axis: 'Leak', cells: [{ label: 'Long abuse' }, { label: 'Expires quickly' }] },
    ],
  },
  pros_cons: {
    type: 'pros_cons',
    title: 'Split reaction',
    sides: [
      {
        label: 'Pros',
        items: [{ label: 'Good design' }, { label: 'Runs apps' }],
      },
      {
        label: 'Cons',
        emphasis: true,
        items: [{ label: 'Naming' }, { label: 'Lock-in' }],
      },
    ],
  },
  hierarchy: {
    type: 'hierarchy',
    title: 'Control plane bundles features',
    root: {
      label: 'Control plane',
      children: [
        { label: 'Identity', children: [{ label: 'Tokens' }] },
        { label: 'Policy' },
        { label: 'Audit' },
      ],
    },
  },
  flow: {
    type: 'flow',
    title: 'Only allowed capabilities reach services',
    nodes: [
      { id: 'request', label: 'Request', icon: 'person' },
      { id: 'policy', label: 'Policy', emphasis: true, icon: 'shield' },
      { id: 'capability', label: 'Capability' },
      { id: 'service', label: 'Service', icon: 'database' },
    ],
    edges: [
      { from: 'request', to: 'policy' },
      { from: 'policy', to: 'capability', label: 'allow' },
      { from: 'capability', to: 'service' },
    ],
  },
  matrix: {
    type: 'matrix',
    title: 'Narrow both duration and scope',
    xAxis: { low: 'Narrow scope', high: 'Wide scope' },
    yAxis: { low: 'Short', high: 'Long' },
    items: [
      { label: 'Short-lived capability', quadrant: 'low-low', emphasis: true },
      { label: 'Admin key', quadrant: 'high-high' },
    ],
  },
  chart: {
    type: 'chart',
    title: 'Shorten credential lifetime',
    variant: 'bar',
    unit: 'min',
    values: [
      { label: 'Standing key', value: 1440 },
      { label: 'Short-lived capability', value: 15, emphasis: true },
    ],
  },
}

export const validSpecList = Object.entries(validArticleVisualSpecs).map(([name, spec]) => ({
  name,
  spec,
}))

export function visualSource(
  spec: unknown,
  options: { version?: string; alt?: string; fenceInfo?: string; before?: string; after?: string } = {},
): string {
  const {
    version = '1',
    alt = 'Diagram summary',
    fenceInfo = 'json',
    before = 'Before',
    after = 'After',
  } = options
  return [
    before,
    '',
    `{% visual engine="article-visual" version="${version}" alt="${alt}" %}`,
    '',
    `\`\`\`${fenceInfo}`,
    JSON.stringify(spec),
    '```',
    '',
    '{% /visual %}',
    '',
    after,
  ].join('\n')
}
