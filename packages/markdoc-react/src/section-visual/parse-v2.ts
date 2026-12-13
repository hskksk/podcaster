import { array, check, num, object, oneOf, optionalText, text, unique, validated, type Result } from '../visualization/validation'
import { parseArticleVisualSpecV1 } from './parse-v1'
import type { ArticleVisualSpecV1 } from './types'
type Label = { label: string; detail?: string }
type IdLabel = { id: string; label: string }
type Part = {label:string;value?:number;children?:Part[]}
type Common = {title:string;caption?:string}
export type NewVisualSpec = Common & (
  | {type:'cycle';nodes:(IdLabel & {detail?:string})[];edges:{from:string;to:string;label?:string;polarity?:'+'|'-'|'unknown'}[]}
  | {type:'distribution';axisLabel:string;unit?:string;basis:'illustrative'|'observed'|'modeled';series:{label:string;points:{value:number;density:number}[]}[]}
  | {type:'bottleneck';unit:string;stages:(IdLabel & {capacity:number;required:number})[]}
  | {type:'layers';layers:(Label & {items:Label[]})[]}
  | {type:'heatmap';rows:IdLabel[];columns:IdLabel[];cells:{row:string;column:string;value:number|string|null}[];scale:{kind:'numeric';min:number;max:number}|{kind:'ordinal';values:string[]}}
  | {type:'decomposition';mode:'structure'|'quantitative';unit?:string;total:{label:string;value?:number};parts:Part[]}
)
export type ArticleVisualSpecV2 = ArticleVisualSpecV1 | NewVisualSpec
export const NEW_VISUAL_TYPES = ['cycle','distribution','bottleneck','layers','heatmap','decomposition'] as const
function label(v: unknown,p:string):Label {const o=object(v,['label','detail'],p);return {label:text(o.label,p+'.label'),detail:optionalText(o.detail,p+'.detail')}}
function idLabel(v:unknown,p:string):IdLabel{const o=object(v,['id','label'],p);return {id:text(o.id,p+'.id',64),label:text(o.label,p+'.label')}}
function ids(v:unknown,p:string,min:number,max:number){const a=array(v,p,min,max).map((x,i)=>idLabel(x,p+'.'+i));unique(a.map(x=>x.id),p);return a}
function part(v:unknown,p:string,quant:boolean,depth:number):Part {
  check(depth<=4,p,'Part depth limit')
  const o=object(v,['label','value','children'],p)
  const value=quant?num(o.value,p+'.value',0):undefined
  if(!quant)check(o.value===undefined,p+'.value','Structure mode has no numeric values')
  const children=o.children===undefined?undefined:array(o.children,p+'.children',1,12).map((x,i)=>part(x,p+'.children.'+i,quant,depth+1))
  if(quant&&children) check(Math.abs(children.reduce((s,c)=>s+c.value!,0)-value!)<=1e-9*Math.max(1,value!),p,'Child values must sum to parent')
  return {label:text(o.label,p+'.label'),value,children}
}
export function parseArticleVisualSpecV2(value:unknown):Result<ArticleVisualSpecV2>{
 return validated(()=>{
  check(value!==null&&typeof value==='object'&&!Array.isArray(value),'spec','Expected object')
  const raw=value as Record<string,unknown>
  if(!NEW_VISUAL_TYPES.includes(raw.type as typeof NEW_VISUAL_TYPES[number])){
    const old=parseArticleVisualSpecV1(value);check(old.ok,'spec',old.ok?'':old.errors.join('; '));return old.spec as ArticleVisualSpecV1
  }
  const common={title:text(raw.title,'title',160),caption:optionalText(raw.caption,'caption')}
  const fields=['type','title','caption']
  switch(raw.type){
    case 'cycle':{
      const o=object(value,[...fields,'nodes','edges'],'spec')
      const nodes=array(o.nodes,'nodes',2,40).map((v,i)=>{const p='nodes.'+i;const n=object(v,['id','label','detail'],p);return {id:text(n.id,p+'.id',64),label:text(n.label,p+'.label'),detail:optionalText(n.detail,p+'.detail')}})
      unique(nodes.map(n=>n.id),'nodes');const set=new Set(nodes.map(n=>n.id))
      const edges=array(o.edges,'edges',1,80).map((v,i)=>{const p='edges.'+i;const e=object(v,['from','to','label','polarity'],p);const from=text(e.from,p+'.from',64),to=text(e.to,p+'.to',64);check(set.has(from)&&set.has(to),p,'Unknown endpoint');return {from,to,label:optionalText(e.label,p+'.label'),polarity:e.polarity===undefined?undefined:oneOf(e.polarity,['+','-','unknown'] as const,p+'.polarity')}})
      return {...common,type:'cycle',nodes,edges}
    }
    case 'distribution':{
      const o=object(value,[...fields,'axisLabel','unit','basis','series'],'spec')
      const series=array(o.series,'series',1,6).map((v,i)=>{const p='series.'+i;const s=object(v,['label','points'],p);const points=array(s.points,p+'.points',2,300).map((v,j)=>{const t=p+'.points.'+j;const pt=object(v,['value','density'],t);return {value:num(pt.value,t+'.value'),density:num(pt.density,t+'.density',0)}});check(points.every((pt,j)=>j===0||pt.value>points[j-1].value),p,'Values must strictly increase');return {label:text(s.label,p+'.label'),points}})
      return {...common,type:'distribution',axisLabel:text(o.axisLabel,'axisLabel'),unit:optionalText(o.unit,'unit'),basis:oneOf(o.basis,['illustrative','observed','modeled'] as const,'basis'),series}
    }
    case 'bottleneck':{
      const o=object(value,[...fields,'stages','unit'],'spec')
      const stages=array(o.stages,'stages',1,20).map((v,i)=>{const p='stages.'+i;const s=object(v,['id','label','capacity','required'],p);const capacity=num(s.capacity,p+'.capacity',0),required=num(s.required,p+'.required',Number.MIN_VALUE);check(Number.isFinite(capacity/required),p,'Capacity ratio must be finite');return{id:text(s.id,p+'.id',64),label:text(s.label,p+'.label'),capacity,required}})
      unique(stages.map(s=>s.id),'stages');return{...common,type:'bottleneck',unit:text(o.unit,'unit'),stages}
    }
    case 'layers':{
      const o=object(value,[...fields,'layers'],'spec')
      return {...common,type:'layers',layers:array(o.layers,'layers',1,12).map((v,i)=>{const p='layers.'+i;const l=object(v,['label','detail','items'],p);return {label:text(l.label,p+'.label'),detail:optionalText(l.detail,p+'.detail'),items:array(l.items,p+'.items',0,12).map((x,j)=>label(x,p+'.items.'+j))}})}
    }
    case 'heatmap':{
      const o=object(value,[...fields,'rows','columns','cells','scale'],'spec')
      const rows=ids(o.rows,'rows',1,40),columns=ids(o.columns,'columns',1,20)
      const rids=new Set(rows.map(r=>r.id)),cids=new Set(columns.map(c=>c.id))
      check(o.scale!==null&&typeof o.scale==='object','scale','Expected scale')
      const kind=(o.scale as Record<string,unknown>).kind
      let scale: Extract<NewVisualSpec,{type:'heatmap'}>['scale']
      if(kind==='numeric'){const s=object(o.scale,['kind','min','max'],'scale');const min=num(s.min,'scale.min'),max=num(s.max,'scale.max');check(max>min,'scale','max must exceed min');scale={kind,min,max}}
      else{const s=object(o.scale,['kind','values'],'scale');check(kind==='ordinal','scale.kind','Unsupported scale');const values=array(s.values,'scale.values',2,10).map((x,i)=>text(x,'scale.values.'+i,80));unique(values,'scale.values');scale={kind,values}}
      const cells=array(o.cells,'cells',0,800).map((v,i)=>{const p='cells.'+i;const c=object(v,['row','column','value'],p);const row=text(c.row,p+'.row'),column=text(c.column,p+'.column');check(rids.has(row)&&cids.has(column),p,'Unknown cell identifier');let value:number|string|null=null;if(c.value!==null)value=scale.kind==='numeric'?num(c.value,p+'.value',scale.min,scale.max):oneOf(c.value,scale.values,p+'.value');return{row,column,value}})
      unique(cells.map(c=>JSON.stringify([c.row,c.column])),'cells');return {...common,type:'heatmap',rows,columns,cells,scale}
    }
    case 'decomposition':{
      const o=object(value,[...fields,'mode','unit','total','parts'],'spec');const mode=oneOf(o.mode,['structure','quantitative'] as const,'mode'),quant=mode==='quantitative'
      const total=object(o.total,['label','value'],'total');const val=quant?num(total.value,'total.value',0):undefined
      if(!quant)check(total.value===undefined,'total.value','Structure mode has no numeric values')
      const parts=array(o.parts,'parts',1,12).map((x,i)=>part(x,'parts.'+i,quant,1))
      if(quant)check(Math.abs(parts.reduce((s,p)=>s+p.value!,0)-val!)<=1e-9*Math.max(1,val!),'parts','Parts must sum to total; include residual explicitly')
      return {...common,type:'decomposition',mode,unit:optionalText(o.unit,'unit'),total:{label:text(total.label,'total.label'),value:val},parts}
    }
    default: throw new Error('Unknown visual type')
  }
 })
}
