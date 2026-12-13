import { stronglyConnectedComponents } from '../../visualization/geometry/graph'
import type { Edge, Id, Node } from '../types'

export function isBoundary(node: Node): node is Node & { kind: 'event'; phase: 'boundary' } {
  return node.kind === 'event' && node.phase === 'boundary'
}

/** Boundary events share their attachment's rank and participate in ranking through it. */
export function rankNodes(nodes: Node[], edges: Edge[]): Map<Id, number> {
  const owners = new Map(nodes.map(node => [node.id, isBoundary(node) ? node.attachedTo! : node.id]))
  const main = nodes.filter(node => !isBoundary(node))
  const sequence = edges.filter(edge => edge.kind === 'sequence').map(edge => ({
    from: owners.get(edge.from)!, to: owners.get(edge.to)!,
  }))
  const { groups, componentOf } = stronglyConnectedComponents(main, sequence)
  const successors = groups.map(() => new Set<number>())
  const entrances = new Set<Id>()
  const indegree = groups.map(() => 0)
  for (const edge of sequence) {
    const from = componentOf.get(edge.from)!
    const to = componentOf.get(edge.to)!
    if (from === to) continue
    entrances.add(edge.to)
    if (!successors[from].has(to)) {
      successors[from].add(to)
      indegree[to]++
    }
  }
  const ready = indegree.flatMap((count, index) => count === 0 ? [index] : [])
  const starts = groups.map(() => 0)
  const rank = new Map<Id, number>()
  for (const current of ready) {
    // The shared SCC utility preserves author order within each component.
    const ordered = groups[current].slice().sort((a, b) => Number(entrances.has(b)) - Number(entrances.has(a)))
    ordered.forEach((id, slot) => rank.set(id, starts[current] + slot))
    for (const successor of successors[current]) {
      starts[successor] = Math.max(starts[successor], starts[current] + ordered.length)
      indegree[successor]--
      if (indegree[successor] === 0) ready.push(successor)
    }
  }
  for (const node of nodes) if (isBoundary(node)) rank.set(node.id, rank.get(node.attachedTo!)!)
  return rank
}
