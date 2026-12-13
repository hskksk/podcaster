import type { ElementRef, Id, ProcessDocumentV1, ProcessModelV1, ViewOptions } from './types'

export function getProcessElement(model: ProcessModelV1, element: ElementRef) {
  const collections = {
    participant: model.participants, lane: model.lanes, graph: model.graphs,
    node: model.nodes, edge: model.edges, data: model.dataObjects,
    touchpoint: model.touchpoints, rule: model.rules,
  }
  return collections[element.kind].find(item => item.id === element.id)
}

export function projectProcessData(model: ProcessModelV1, graphId: Id) {
  const nodes = new Map(model.nodes.filter(node => node.graphId === graphId).map(node => [node.id, node]))
  const data = new Map(model.dataObjects.map(object => [object.id, object]))
  return model.touchpoints.flatMap(touchpoint => {
    const node = nodes.get(touchpoint.nodeId)
    return node ? [{ touchpoint, node, object: touchpoint.dataId === undefined ? undefined : data.get(touchpoint.dataId) }] : []
  })
}

export function projectProcessEvidence(model: ProcessModelV1, graphId: Id) {
  const evidence = new Map(model.evidence.map(ref => [ref.id, ref]))
  const nodes = model.nodes.filter(node => node.graphId === graphId)
  const nodeIds = new Set(nodes.map(node => node.id))
  const edges = model.edges.filter(edge => edge.graphId === graphId)
  const subjects = new Set([...nodeIds, ...edges.map(edge => edge.id)])
  const touchpoints = model.touchpoints.filter(touchpoint => nodeIds.has(touchpoint.nodeId))
  const rules = model.rules.filter(rule => rule.subjectIds.some(id => subjects.has(id)))
  return ([['node', nodes], ['edge', edges], ['touchpoint', touchpoints], ['rule', rules]] as const)
    .flatMap(([kind, entries]) => entries.map(entry => ({
      element: { kind, id: entry.id } satisfies ElementRef,
      label: entry.label ?? entry.id,
      confidence: entry.annotation?.confidence ?? 'unknown',
      note: entry.annotation?.note,
      evidence: (entry.annotation?.evidenceIds ?? []).flatMap(id => {
        const ref = evidence.get(id)
        return ref ? [ref] : []
      }),
    })))
}

export function getAvailableProcessViews(document: ProcessDocumentV1): ViewOptions['initial'][] {
  const supported: ViewOptions['initial'][] = ['process', 'data', 'evidence']
  if (document.metrics?.some(set => set.observations.length > 0)) supported.push('analysis')
  if (document.comparison) supported.push('diff')
  if (document.traces?.length) supported.push('trace')
  const enabled = document.view?.enabled
  return supported.filter(id => id === 'process' || !enabled || enabled.includes(id))
}
