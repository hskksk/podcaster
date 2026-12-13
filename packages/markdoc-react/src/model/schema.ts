import {array,check,json,num,object,oneOf,optionalText,text,unique,validated,type Result} from '../visualization/validation'
import {compileExpressions,validIdentifier} from './expression'
import {gridValue} from './numeric'
export type Parameter={id:string;label:string;default:number;min:number;max:number;step:number;control:'slider'|'number';unit?:string;description?:string}
export type Reference=string|number
export type Format={decimals?:number;prefix?:string;suffix?:string;percent?:boolean}
type Series={label:string;value:Reference}
export type Output=
 | {type:'metric';label:string;value:Reference;format?:Format}
 | {type:'stackedBar';values:Reference[];labels:string[];unit?:string;normalize?:boolean}
 | {type:'bar';values:Reference[];labels:string[];unit?:string;domain?:[number,number]}
 | {type:'table';columns:string[];rows:{label:string;values:Reference[]}[]}
 | {type:'curve';parameter:string;series:Series[];samples:number;domain?:[number,number];unit?:string}
export type ModelSpec={title:string;caption?:string;parameters:Parameter[];computed:Record<string,string>;outputs:Output[]}
const n=(v:unknown,p:string)=>num(v,p,-1e100,1e100)
function identifier(v:unknown,p:string){const id=text(v,p,64);check(validIdentifier(id),p,'Invalid or reserved identifier');return id}
function domain(v:unknown,p:string):[number,number]|undefined{if(v===undefined)return undefined;const a=array(v,p,2,2),lo=n(a[0],p),hi=n(a[1],p);check(hi>lo,p,'Domain must increase');return[lo,hi]}
function boolean(v:unknown,p:string):boolean|undefined{if(v===undefined)return undefined;check(typeof v==='boolean',p,'Expected boolean');return v}
export function parseModelSpec(version:unknown,alt:unknown,source:unknown):Result<ModelSpec>{
 return validated(()=>{
  check(version==='1','version','Unsupported model version');text(alt,'alt')
  const raw=object(json(source),['title','caption','parameters','computed','outputs'],'spec')
  const parameters=array(raw.parameters,'parameters',1,16).map((v,i)=>{
   const p='parameters.'+i,o=object(v,['id','label','default','min','max','step','control','unit','description'],p)
   const min=n(o.min,p+'.min'),max=n(o.max,p+'.max'),step=n(o.step,p+'.step'),d=n(o.default,p+'.default')
   check(max>min&&step>0&&step<=max-min&&d>=min&&d<=max,p,'Invalid parameter range')
   check(min+step>min,p+'.step','Step is too small to represent at this range')
   const k=(d-min)/step
   check(Number.isFinite(k)&&Math.abs(k-Math.round(k))<=1e-6,p+'.default','Default must lie on step grid')
   check((max-min)/step<=1e9,p+'.step','Too many steps')
   const maxIndex=Math.floor((max-min)/step)
   const index=Math.min(maxIndex,Math.max(0,Math.round(k)))
   const control=o.control===undefined?'slider':oneOf(o.control,['slider','number'] as const,p+'.control')
   return{id:identifier(o.id,p+'.id'),label:text(o.label,p+'.label'),default:gridValue(min,step,index),min,max,step,control,unit:optionalText(o.unit,p+'.unit',40),description:optionalText(o.description,p+'.description')}
  })
  check(raw.computed!==null&&typeof raw.computed==='object'&&!Array.isArray(raw.computed),'computed','Expected expression map')
  const entries=Object.entries(raw.computed as Record<string,unknown>);check(entries.length<=32,'computed','Computed variable limit')
  const computed=Object.fromEntries(entries.map(([id,s])=>[identifier(id,'computed.'+id),text(s,'computed.'+id,512)]))
  const pids=parameters.map(p=>p.id),all=[...pids,...Object.keys(computed)];unique(all,'identifiers')
  try{compileExpressions(pids,computed)}catch(e){check(false,'computed',e instanceof Error?e.message:'Invalid expressions')}
  const ref=(v:unknown,p:string):Reference=>typeof v==='number'?n(v,p):(check(typeof v==='string'&&all.includes(v),p,'Unknown variable'),v as string)
  const refs=(v:unknown,p:string)=>array(v,p,1,40).map((x,i)=>ref(x,p+'.'+i))
  const labels=(v:unknown,p:string)=>array(v,p,1,40).map((x,i)=>text(x,p+'.'+i))
  const format=(v:unknown,p:string):Format|undefined=>{if(v===undefined)return undefined;const o=object(v,['decimals','prefix','suffix','percent'],p);const decimals=o.decimals===undefined?undefined:num(o.decimals,p+'.decimals',0,6);check(decimals===undefined||Number.isInteger(decimals),p,'Decimals must be integer');return{decimals,prefix:optionalText(o.prefix,p+'.prefix',40),suffix:optionalText(o.suffix,p+'.suffix',40),percent:boolean(o.percent,p+'.percent')}}
  let samples=0
  const outputs:Output[]=array(raw.outputs,'outputs',1,12).map((v,i)=>{
   const p='outputs.'+i;check(v!==null&&typeof v==='object'&&!Array.isArray(v),p,'Expected output');const type=(v as Record<string,unknown>).type
   switch(type){
    case 'metric':{const o=object(v,['type','label','value','format'],p);return{type,label:text(o.label,p+'.label'),value:ref(o.value,p+'.value'),format:format(o.format,p+'.format')}}
    case 'stackedBar':case 'bar':{const o=object(v,type==='bar'?['type','values','labels','unit','domain']:['type','values','labels','unit','normalize'],p),values=refs(o.values,p+'.values'),ls=labels(o.labels,p+'.labels');check(values.length===ls.length,p,'Labels and values length mismatch');const unit=optionalText(o.unit,p+'.unit',40);if(type==='stackedBar')check(values.every(x=>typeof x!=='number'||x>=0),p+'.values','Stacked bar values must be nonnegative');return type==='bar'?{type,values,labels:ls,unit,domain:domain(o.domain,p+'.domain')}:{type,values,labels:ls,unit,normalize:boolean(o.normalize,p+'.normalize')}}
    case 'table':{const o=object(v,['type','columns','rows'],p),columns=labels(o.columns,p+'.columns');return{type,columns,rows:array(o.rows,p+'.rows',1,40).map((r,j)=>{const q=p+'.rows.'+j,row=object(r,['label','values'],q),values=refs(row.values,q+'.values');check(values.length===columns.length,q,'Column count mismatch');return{label:text(row.label,q+'.label'),values}})}}
    case 'curve':{const o=object(v,['type','parameter','series','samples','domain','unit'],p),parameter=text(o.parameter,p+'.parameter',64),count=num(o.samples,p+'.samples',2,200);check(pids.includes(parameter)&&Number.isInteger(count),p,'Invalid sweep parameter or sample count');samples+=count;check(samples<=600,p,'Curve sample budget exceeded');const d=domain(o.domain,p+'.domain'),par=parameters.find(p=>p.id===parameter)!;check(!d||(d[0]>=par.min&&d[1]<=par.max),p+'.domain','Sweep domain must be within parameter range');return{type,parameter,samples:count,domain:d,unit:optionalText(o.unit,p+'.unit',40),series:array(o.series,p+'.series',1,6).map((s,j)=>{const q=p+'.series.'+j,r=object(s,['label','value'],q);return{label:text(r.label,q+'.label'),value:ref(r.value,q+'.value')}})}}
    default:check(false,p+'.type','Unsupported output type')
   }
  })
  return{title:text(raw.title,'title',160),caption:optionalText(raw.caption,'caption'),parameters,computed,outputs}
 })
}
