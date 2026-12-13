import schema from './process-v1.schema.json'
import { json, ValidationError } from '../visualization/validation'
import type { ProcessIssue } from './types'

export const PROCESS_LIMITS = { bytes: 65536, depth: 8, graphNodes: 60, graphEdges: 120, subprocessDepth: 4, traceEvents: 300, metricObservations: 240 } as const
type Schema = { $ref?:string; type?:string; const?:unknown; enum?:unknown[]; oneOf?:Schema[]; properties?:Record<string,Schema>; required?:string[]; additionalProperties?:boolean; items?:Schema; minItems?:number; maxItems?:number; minLength?:number; maxLength?:number; pattern?:string; minimum?:number }
export const processDocumentSchemaV1: Schema & { $schema: string; $defs: Record<string,Schema> } = schema as unknown as Schema & { $schema: string; $defs: Record<string,Schema> }
const definitions = processDocumentSchemaV1.$defs
const err=(path:string,message:string,code='schema'):ProcessIssue=>({path,code,message,severity:'error'})

/** Clone plain JSON without invoking getters, toJSON or inherited properties. */
export function cloneInput(input:unknown):unknown {
 const active=new Set<object>(); let remaining=30000
 function walk(v:unknown,depth:number):unknown {
  if (--remaining<0 || depth>PROCESS_LIMITS.depth) throw new ValidationError('source','limit','Input budget exceeded')
  if(v===null || typeof v==='string' || typeof v==='boolean') return v
  if(typeof v==='number'&&Number.isFinite(v)) return v
  if(typeof v!=='object'||v===null||active.has(v)) throw new ValidationError('source','json','Expected acyclic plain JSON')
  const isArray=Array.isArray(v),proto=Object.getPrototypeOf(v)
  if(isArray ? proto!==Array.prototype : proto!==Object.prototype&&proto!==null) throw new ValidationError('source','json','Expected plain JSON')
  if(isArray && (v as unknown[]).length>30000) throw new ValidationError('source','limit','Array budget exceeded')
  active.add(v)
  const entries: [string,unknown][]=[]
  for(const k of Reflect.ownKeys(v)){
   if(isArray&&k==='length')continue
   if(typeof k!=='string'||['__proto__','constructor','prototype'].includes(k))throw new ValidationError('source','json','Forbidden property')
   const d=Object.getOwnPropertyDescriptor(v,k)!
   if(!d.enumerable||!('value' in d))throw new ValidationError('source','json','Non-data property')
   if(isArray&&(!/^(0|[1-9][0-9]*)$/.test(k)||Number(k)>=(v as unknown[]).length))throw new ValidationError('source','json','Invalid array property')
   entries.push([k,walk(d.value,depth+1)])
  }
  if(isArray&&entries.length!==(v as unknown[]).length)throw new ValidationError('source','json','Sparse array')
  active.delete(v)
  return isArray?entries.map(e=>e[1]):Object.fromEntries(entries)
 }
 const result=walk(input,0)
 return json(JSON.stringify(result))
}

/** Validate the deliberately small, closed JSON Schema vocabulary used by v1. */
export function checkShape(value:unknown,definition:'ProcessModelV1'|'ProcessDocumentV1'):ProcessIssue[]{
 const issues:ProcessIssue[]=[]
 function visit(v:unknown,s:Schema,p:string,out:ProcessIssue[]){
  if(out.length>=100)return
  const fail=(message:string)=>out.push(err(p,message))
  if(s.$ref){visit(v,definitions[s.$ref.split('/').pop()!],p,out);return}
  if(s.oneOf){
   const candidates=s.oneOf.map(candidate=>{const errors:ProcessIssue[]=[];visit(v,candidate,p,errors);return errors})
   if(candidates.filter(c=>c.length===0).length===1)return
   const best=candidates.sort((a,b)=>a.length-b.length)[0]
   if(best.length)out.push(...best.slice(0,100-out.length));else fail('Ambiguous union')
   return
  }
  if('const' in s && v!==s.const){fail('Unsupported version or constant');return}
  if(s.enum&&!s.enum.includes(v)){fail('Unsupported value');return}
  if(s.type==='object'){
   if(v===null||typeof v!=='object'||Array.isArray(v)){fail('Expected object');return}
   const o=v as Record<string,unknown>,props=s.properties??{}
   for(const k of s.required??[])if(!Object.prototype.hasOwnProperty.call(o,k))out.push(err(p+'.'+k,'Required field'))
   for(const [k,x] of Object.entries(o)){
    if(!Object.prototype.hasOwnProperty.call(props,k))out.push(err(p+'.'+k,'Unknown field'))
    else visit(x,props[k],p+'.'+k,out)
   }
  }else if(s.type==='array'){
   if(!Array.isArray(v)){fail('Expected array');return}
   if(v.length>(s.maxItems??Infinity)||v.length<(s.minItems??0)){fail('Invalid array length');return}
   v.forEach((x,i)=>visit(x,s.items!,p+'.'+i,out))
  }else if(s.type==='string'){
   if(typeof v!=='string'||!v.trim()||v.length>(s.maxLength??Infinity)||v.length<(s.minLength??0)||s.pattern&&!new RegExp(s.pattern).test(v))fail('Invalid text or identifier')
  }else if(s.type==='number'||s.type==='integer'){
   if(typeof v!=='number'||!Number.isFinite(v)||s.type==='integer'&&!Number.isSafeInteger(v)||v<(s.minimum??-Infinity))fail('Invalid number')
  }else if(s.type==='boolean'&&typeof v!=='boolean')fail('Expected boolean')
  else if(s.type==='null'&&v!==null)fail('Expected null')
 }
 visit(value,definitions[definition],definition==='ProcessModelV1'?'model':'document',issues)
 return issues
}
