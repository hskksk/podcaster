import { evaluateModel, getValue, snap } from '../model/evaluate'
import { compileExpressions } from '../model/expression'
import { parseModelSpec, type Reference } from '../model/schema'
import { array, check, num, object, ValidationError } from '../visualization/validation'
import { cloneInput, PROCESS_LIMITS } from './schema'
import type { Id, MetricObservation, MetricSet, ProcessDocumentV1, ProcessResult, ScopeRef } from './types'
import { validateProcessDocument } from './validate'

export type ProcessScenarioObservation = Omit<MetricObservation, 'basis' | 'value' | 'unknownReason'> & {
  reference: Reference
}

export type ProcessScenario = {
  id: Id
  model: ScopeRef
  formula: { version: '1'; alt: string; source: string }
  values?: Readonly<Record<string, number>>
  observations: readonly ProcessScenarioObservation[]
}

const observationFields = [
  'id', 'target', 'measure', 'label', 'unit', 'statistic', 'scope', 'period',
  'denominator', 'sampleSize', 'caseGrain', 'evidenceIds', 'reference',
]

/** Evaluate the existing Model DSL and produce a separate, revision-bound metric set. */
export function evaluateProcessScenario(document: ProcessDocumentV1, scenario: ProcessScenario): ProcessResult<MetricSet> {
  const process = validateProcessDocument(document)
  if (!process.ok) return process

  try {
    const input = object(cloneInput(scenario), ['id', 'model', 'formula', 'values', 'observations'], 'scenario')
    const identity = process.spec.model.identity
    const model = object(input.model, ['namespace', 'id', 'revision'], 'scenario.model')
    check(model.namespace === identity.namespace && model.id === identity.id && model.revision === identity.revision,
      'scenario.model', 'Model identity mismatch', 'revision')

    const formula = object(input.formula, ['version', 'alt', 'source'], 'scenario.formula')
    const parsed = parseModelSpec(formula.version, formula.alt, formula.source)
    if (!parsed.ok) {
      return {
        ok: false,
        issues: parsed.issues.map(issue => ({ ...issue, path: `scenario.formula.${issue.path}`, severity: 'error' })),
      }
    }

    const spec = parsed.spec
    const parameters = new Map(spec.parameters.map(parameter => [parameter.id, parameter]))
    const overrides = input.values === undefined ? {} : object(input.values, [...parameters.keys()], 'scenario.values')
    const values = Object.fromEntries(Object.entries(overrides).map(([id, value]) => {
      const parameter = parameters.get(id)!
      check(typeof value === 'number' && value >= parameter.min && value <= parameter.max,
        `scenario.values.${id}`, 'Parameter out of range', 'range')
      return [id, snap(parameter, value)]
    }))
    const program = compileExpressions([...parameters.keys()], spec.computed)
    const evaluated = evaluateModel(spec, program, values)

    const observations = array(input.observations, 'scenario.observations', 1, PROCESS_LIMITS.metricObservations)
      .map((item, index) => {
        const path = `scenario.observations.${index}`
        const { reference, ...observation } = object(item, observationFields, path)
        check(typeof reference === 'number' || (typeof reference === 'string' && evaluated.has(reference)),
          `${path}.reference`, 'Unknown Model DSL reference', 'reference')
        const source = typeof reference === 'number' ? num(reference, `${path}.reference`) : reference
        const result = getValue(source, evaluated)
        return result.ok
          ? { ...observation, basis: 'scenario', value: result.value }
          : { ...observation, basis: 'scenario', value: null, unknownReason: result.reason }
      })

    const metrics = [...(process.spec.metrics ?? []), { id: input.id, model, observations }]
    const combined = validateProcessDocument({ ...process.spec, metrics })
    if (!combined.ok) return combined
    return { ok: true, spec: combined.spec.metrics!.at(-1)!, warnings: combined.warnings }
  } catch (error) {
    const issue = error instanceof ValidationError
      ? { path: error.path === 'source' ? 'scenario' : error.path, code: error.code, message: error.message }
      : { path: 'scenario', code: 'invalid', message: 'Invalid process scenario' }
    return { ok: false, issues: [{ ...issue, severity: 'error' }] }
  }
}
