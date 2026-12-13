import { json, text, ValidationError } from '../visualization/validation'
import { checkShape, cloneInput, PROCESS_LIMITS } from './schema'
import type { Annotation, ElementRef, ProcessModelV1, ProcessDocumentV1, ProcessIssue, ProcessResult, ScopeRef } from './types'

const index=<T extends {id:string}>(xs:T[])=>new Map(xs.map(x=>[x.id,x]))
const same=(a:ScopeRef,b:ScopeRef)=>a.namespace===b.namespace&&a.id===b.id&&a.revision===b.revision
const temporal=(s:string)=>Number.isFinite(Date.parse(s))
const key=(r:ElementRef)=>r.kind+':'+r.id
const elementIndex=(m:ProcessModelV1)=>({
 participant:index(m.participants),lane:index(m.lanes),graph:index(m.graphs),node:index(m.nodes),
 edge:index(m.edges),data:index(m.dataObjects),touchpoint:index(m.touchpoints),rule:index(m.rules),
})
function walk(start:string[],adj:Map<string,string[]>):Set<string>{
 const seen=new Set<string>(),stack=[...start]
 while(stack.length){const x=stack.pop()!;if(seen.has(x))continue;seen.add(x);stack.push(...(adj.get(x)??[]))}
 return seen
}
function cycle(ids:string[],arcs:Map<string,string[]>):boolean{
 const active=new Set<string>(),done=new Set<string>()
 function dfs(id:string):boolean{if(active.has(id))return true;if(done.has(id))return false;active.add(id);for(const x of arcs.get(id)??[])if(dfs(x))return true;active.delete(id);done.add(id);return false}
 return ids.some(dfs)
}
function addArc(a:Map<string,string[]>,x:string,y:string){const list=a.get(x)??[];list.push(y);a.set(x,list)}
function duplicates(xs:string[]){return new Set(xs).size!==xs.length}

export function diagnoseProcess(m:ProcessModelV1):ProcessIssue[]{
 const issues:ProcessIssue[]=[]
 const report=(path:string,code:string,message:string,severity:ProcessIssue['severity']='error')=>issues.push({path,code,message,severity})
 const maps=elementIndex(m),evidence=index(m.evidence)
 for(const [name,xs] of Object.entries({participants:m.participants,lanes:m.lanes,graphs:m.graphs,nodes:m.nodes,edges:m.edges,dataObjects:m.dataObjects,touchpoints:m.touchpoints,rules:m.rules,evidence:m.evidence})) {
  if(duplicates(xs.map(x=>x.id)))report('model.'+name,'duplicate','Duplicate identifier')
 }
 const ann=(a:Annotation|undefined,path:string)=>{
  if(!a)return
  if(duplicates(a.evidenceIds))report(path,'duplicate','Duplicate evidence reference')
  for(const id of a.evidenceIds)if(!evidence.has(id))report(path,'reference','Unknown evidence: '+id)
  if(a.confidence==='high'&&(!a.evidenceIds.length||a.evidenceIds.some(id=>evidence.get(id)?.status!=='supported')))report(path,'confidence','High confidence has missing or non-supporting evidence','warning')
 }
 for(const xs of [m.participants,m.lanes,m.graphs,m.nodes,m.edges,m.dataObjects,m.touchpoints,m.rules])for(const x of xs)ann(x.annotation,'model.'+x.id+'.annotation')
 if(m.scope.asOf&&!temporal(m.scope.asOf))report('model.scope.asOf','date','Invalid timestamp')
 if(!maps.graph.has(m.rootGraphId))report('model.rootGraphId','reference','Unknown root graph')
 for(const l of m.lanes)if(!maps.participant.has(l.participantId))report('model.lanes.'+l.id,'reference','Unknown participant')
 const children=new Map<string,string[]>(),parents=new Map<string,number>(),incoming=new Map<string,string[]>(),outgoing=new Map<string,string[]>(),forward=new Map<string,string[]>(),backward=new Map<string,string[]>()
 const participant=(n:ProcessModelV1['nodes'][number])=>maps.lane.get(n.laneId)?.participantId
 for(const n of m.nodes){
  const p='model.nodes.'+n.id
  if(!maps.graph.has(n.graphId)||!maps.lane.has(n.laneId))report(p,'reference','Unknown graph or lane')
  if(n.kind==='subprocess'){
   if(!maps.graph.has(n.childGraphId))report(p,'reference','Unknown child graph')
   addArc(children,n.graphId,n.childGraphId);parents.set(n.childGraphId,(parents.get(n.childGraphId)??0)+1)
  }
  if(n.kind==='task')for(const id of n.ruleIds??[])if(!maps.rule.has(id))report(p,'reference','Unknown rule')
  if(n.kind==='event'){
   if(n.phase==='boundary'){
    const owner=maps.node.get(n.attachedTo??'')
    if(!owner||!['task','subprocess'].includes(owner.kind)||owner.graphId!==n.graphId||owner.laneId!==n.laneId||typeof n.interrupting!=='boolean')report(p,'attachment','Invalid boundary event attachment')
    else {addArc(forward,owner.id,n.id);addArc(backward,n.id,owner.id)}
   }else if(n.attachedTo!==undefined||n.interrupting!==undefined)report(p,'attachment','Only boundary events may attach')
  }
  if(n.kind==='gateway'&&n.pairId){
   const pair=maps.node.get(n.pairId)
   if(pair?.kind!=='gateway'||pair.graphId!==n.graphId||pair.gateway!==n.gateway||pair.direction===n.direction||pair.pairId!==n.id||participant(pair)!==participant(n))report(p,'pair','Invalid gateway pair')
  }
 }
 if(cycle(m.graphs.map(g=>g.id),children))report('model.graphs','cycle','Subprocess containment cycle')
 else {
  const visit=(id:string,depth:number)=>{if(depth>PROCESS_LIMITS.subprocessDepth){report('model.graphs','limit','Subprocess depth exceeded');return}for(const x of children.get(id)??[])visit(x,depth+1)}
  visit(m.rootGraphId,1)
 }
 const reachableGraphs=walk([m.rootGraphId],children)
 for(const g of m.graphs)if(!reachableGraphs.has(g.id)||(parents.get(g.id)??0)!==(g.id===m.rootGraphId?0:1))report('model.graphs.'+g.id,'containment','Expected rooted containment tree')
 for(const e of m.edges){
  const p='model.edges.'+e.id,a=maps.node.get(e.from),b=maps.node.get(e.to)
  if(!a||!b||a.graphId!==e.graphId||b.graphId!==e.graphId){report(p,'reference','Invalid edge endpoint or graph');continue}
  const sameParticipant=participant(a)===participant(b)
  if((e.kind==='sequence')!==sameParticipant)report(p,'participant','Sequence stays within a participant; message crosses participants')
  if(e.kind==='message')continue
  addArc(incoming,e.to,e.from);addArc(outgoing,e.from,e.to);addArc(forward,e.from,e.to);addArc(backward,e.to,e.from)
  if(a.kind==='event'&&a.phase==='end'||b.kind==='event'&&['start','boundary'].includes(b.phase))report(p,'event','Invalid event sequence direction')
  if(a.kind==='gateway'&&a.gateway==='and'&&(e.condition!==undefined||e.default!==undefined))report(p,'condition','AND edges cannot carry a condition or default')
  if(e.default===true&&!(a.kind==='gateway'&&a.direction==='split'&&['xor','or'].includes(a.gateway)))report(p,'default','Default must leave XOR/OR split')
 }
 for(const g of m.graphs){
  const severity=g.completeness==='partial'?'warning':'error'
  const ns=m.nodes.filter(n=>n.graphId===g.id),es=m.edges.filter(e=>e.graphId===g.id)
  if(ns.length>PROCESS_LIMITS.graphNodes||es.length>PROCESS_LIMITS.graphEdges)report('model.graphs.'+g.id,'limit','Graph exceeds node/edge budget')
  for(const n of ns){
   const p='model.nodes.'+n.id,i=incoming.get(n.id)?.length??0,o=outgoing.get(n.id)?.length??0
   if(n.kind==='gateway'){
    if(n.direction==='split'?(i!==1||o<2):(i<2||o!==1))report(p,'degree','Gateway degree incomplete or invalid',severity)
    if(n.gateway==='unknown')report(p,'unknown','Gateway type unknown',severity)
    if(n.gateway==='event'&&n.direction!=='split')report(p,'gateway','Event gateway must split')
    if(['and','or'].includes(n.gateway)&&!n.pairId)report(p,'pair','Gateway pair not declared',severity)
    const branches=es.filter(e=>e.kind==='sequence'&&e.from===n.id)
    if(branches.filter(e=>e.kind==='sequence'&&e.default===true).length>1)report(p,'default','Multiple default branches')
    if(n.gateway==='xor'&&n.direction==='split'&&branches.some(e=>e.kind==='sequence'&&!e.default&&!e.condition))report(p,'condition','Branch condition unknown','warning')
   }
  }
  for(const owner of new Set(ns.map(participant))){
   const subset=ns.filter(n=>participant(n)===owner)
   const starts=subset.filter(n=>n.kind==='event'&&n.phase==='start').map(n=>n.id)
   const ends=subset.filter(n=>n.kind==='event'&&n.phase==='end').map(n=>n.id)
   if(!starts.length||!ends.length)report('model.graphs.'+g.id,'boundary','Start or end not declared for participant',severity)
   const reached=walk(starts,forward),canEnd=walk(ends,backward)
   for(const n of subset)if(!reached.has(n.id)||!canEnd.has(n.id))report('model.nodes.'+n.id,'reachability','Node not on a declared start-to-end route',severity)
  }
 }
 for(const r of m.rules)for(const id of r.subjectIds)if(!maps.node.has(id))report('model.rules.'+r.id,'reference','Unknown subject node')
 for(const t of m.touchpoints){
  const p='model.touchpoints.'+t.id
  if(!maps.node.has(t.nodeId)||t.dataId!==undefined&&!maps.data.has(t.dataId))report(p,'reference','Unknown node or data object')
  if(t.operation==='none'&&t.dataId!==undefined||!['none','unknown'].includes(t.operation)&&t.dataId===undefined)report(p,'operation','Invalid operation/data combination')
  if(t.operation==='none'&&m.touchpoints.some(x=>x.nodeId===t.nodeId&&x.id!==t.id))report(p,'operation','None cannot coexist with another operation')
 }
 return issues
}
function documentIssues(d:ProcessDocumentV1):ProcessIssue[]{
 const m=d.model,issues=diagnoseProcess(m),maps=elementIndex(m),ev=index(m.evidence)
 const report=(path:string,code:string,message:string,severity:ProcessIssue['severity']='error')=>issues.push({path,code,message,severity})
 const refs=(ids:string[],p:string)=>{if(duplicates(ids))report(p,'duplicate','Duplicate reference');for(const id of ids)if(!ev.has(id))report(p,'reference','Unknown evidence')}
 const allMetrics=(d.metrics??[]).flatMap(s=>s.observations)
 if(allMetrics.length>PROCESS_LIMITS.metricObservations)report('metrics','limit','Metric budget exceeded')
 if(duplicates((d.metrics??[]).map(s=>s.id)))report('metrics','duplicate','Duplicate metric set')
 if(duplicates((d.traces??[]).map(t=>t.id)))report('traces','duplicate','Duplicate trace')
 for(const s of d.metrics??[]){
  if(!same(s.model,m.identity))report('metrics.'+s.id,'revision','Model identity mismatch')
  if(duplicates(s.observations.map(o=>o.id)))report('metrics.'+s.id,'duplicate','Duplicate observation')
  for(const o of s.observations){
   const p='metrics.'+s.id+'.'+o.id
   if(o.target.kind==='process'?o.target.id!==m.identity.id:!maps[o.target.kind].has(o.target.id))report(p,'reference','Unknown metric target')
   refs(o.evidenceIds,p)
   if(o.value===null&&!o.unknownReason)report(p,'missing','Missing value requires reason')
   if(o.value!==null&&o.unknownReason)report(p,'missing','Known value cannot have unknown reason')
   if(o.period&&(!temporal(o.period.from)||!temporal(o.period.to)||Date.parse(o.period.from)>=Date.parse(o.period.to)))report(p,'period','Invalid period')
   if(['workDuration','waitDuration','elapsedDuration'].includes(o.measure)&&o.unit!=='s')report(p,'unit','Duration unit must be s')
   if(o.measure==='cost'&&!/^[A-Z]{3}$/.test(o.unit))report(p,'unit','Cost requires currency code')
   if(o.value!==null&&o.measure!=='custom'&&o.value<0)report(p,'value','Expected nonnegative value')
   if(o.measure==='count'&&o.value!==null&&!Number.isSafeInteger(o.value))report(p,'value','Expected integer count')
   if(['automationPotential','branchProbability','reworkRate'].includes(o.measure)||o.statistic==='rate'){
    if(o.value!==null&&(o.value<0||o.value>1))report(p,'rate','Expected ratio in [0,1]')
    if(o.basis==='observed'&&o.denominator===undefined)report(p,'denominator','Observed rate requires denominator')
    if(o.denominator===0&&o.value!==null)report(p,'denominator','Zero denominator requires null')
   }
   if(o.measure==='branchProbability'){
    const e=o.target.kind==='edge'?maps.edge.get(o.target.id):undefined,n=e?maps.node.get(e.from):undefined
    if(e?.kind!=='sequence'||n?.kind!=='gateway'||n.gateway!=='xor'||n.direction!=='split')report(p,'target','Branch probability requires XOR split edge')
   }
  }
 }
 // Only compare fully supplied XOR distributions with exactly matching scope.
 for(const n of m.nodes)if(n.kind==='gateway'&&n.gateway==='xor'&&n.direction==='split'){
  const edges=m.edges.filter(e=>e.kind==='sequence'&&e.from===n.id)
  const groups=new Map<string,typeof allMetrics>()
  for(const o of allMetrics)if(o.measure==='branchProbability'&&o.target.kind==='edge'&&edges.some(e=>e.id===o.target.id)){
   const k=JSON.stringify([o.basis,o.scope,o.period??null,o.statistic,o.unit,o.denominator??null,o.caseGrain??null])
   const list=groups.get(k)??[];list.push(o);groups.set(k,list)
  }
  for(const os of groups.values())if(edges.length>0&&os.length===edges.length&&!duplicates(os.map(o=>o.target.id))&&os.every(o=>o.value!==null)&&Math.abs(os.reduce((a,o)=>a+o.value!,0)-1)>1e-8)report('metrics','probability','Complete XOR distribution must sum to one')
 }
 if((d.traces??[]).reduce((a,t)=>a+t.events.length,0)>PROCESS_LIMITS.traceEvents)report('traces','limit','Trace event budget exceeded')
 for(const t of d.traces??[]){
  const p='traces.'+t.id,events=index(t.events),arcs=new Map<string,string[]>()
  if(!same(t.model,m.identity))report(p,'revision','Model identity mismatch')
  if(events.size!==t.events.length)report(p,'duplicate','Duplicate trace event')
  for(const e of t.events){
   if(e.nodeId!==undefined&&!maps.node.has(e.nodeId))report(p,'reference','Unknown trace node')
   if(e.at!==undefined&&!temporal(e.at))report(p,'date','Invalid timestamp')
   refs(e.evidenceIds,p)
   for(const prev of e.after??[]){const before=events.get(prev);if(!before)report(p,'reference','Unknown prior event');else{addArc(arcs,prev,e.id);if(before.at&&e.at&&Date.parse(before.at)>Date.parse(e.at))report(p,'order','Timestamp contradicts explicit order')}}
  }
  if(cycle(t.events.map(e=>e.id),arcs))report(p,'cycle','Trace order cycle')
  for(const id of t.traversedEdgeIds??[])if(!maps.edge.has(id))report(p,'reference','Unknown traversed edge')
 }
 if(d.comparison){
  const c=d.comparison,b=c.baseline,bmaps=elementIndex(b)
  issues.push(...diagnoseProcess(b).map(i=>({...i,path:'comparison.baseline.'+i.path})))
  const sameModel=b.identity.namespace===m.identity.namespace&&b.identity.id===m.identity.id
  if(c.mode==='revision'&&(!sameModel||b.identity.revision===m.identity.revision))report('comparison','revision','Expected distinct revisions of same model')
  if(!sameModel&&!c.mappings?.length)report('comparison','mapping','Explicit mapping required across models')
  if(duplicates((c.mappings??[]).map(x=>key(x.before)))||duplicates((c.mappings??[]).map(x=>key(x.after))))report('comparison','mapping','Mappings must be one-to-one')
  for(const x of c.mappings??[])if(x.before.kind!==x.after.kind||!bmaps[x.before.kind].has(x.before.id)||!maps[x.after.kind].has(x.after.id))report('comparison','mapping','Invalid mapping')
  for(const k of ['participants','lanes','graphs','nodes','edges','dataObjects','touchpoints','rules','evidence'] as const){
   const limit={participants:16,lanes:24,graphs:16,nodes:120,edges:240,dataObjects:80,touchpoints:240,rules:80,evidence:160}[k]
   if(m[k].length+b[k].length>limit)report('comparison.'+k,'limit','Combined document budget exceeded')
  }
 }
 if(d.view?.graphId&&!maps.graph.has(d.view.graphId))report('view.graphId','reference','Unknown graph')
 if(d.view?.enabled&&(duplicates(d.view.enabled)||!d.view.enabled.includes(d.view.initial)))report('view.enabled','view','Invalid enabled views')
 return issues
}
function result<T>(spec:T,issues:ProcessIssue[]):ProcessResult<T>{return issues.some(i=>i.severity==='error')?{ok:false,issues}:{ok:true,spec,warnings:issues}}
function failure<T>(e:unknown):ProcessResult<T>{return {ok:false,issues:[{path:e instanceof ValidationError?e.path:'source',code:e instanceof ValidationError?e.code:'invalid',message:e instanceof ValidationError?e.message:'Invalid process input',severity:'error'}]}}
export function parseProcessModel(input:unknown):ProcessResult<ProcessModelV1>{
 try{const v=cloneInput(input),issues=checkShape(v,'ProcessModelV1');if(issues.length)return {ok:false,issues};const model=v as ProcessModelV1;return result(model,diagnoseProcess(model))}catch(e){return failure(e)}
}
export function validateProcessDocument(input:unknown):ProcessResult<ProcessDocumentV1>{
 try{const v=cloneInput(input),issues=checkShape(v,'ProcessDocumentV1');if(issues.length)return {ok:false,issues};const d=v as ProcessDocumentV1;return result(d,documentIssues(d))}catch(e){return failure(e)}
}
export function parseProcessDocument(version:unknown,alt:unknown,source:unknown):ProcessResult<ProcessDocumentV1>{
 try{if(version!=='1')throw new ValidationError('version','version','Unsupported process version');text(alt,'alt');return validateProcessDocument(json(source))}catch(e){return failure(e)}
}
