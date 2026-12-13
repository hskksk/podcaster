/** Tarjan components with members sorted in author order. */
export function stronglyConnectedComponents(
  nodes: readonly { id: string }[],
  edges: readonly { from: string; to: string }[],
): { groups: string[][]; componentOf: Map<string, number> } {
  const adjacency = new Map<string, string[]>()
  const nodeIndex = new Map<string, number>()
  nodes.forEach((node, i) => {
    adjacency.set(node.id, [])
    nodeIndex.set(node.id, i)
  })
  for (const edge of edges) adjacency.get(edge.from)?.push(edge.to)

  let index = 0
  const indices = new Map<string, number>()
  const low = new Map<string, number>()
  const stack: string[] = []
  const onStack = new Set<string>()
  const groups: string[][] = []

  const visit = (id: string) => {
    indices.set(id, index)
    low.set(id, index)
    index += 1
    stack.push(id)
    onStack.add(id)
    for (const next of adjacency.get(id) ?? []) {
      if (!indices.has(next)) {
        visit(next)
        low.set(id, Math.min(low.get(id)!, low.get(next)!))
      } else if (onStack.has(next)) {
        low.set(id, Math.min(low.get(id)!, indices.get(next)!))
      }
    }
    if (low.get(id) === indices.get(id)) {
      const group: string[] = []
      let current: string
      do {
        current = stack.pop()!
        onStack.delete(current)
        group.push(current)
      } while (current !== id)
      group.sort((a, b) => (nodeIndex.get(a) ?? 0) - (nodeIndex.get(b) ?? 0))
      groups.push(group)
    }
  }

  for (const node of nodes) if (!indices.has(node.id)) visit(node.id)
  const componentOf = new Map<string, number>()
  groups.forEach((group, i) => group.forEach((id) => componentOf.set(id, i)))
  return { groups, componentOf }
}
