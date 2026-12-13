import {useEffect,useId,useMemo,useRef,useState} from 'react'
import {compileExpressions,type Program,type Value} from './expression'
import {createBudget,defaults,evaluateModel,getValue,snap} from './evaluate'
import type {Format,ModelSpec,Output,Parameter} from './schema'
const colors=['#2563eb','#0f766e','#a16207','#9333ea','#be185d','#475569']
function formatNumber(value:number,format?:Format){
 const scaled=format?.percent?value*100:value
 const n=Object.is(scaled,-0)?0:scaled
 if(format?.decimals!==undefined)return n.toLocaleString('en-US',{minimumFractionDigits:format.decimals,maximumFractionDigits:format.decimals})
 return n.toLocaleString('en-US',{maximumSignificantDigits:7})
}
function display(v:Value,format?:Format){if(!v.ok)return '算出不可 ('+v.reason+')';return (format?.prefix??'')+formatNumber(v.value,format)+(format?.percent?'%':'')+(format?.suffix??'')}
function isModelSpec(spec:unknown):spec is ModelSpec{
 return !!spec&&typeof spec==='object'&&typeof (spec as ModelSpec).title==='string'&&Array.isArray((spec as ModelSpec).parameters)&&Array.isArray((spec as ModelSpec).outputs)&&!!(spec as ModelSpec).computed&&typeof (spec as ModelSpec).computed==='object'&&!Array.isArray((spec as ModelSpec).computed)
}
type Curve=Extract<Output,{type:'curve'}>
function curveData(spec:ModelSpec,o:Curve,program:Program,values:Record<string,number>,budget:ReturnType<typeof createBudget>){
 const p=spec.parameters.find(p=>p.id===o.parameter)!,[lo,hi]=o.domain??[p.min,p.max]
 return Array.from({length:o.samples},(_,i)=>{const x=i===o.samples-1?hi:lo+(hi-lo)*i/(o.samples-1);const scope=evaluateModel(spec,program,{...values,[p.id]:x},budget);return{x,ys:o.series.map(s=>getValue(s.value,scope))}})
}
function CurveView({o,data,current,label}:{o:Curve;data:ReturnType<typeof curveData>;current:number;label:string}){
 const valid=data.flatMap(p=>p.ys.flatMap(v=>v.ok?[v.value]:[]));if(!valid.length)return <p>算出不可 — 有効なサンプルがありません</p>
 const lo=data[0].x,hi=data[data.length-1].x,y0=Math.min(...valid),y1=Math.max(...valid),span=y1-y0,xSpan=hi-lo
 const px=(v:number)=>60+(xSpan?490*(v-lo)/xSpan:0),py=(v:number)=>span>0?170-140*(v-y0)/span:95
 return <><svg viewBox="0 0 600 210" width="100%" role="img" aria-label={label+' の感度曲線'}><path d="M60 20V170H550" stroke="currentColor" fill="none"/><text x="55" y="30" fontSize="11" textAnchor="end" fill="currentColor">{display({ok:true,value:y1})}</text>{y0!==y1&&<text x="55" y="174" fontSize="11" textAnchor="end" fill="currentColor">{display({ok:true,value:y0})}</text>}{o.unit&&<text x="60" y="14" fontSize="11" fill="currentColor">{o.unit}</text>}<text x="60" y="185" fontSize="11" textAnchor="start" fill="currentColor">{display({ok:true,value:lo})}</text><text x="550" y="185" fontSize="11" textAnchor="end" fill="currentColor">{display({ok:true,value:hi})}</text><text x="305" y="201" textAnchor="middle" fontSize="12" fill="currentColor">{label}</text>{current>=lo&&current<=hi&&<line x1={px(current)} y1="20" x2={px(current)} y2="170" stroke="currentColor" strokeDasharray="4 4"/>}{o.series.map((s,j)=>{let d='',pen=false;for(const p of data){const y=p.ys[j];if(!y.ok){pen=false;continue}d+=(pen?' L':' M')+px(p.x)+' '+py(y.value);pen=true}return d?<path key={j} d={d} stroke={colors[j]} fill="none" strokeWidth="2.5" strokeDasharray={j?String(3+j*2)+' 3':undefined}/>:null})}</svg><ul>{o.series.map((s,i)=><li key={i}><span style={{color:colors[i]}} aria-hidden="true">● </span>{s.label}{o.unit?' ('+o.unit+')':''}</li>)}</ul><details><summary>Sample values</summary><div className="md-visual-scroll"><table><thead><tr><th scope="col">{label}</th>{o.series.map((s,i)=><th scope="col" key={i}>{s.label}</th>)}</tr></thead><tbody>{data.map((p,i)=><tr key={i}><th scope="row">{display({ok:true,value:p.x})}</th>{p.ys.map((y,j)=><td key={j}>{display(y)}</td>)}</tr>)}</tbody></table></div></details></>
}
function OutputView({o,scope,curve,current,parameterLabel}:{o:Output;scope:Map<string,Value>;curve?:ReturnType<typeof curveData>;current:number;parameterLabel:string}){
 const v=(ref:string|number)=>getValue(ref,scope)
 switch(o.type){
 case 'metric':return <div className="md-model-metric"><span>{o.label}</span><strong>{display(v(o.value),o.format)}</strong></div>
 case 'table':return <div className="md-visual-scroll"><table><thead><tr><th scope="col"><span className="article-visual__sr-only">Row</span></th>{o.columns.map((c,i)=><th scope="col" key={i}>{c}</th>)}</tr></thead><tbody>{o.rows.map((r,i)=><tr key={i}><th scope="row">{r.label}</th>{r.values.map((ref,j)=><td key={j}>{display(v(ref))}</td>)}</tr>)}</tbody></table></div>
 case 'curve':return curve?<CurveView o={o} data={curve} current={current} label={parameterLabel}/>:<p>算出不可 — 曲線を計算できません</p>
 case 'stackedBar':{const vs=o.values.map(v),values=vs.flatMap(r=>r.ok?[r.value]:[]),total=values.reduce((s,n)=>s+n,0),ok=values.length===vs.length&&values.every(n=>n>=0&&Number.isFinite(n))&&Number.isFinite(total)&&total>0;return <>{ok?<div className="md-visual-stack" aria-hidden="true">{values.map((n,i)=><div key={i} style={{width:n/total*100+'%',background:colors[i%colors.length]}}/>)}</div>:<p>算出不可 — stacked bars require nonnegative values and a positive total</p>}<ul>{o.labels.map((l,i)=><li key={i}>{l}: {display(vs[i])} {o.unit??''}{ok&&o.normalize?' ('+(values[i]/total*100).toFixed(1)+'%)':''}</li>)}</ul></>}
 case 'bar':{const vs=o.values.map(v),values=vs.flatMap(r=>r.ok?[r.value]:[]);if(!values.length)return <p>算出不可 — 有効な値がありません</p>;const [min,max]=o.domain??[Math.min(0,...values),Math.max(0,...values)];const span=max-min;const scale=(n:number)=>span>0?Math.max(0,Math.min(100,(n-min)/span*100)):0;const baseline=scale(0);return <>{o.labels.map((l,i)=>{const r=vs[i];return <div key={i}>{l}: {display(r)} {o.unit??''}{r.ok&&<div className="md-visual-track" style={{position:'relative'}} aria-hidden="true"><div className="md-visual-bar" style={{position:'absolute',left:Math.min(baseline,scale(r.value))+'%',width:Math.abs(scale(r.value)-baseline)+'%'}}/></div>}</div>})}<small>Scale: {formatNumber(min)} – {formatNumber(max)} {o.unit??''}</small></>}
 }
}
function ParameterControl({p,id,value,draft,onChange,onDraft,onBlur}:{p:Parameter;id:string;value:number;draft?:string;onChange:(n:number)=>void;onDraft:(raw:string)=>void;onBlur:()=>void}){
 const descriptionId=id+'description'
 const text=formatNumber(value)+(p.unit?' '+p.unit:'')
 return <div className="md-model-control"><label htmlFor={id}>{p.label}</label><output htmlFor={id}>{text}</output>{p.description&&<p id={descriptionId} className="md-model-description">{p.description}</p>}{p.control==='slider'?<input id={id} type="range" min={p.min} max={p.max} step={p.step} value={value} aria-valuetext={text} aria-describedby={p.description?descriptionId:undefined} onChange={e=>{const raw=e.currentTarget.value;if(raw!=='')onChange(Number(raw))}}/>:<input id={id} type="number" min={p.min} max={p.max} step={p.step} value={draft??String(value)} aria-describedby={p.description?descriptionId:undefined} onChange={e=>{const raw=e.currentTarget.value;onDraft(raw);if(raw.trim()===''||raw==='-'||raw==='.')return;const n=Number(raw);if(Number.isFinite(n))onChange(n)}} onBlur={onBlur}/>}</div>
}
export function ModelView({spec,alt}:{spec:ModelSpec;alt:string}){
 const id=useId(),[values,setValues]=useState<Record<string,number>>(()=>isModelSpec(spec)?defaults(spec):{}),[drafts,setDrafts]=useState<Record<string,string>>({}),[announcement,setAnnouncement]=useState('')
 const analysis=useMemo<{program?:Program;error?:string}>(()=>{
  if(!isModelSpec(spec))return{error:'Invalid model specification'}
  try{return{program:compileExpressions(spec.parameters.map(p=>p.id),spec.computed)}}catch(e){return{error:e instanceof Error?e.message:'Invalid model specification'}}
 },[spec])
 const specKey=useMemo(()=>{try{return JSON.stringify(spec)}catch{return ''}},[spec]),lastSpec=useRef(specKey)
 const {scope,curves}=useMemo(()=>{
  if(!analysis.program||!isModelSpec(spec))return{scope:new Map<string,Value>(),curves:[] as (ReturnType<typeof curveData>|undefined)[]}
  const budget=createBudget(),scope=evaluateModel(spec,analysis.program,values,budget),curves=spec.outputs.map(o=>o.type==='curve'?curveData(spec,o,analysis.program!,values,budget):undefined)
  return{scope,curves}
 },[analysis,spec,values])
 useEffect(()=>{if(lastSpec.current===specKey)return;lastSpec.current=specKey;if(isModelSpec(spec)){setValues(defaults(spec));setDrafts({})}},[spec,specKey])
 useEffect(()=>{
  if(!analysis.program||!isModelSpec(spec)||!scope.size)return
  const metric=spec.outputs.find(o=>o.type==='metric')
  const summary=spec.parameters.slice(0,3).map(p=>p.label+' '+formatNumber(values[p.id]??p.default)+(p.unit?' '+p.unit:'')).join('、')
  const text=metric?summary+'、'+metric.label+' '+display(getValue(metric.value,scope),metric.format):summary
  const timer=setTimeout(()=>setAnnouncement(text),500)
  return()=>clearTimeout(timer)
 },[analysis,scope,spec,values])
 if(!isModelSpec(spec)||!analysis.program)return <figure className="md-visual md-model" aria-label={alt}><figcaption><strong>{isModelSpec(spec)?spec.title:'Model unavailable'}</strong></figcaption><p>{alt}</p><p>算出不可 — {analysis.error??'Invalid model specification'}</p></figure>
 const titleId=id+'title',captionId=id+'caption',altId=id+'alt',program=analysis.program
 const describedBy=[alt&&alt!==spec.title?altId:null,spec.caption?captionId:null].filter(Boolean).join(' ')||undefined
 return <figure className="md-visual md-model" aria-labelledby={titleId} aria-describedby={describedBy}><figcaption><strong id={titleId}>{spec.title}</strong>{spec.caption&&<p id={captionId}>{spec.caption}</p>}</figcaption>{alt&&alt!==spec.title&&<p id={altId} className="article-visual__sr-only">{alt}</p>}<div className="md-model-controls">{spec.parameters.map(p=>{const value=values[p.id]??p.default;return <ParameterControl key={p.id} p={p} id={id+p.id} value={value} draft={drafts[p.id]} onChange={n=>setValues(old=>({...old,[p.id]:snap(p,n)}))} onDraft={raw=>setDrafts(old=>({...old,[p.id]:raw}))} onBlur={()=>{setDrafts(old=>{const next={...old};delete next[p.id];return next});setValues(old=>({...old,[p.id]:snap(p,old[p.id]??p.default)}))}}/>})}<button type="button" onClick={()=>{setValues(defaults(spec));setDrafts({})}}>初期値に戻す</button></div><div className="md-model-outputs">{spec.outputs.map((o,i)=><div key={i} className="md-model-output"><OutputView o={o} scope={scope} curve={curves[i]} current={o.type==='curve'?values[o.parameter]??spec.parameters.find(p=>p.id===o.parameter)?.default??0:0} parameterLabel={o.type==='curve'?spec.parameters.find(p=>p.id===o.parameter)?.label??o.parameter:''}/></div>)}</div><div className="article-visual__sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div></figure>
}
