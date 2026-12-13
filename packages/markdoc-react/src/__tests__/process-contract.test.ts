// @vitest-environment node
import {describe,it,expect} from 'vitest'
import fixture from '../../docs/design/business-process/examples/order-process.v1.json'
import {parseProcessDocument,parseProcessModel,validateProcessDocument} from '../process/server'
import type {ProcessDocumentV1} from '../process/types'
const fresh=()=>JSON.parse(JSON.stringify(fixture)) as ProcessDocumentV1
const codes=(r:ReturnType<typeof validateProcessDocument>)=>r.ok?r.warnings.map(i=>i.code):r.issues.map(i=>i.code)
describe('process v1 headless contract',()=>{
 it('accepts synthetic partial model with warnings and round trips',()=>{
  const r=parseProcessDocument('1','受注',JSON.stringify(fixture))
  expect(r.ok).toBe(true);if(!r.ok)return
  expect(r.warnings.some(i=>i.code==='boundary')).toBe(true)
  expect(validateProcessDocument(r.spec)).toEqual(r)
  expect(parseProcessModel(r.spec.model).ok).toBe(true)
 })
 it('rejects dangling edges, duplicate ids, and wrong participant semantics',()=>{
  const d=fresh();d.model.edges[0].to='missing';expect(codes(validateProcessDocument(d))).toContain('reference')
  const x=fresh();x.model.nodes.push(x.model.nodes[0]);expect(codes(validateProcessDocument(x))).toContain('duplicate')
  const y=fresh();y.model.edges[0].kind='message';expect(codes(validateProcessDocument(y))).toContain('participant')
 })
 it('does not invoke getters or accept non-JSON objects',()=>{
  let invoked=false;const bad={get model(){invoked=true;return fixture.model}}
  expect(validateProcessDocument(bad).ok).toBe(false);expect(invoked).toBe(false)
  expect(validateProcessDocument({model:new Date()}).ok).toBe(false)
  expect(parseProcessDocument('2','alt',JSON.stringify(fixture)).ok).toBe(false)
  expect(parseProcessDocument('1','alt','{"__proto__":{}}').ok).toBe(false)
 })
 it('distinguishes incomplete models from declared complete',()=>{
  const d=fresh();d.model.graphs[0].completeness='declared-complete'
  const r=validateProcessDocument(d);expect(r.ok).toBe(false);expect(codes(r)).toContain('boundary')
 })
 it('validates operations and evidence references',()=>{
  const d=fresh();d.model.touchpoints[0].dataId='missing';expect(codes(validateProcessDocument(d))).toContain('reference')
  const x=fresh();x.model.touchpoints[0].operation='none';expect(codes(validateProcessDocument(x))).toContain('operation')
 })
 it('checks trace references and partial-order cycles',()=>{
  const d=fresh();d.traces=[{id:'trace',model:d.model.identity,caseLabel:'case',completeness:'partial',events:[{id:'a',label:'a',after:['b'],evidenceIds:[]},{id:'b',label:'b',after:['a'],evidenceIds:[]}]}]
  expect(codes(validateProcessDocument(d))).toContain('cycle')
 })
 it('keeps null distinct from zero and checks metric revisions',()=>{
  const d=fresh();d.metrics=[{id:'ms',model:d.model.identity,observations:[{id:'m',target:{kind:'node',id:'verify'},measure:'workDuration',label:'work',value:null,unit:'s',basis:'estimated',statistic:'mean',scope:'test',evidenceIds:[]}]}]
  expect(codes(validateProcessDocument(d))).toContain('missing')
  d.metrics[0].observations[0].value=0;expect(validateProcessDocument(d).ok).toBe(true)
  d.metrics[0].model={...d.model.identity,revision:'other'};expect(codes(validateProcessDocument(d))).toContain('revision')
 })
})
