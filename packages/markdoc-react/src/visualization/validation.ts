export type Issue = { path: string; code: string; message: string }
export type Result<T> = { ok: true; spec: T } | { ok: false; issues: Issue[] }
export type Dict = Record<string, unknown>
export class ValidationError extends Error {
  constructor(readonly path: string, readonly code: string, message: string) { super(message) }
}
export function check(condition: unknown, path: string, message: string, code = 'schema'): asserts condition {
  if (!condition) throw new ValidationError(path, code, message)
}
export function validated<T>(fn: () => T): Result<T> {
  try { return { ok: true, spec: fn() } }
  catch (e) {
    return { ok: false, issues: [e instanceof ValidationError
      ? { path:e.path, code:e.code, message:e.message }
      : { path:'spec', code:'invalid', message:'Invalid visualization input' }] }
  }
}
export function object(v: unknown, keys: readonly string[], path: string): Dict {
  check(v !== null && typeof v === 'object' && !Array.isArray(v),path,'Expected object')
  const o = v as Dict
  for (const k of Object.keys(o)) check(keys.includes(k),path+'.'+k,'Unknown field')
  return o
}
export function text(v: unknown, path: string, max = 240): string {
  check(typeof v === 'string' && v.trim().length > 0 && v.length <= max,path,'Expected non-empty bounded text')
  return v
}
export function optionalText(v: unknown, path: string, max = 240): string | undefined {
  return v === undefined ? undefined : text(v,path,max)
}
export function num(v: unknown, path: string, min = -1e100, max = 1e100): number {
  check(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max,path,'Expected finite number in range')
  return v
}
export function array(v: unknown, path: string, min: number, max: number): unknown[] {
  check(Array.isArray(v) && v.length >= min && v.length <= max,path,'Invalid array length')
  return v
}
export function oneOf<T extends string>(v: unknown, values: readonly T[], path: string): T {
  check(typeof v === 'string' && values.includes(v as T),path,'Unsupported value')
  return v as T
}
export function unique(values: string[], path: string) { check(new Set(values).size === values.length,path,'Duplicate identifier') }
export function json(source: unknown): unknown {
  check(typeof source === 'string' && source.length <= 65536 && new TextEncoder().encode(source).length <= 65536,'source','Expected JSON up to 64 KiB')
  let raw: unknown
  try { raw = JSON.parse(source) } catch { throw new ValidationError('source','json','Invalid JSON') }
  const stack = [{v:raw,d:0}]
  while (stack.length) {
    const {v,d}=stack.pop()!
    check(d<=8,'source','Nesting limit exceeded')
    if (typeof v==='number') check(Number.isFinite(v),'source','Non-finite number')
    if (v!==null && typeof v==='object') for (const [k,child] of Object.entries(v)) {
      check(!['__proto__','constructor','prototype'].includes(k),'source','Forbidden key')
      stack.push({v:child,d:d+1})
    }
  }
  return raw
}
