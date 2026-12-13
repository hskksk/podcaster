// @vitest-environment node
import { describe, expect, it } from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import { evaluateProcessScenario, type ProcessScenario } from '../process/scenario'
import type { ProcessDocumentV1 } from '../process/types'
import { validateProcessDocument } from '../process/validate'

const document = fixture as ProcessDocumentV1
const formula = {
  title: 'Review time scenario',
  parameters: [{ id: 'batch', label: 'Batch size', min: 0, max: 20, step: 1, default: 4 }],
  computed: { duration: '3 * batch', perItem: 'duration / batch' },
  outputs: [{ type: 'metric', label: 'Review duration', value: 'duration' }],
}
const scenario: ProcessScenario = {
  id: 'modeled-review',
  model: document.model.identity,
  formula: { version: '1', alt: 'Modeled review duration', source: JSON.stringify(formula) },
  observations: [{
    id: 'review-time', target: { kind: 'node', id: 'verify' }, measure: 'workDuration',
    label: 'Modeled review time', unit: 's', statistic: 'point', scope: 'Review trial',
    evidenceIds: [], reference: 'duration',
  }],
}

describe('evaluateProcessScenario', () => {
  it('adds a revision-bound scenario set without overwriting observed values', () => {
    const observed: ProcessDocumentV1 = {
      ...document,
      metrics: [{ id: 'empirical', model: document.model.identity, observations: [{
        id: 'review-time', target: { kind: 'node', id: 'verify' }, measure: 'workDuration',
        label: 'Measured review time', unit: 's', statistic: 'point', scope: 'Review trial',
        evidenceIds: [], basis: 'observed', value: 37,
      }] }],
    }
    const original = structuredClone(observed)
    const defaults = evaluateProcessScenario(observed, scenario)
    const changed = evaluateProcessScenario(observed, { ...scenario, values: { batch: 4.6 } })

    expect(defaults).toMatchObject({ ok: true, spec: { observations: [{ value: 12 }] } })
    expect(changed).toMatchObject({ ok: true, spec: {
      id: scenario.id, model: observed.model.identity, observations: [{ value: 15, basis: 'scenario' }],
    } })
    expect(observed).toEqual(original)
    if (!changed.ok) throw new Error('Scenario should evaluate')
    expect(validateProcessDocument({ ...observed, metrics: [...observed.metrics!, changed.spec] }).ok).toBe(true)
    expect(evaluateProcessScenario({ ...observed, metrics: [changed.spec] }, scenario))
      .toMatchObject({ ok: false, issues: expect.arrayContaining([expect.objectContaining({ code: 'duplicate' })]) })
  })

  it('distinguishes formula evaluation failures from zero', () => {
    const result = evaluateProcessScenario(document, {
      ...scenario, values: { batch: 0 },
      observations: [scenario.observations[0], { ...scenario.observations[0], id: 'per-item', reference: 'perItem' }],
    })
    expect(result).toMatchObject({ ok: true, spec: { observations: [
      { value: 0 }, { value: null, unknownReason: 'Division by zero' },
    ] } })
    if (!result.ok) throw new Error('Scenario should evaluate')
    expect(result.spec.observations[0]).not.toHaveProperty('unknownReason')
  })

  it('rejects stale revisions, missing targets, and invalid units', () => {
    expect(evaluateProcessScenario(document, { ...scenario, model: { ...scenario.model, revision: 'stale' } }))
      .toMatchObject({ ok: false, issues: [{ path: 'scenario.model', code: 'revision' }] })
    expect(evaluateProcessScenario(document, { ...scenario, observations: [{
      ...scenario.observations[0], target: { kind: 'node', id: 'missing' }, unit: 'minutes',
    }] })).toMatchObject({ ok: false, issues: expect.arrayContaining([
      expect.objectContaining({ code: 'reference' }), expect.objectContaining({ code: 'unit' }),
    ]) })
  })

  it('uses the existing Model DSL and diagnoses invalid parameter and output bindings', () => {
    expect(evaluateProcessScenario(document, { ...scenario, values: { batch: 21 } }))
      .toMatchObject({ ok: false, issues: [{ path: 'scenario.values.batch', code: 'range' }] })
    expect(evaluateProcessScenario(document, { ...scenario, values: { unknown: 4 } }))
      .toMatchObject({ ok: false, issues: [{ path: 'scenario.values.unknown' }] })
    expect(evaluateProcessScenario(document, { ...scenario, observations: [{
      ...scenario.observations[0], reference: 'missing',
    }] })).toMatchObject({ ok: false, issues: [{ path: 'scenario.observations.0.reference', code: 'reference' }] })
    expect(evaluateProcessScenario(document, { ...scenario, formula: {
      ...scenario.formula, source: JSON.stringify({ ...formula, computed: { duration: '1; 2' } }),
    } })).toMatchObject({ ok: false, issues: [{ path: 'scenario.formula.computed' }] })
  })
})
