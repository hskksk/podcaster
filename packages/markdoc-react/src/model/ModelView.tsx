import {useId,useMemo,useState} from 'react'
import {compileExpressions,type Budget,type Program,type Value} from './expression'
import {createBudget,defaults,evaluateModel,getValue,snap} from './evaluate'
import type {Format,ModelSpec,Output} from './schema'
const colors=['#2563eb','#0f766e','#a16207','#9333ea','#be185d','#475569']
function display(v:Value,format?:Format){if(!v.ok)return '算出不可 ('+v.reason+')';const n=format?.percent?v.value*100:v.value;return (format?.prefix??'')+(format?.decimals===undefined?Number(n.toPrecision(7)).toLocaleString('en-US'):n.toFixed(format.decimals))+(format?.percent?'%':'')+(format?.suffix??'')}
type Curve=Extract<Output,{type:'curve'}>
function curveData(spec:ModelSpec,o:Curve,program:Program,values:Record<string,number>,budget:Budget){
 const p=spec.parameters.find(p=>p.id===o.parameter)!,[lo,hi]=o.domain??[p.min,p.max]
 return Array.from({length:o.samples},(_,i)=>{const x=i===o.samples-1?hi:lo+(hi-lo)*i/(o.samples-1);const scope=evaluateModel(spec,program,{...values,[p.id]:x},budget);return{x,ys:o.series.map(s=>getValue(s.value,scope))}})
}
function CurveView({o,data,current}:{o:Curve;data:ReturnType<typeof curveData>;current:number}){
 const valid=data.flatMap(p=>p.ys.flatMap(v=>v.ok?[v.value]:[]));if(!valid.length)return <p>算出不可 — no valid samples</p>
 const lo=data[0].x,hi=data[data.length-1].x,y0=Math.min(...valid),y1=Math.max(...valid),span=y1===y0?1:y1-y0
 const px=(v:number)=>60+490*(v-lo)/(hi-lo),py=(v:number)=>170-140*(v-y0)/span
 return <><svg viewBox="0 0 600 205" width="100%" role="img" aria-label={'Parameter sweep: '+o.parameter}><path d="M60 20V170H550" stroke="currentColor" fill="none"/><text x="55" y="30" fontSize="11" textAnchor="end" fill="currentColor">{display({ok:true,value:y1})}</text><text x="55" y="174" fontSize="11" textAnchor="end" fill="currentColor">{display({ok:true,value:y0})}</text><text x="60" y="185" fontSize="11" fill="currentColor">{lo}</text><text x="550" y="185" fontSize="11" textAnchor="end" fill="currentColor">{hi}</text><text x="305" y="201" textAnchor="middle" fontSize="12" fill="currentColor">{o.parameter}</text>{current>=lo&&current<=hi&&<line x1={px(current)} y1="20" x2={px(current)} y2="170" stroke="currentColor" strokeDasharray="4 4"/>}{o.series.map((s,j)=>{let d='',pen=false;for(const p of data){const y=p.ys[j];if(!y.ok){pen=false;continue}d+=(pen?' L':' M')+px(p.x)+' '+py(y.value);pen=true}return <path key={j} d={d} stroke={colors[j]} fill="none" strokeWidth="2.5" strokeDasharray={j?String(3+j*2)+' 3':undefined}/>})}</svg><ul>{o.series.map((s,i)=><li key={i}><span style={{color:colors[i]}}>● </span>{s.label}{o.unit?' ('+o.unit+')':''}</li>)}</ul><details><summary>Sample values</summary><div className="md-visual-scroll"><table><thead><tr><th>{o.parameter}</th>{o.series.map((s,i)=><th key={i}>{s.label}</th>)}</tr></thead><tbody>{data.map((p,i)=><tr key={i}><td>{display({ok:true,value:p.x})}</td>{p.ys.map((y,j)=><td key={j}>{display(y)}</td>)}</tr>)}</tbody></table></div></details></>
}
function OutputView({o,scope,curve,current}:{o:Output;scope:Map<string,Value>;curve?:ReturnType<typeof curveData>;current:number}){
 const v=(ref:string|number)=>getValue(ref,scope)
 switch(o.type){
 case 'metric':return <div className="md-model-metric"><span>{o.label}</span><strong>{display(v(o.value),o.format)}</strong></div>
 case 'table':return <div className="md-visual-scroll"><table><thead><tr><th scope="col"> </th>{o.columns.map((c,i)=><th scope="col" key={i}>{c}</th>)}</tr></thead><tbody>{o.rows.map((r,i)=><tr key={i}><th scope="row">{r.label}</th>{r.values.map((ref,j)=><td key={j}>{display(v(ref))}</td>)}</tr>)}</tbody></table></div>
 case 'curve':return <CurveView o={o} data={curve!} current={current}/>
 case 'stackedBar':{const vs=o.values.map(v),values=vs.flatMap(r=>r.ok?[r.value]:[]),total=values.reduce((s,n)=>s+n,0),ok=values.length===vs.length&&values.every(n=>n>=0)&&Number.isFinite(total)&&total>0;return <>{ok?<div className="md-visual-stack">{values.map((n,i)=><div key={i} style={{width:n/total*100+'%',background:colors[i%colors.length]}}/>)}</div>:<p>算出不可 — stacked bars require nonnegative values and a positive total</p>}<ul>{o.labels.map((l,i)=><li key={i}>{l}: {display(vs[i])} {o.unit??''}{ok&&o.normalize?' ('+(values[i]/total*100).toFixed(1)+'%)':''}</li>)}</ul></>}
 case 'bar':{const vs=o.values.map(v),values=vs.flatMap(r=>r.ok?[r.value]:[]);const [min,max]=o.domain??[Math.min(0,...values),Math.max(0,...values)];const scale=(n:number)=>max===min?0:Math.max(0,Math.min(100,(n-min)/(max-min)*100));return <>{o.labels.map((l,i)=>{const r=vs[i];return <div key={i}>{l}: {display(r)} {o.unit??''}{r.ok&&<div className="md-visual-track" style={{position:'relative'}}><div className="md-visual-bar" style={{position:'absolute',left:Math.min(scale(0),scale(r.value))+'%',width:Math.abs(scale(r.value)-scale(0))+'%'}}/></div>}</div>})}<small>Scale: {min} – {max} {o.unit??''}</small></>}
 }
}
export function ModelView({spec,alt}:{spec:ModelSpec;alt:string}){
 const id=useId(),[values,setValues]=useState(()=>defaults(spec))
 const program=useMemo(()=>compileExpressions(spec.parameters.map(p=>p.id),spec.computed),[spec])
 const {scope,curves}=useMemo(()=>{const budget=createBudget(),scope=evaluateModel(spec,program,values,budget),curves=spec.outputs.map(o=>o.type==='curve'?curveData(spec,o,program,values,budget):undefined);return{scope,curves}},[spec,program,values])
 return <figure className="md-visual md-model" aria-label={alt}><figcaption><strong>{spec.title}</strong>{spec.caption&&<p>{spec.caption}</p>}</figcaption><div className="md-model-controls">{spec.parameters.map(p=><div key={p.id}><label htmlFor={id+p.id}>{p.label} ({values[p.id]??p.default}{p.unit?' '+p.unit:''})</label>{p.description&&<p>{p.description}</p>}<input id={id+p.id} type={p.control==='slider'?'range':'number'} min={p.min} max={p.max} step={p.step} value={values[p.id]??p.default} onChange={e=>{if(e.currentTarget.value!=='')setValues(old=>({...old,[p.id]:snap(p,Number(e.currentTarget.value))}))}}/></div>)}<button type="button" onClick={()=>setValues(defaults(spec))}>初期値に戻す</button></div><div className="md-model-outputs">{spec.outputs.map((o,i)=><div key={i} className="md-model-output"><OutputView o={o} scope={scope} curve={curves[i]} current={o.type==='curve'?values[o.parameter]:0}/></div>)}</div></figure>
}
