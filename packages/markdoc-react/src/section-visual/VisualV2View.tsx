import { useId } from 'react'
import { ArticleVisualView } from './ArticleVisualView'
import { NEW_VISUAL_TYPES, type ArticleVisualSpecV2, type NewVisualSpec } from './parse-v2'
import type { ArticleVisualSpecV1 } from './types'

const tones=['#2563eb','#0f766e','#a16207','#9333ea','#be185d','#475569']
const fmt=(n:number)=>Number(n.toPrecision(5)).toLocaleString('en-US')
type Cycle=Extract<NewVisualSpec,{type:'cycle'}>
// Tarjan SCCs, then a deterministic topological layer for the condensation DAG.
export function cycleLayout(spec:Cycle) {
 const adj=new Map(spec.nodes.map(n=>[n.id,[] as string[]]));for(const e of spec.edges)adj.get(e.from)!.push(e.to)
 let index=0;const ids=new Map<string,number>(),low=new Map<string,number>(),stack:string[]=[],active=new Set<string>(),groups:string[][]=[]
 function visit(v:string){ids.set(v,index);low.set(v,index++);stack.push(v);active.add(v);for(const w of adj.get(v)!){if(!ids.has(w)){visit(w);low.set(v,Math.min(low.get(v)!,low.get(w)!))}else if(active.has(w))low.set(v,Math.min(low.get(v)!,ids.get(w)!))}if(low.get(v)===ids.get(v)){const g:string[]=[];let w:string;do{w=stack.pop()!;active.delete(w);g.push(w)}while(w!==v);groups.push(g.reverse())}}
 for(const n of spec.nodes)if(!ids.has(n.id))visit(n.id)
 const groupOf=new Map<string,number>();groups.forEach((g,i)=>g.forEach(n=>groupOf.set(n,i)))
 const levels=groups.map(()=>0);for(let i=0;i<groups.length;i++)for(const e of spec.edges){const a=groupOf.get(e.from)!,b=groupOf.get(e.to)!;if(a!==b)levels[b]=Math.max(levels[b],levels[a]+1)}
 const pos=new Map<string,{x:number;y:number}>();const offsets=new Map<number,number>();let height=160
 groups.forEach((g,i)=>{const l=levels[i],r=g.length>1?Math.max(60,g.length*22):0;const y=(offsets.get(l)??20)+r+55;const x=110+l*250;g.forEach((id,j)=>{const angle=2*Math.PI*j/g.length-Math.PI/2;pos.set(id,{x:x+r*Math.cos(angle),y:y+r*Math.sin(angle)})});offsets.set(l,y+r+65);height=Math.max(height,y+r+75)})
 const xs=[...pos.values()].map(p=>p.x);const shift=Math.max(0,80-Math.min(...xs));for(const p of pos.values())p.x+=shift
 return {pos,width:Math.max(250,Math.max(...xs)+shift+85),height}
}
function CycleView({spec}:{spec:Cycle}){
 const id=useId(),{pos,width,height}=cycleLayout(spec)
 const label=(id:string)=>spec.nodes.find(n=>n.id===id)!.label
 return <><div className="md-visual-scroll"><svg viewBox={'0 0 '+width+' '+height} width={width} role="img" aria-label="Directed relationships">
 <defs><marker id={id} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="currentColor"/></marker></defs>
 {spec.edges.map((e,i)=>{const a=pos.get(e.from)!,b=pos.get(e.to)!;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);const ax=d?dx/d:0,ay=d?dy/d:0;const x1=a.x+ax*26,y1=a.y+ay*26,x2=b.x-ax*29,y2=b.y-ay*29;const off=spec.edges.some(k=>k.from===e.to&&k.to===e.from)?22:0;const cx=(x1+x2)/2-ay*off,cy=(y1+y2)/2+ax*off;return <g key={i}><path d={d?'M'+x1+' '+y1+' Q'+cx+' '+cy+' '+x2+' '+y2:'M'+(a.x-18)+' '+(a.y-18)+' C'+(a.x-55)+' '+(a.y-75)+' '+(a.x+55)+' '+(a.y-75)+' '+(a.x+18)+' '+(a.y-18)} fill="none" stroke="currentColor" markerEnd={'url(#'+id+')'}/>{e.polarity&&<text x={d?cx:a.x} y={d?cy-6:a.y-55} fill="currentColor" textAnchor="middle" fontSize="12">{e.polarity}</text>}</g>})}
 {spec.nodes.map(n=>{const p=pos.get(n.id)!;return <g key={n.id}><circle cx={p.x} cy={p.y} r="25" fill="var(--markdoc-surface)" stroke="currentColor"/><text x={p.x} y={p.y+4} textAnchor="middle" fill="currentColor" fontSize="12">{spec.nodes.indexOf(n)+1}</text></g>})}
 </svg></div><ol>{spec.nodes.map(n=><li key={n.id}>{n.label}{n.detail?' — '+n.detail:''}</li>)}</ol><ul>{spec.edges.map((e,i)=><li key={i}>{label(e.from)} → {label(e.to)} {e.polarity||''} {e.label||''}</li>)}</ul></>
}
function Distribution({spec}:{spec:Extract<NewVisualSpec,{type:'distribution'}>}){
 const pts=spec.series.flatMap(s=>s.points),min=Math.min(...pts.map(p=>p.value)),max=Math.max(...pts.map(p=>p.value)),top=Math.max(...pts.map(p=>p.density),1e-100)
 const x=(v:number)=>48+510*(v-min)/(max-min),y=(v:number)=>176-146*v/top
 return <><svg viewBox="0 0 600 215" width="100%" role="img" aria-label={spec.axisLabel+' distribution'}><path d="M48 18V176H558" stroke="currentColor" fill="none"/><text x="45" y="16" fill="currentColor" fontSize="11">density</text><text x="48" y="191" fill="currentColor" fontSize="11">{fmt(min)}</text><text x="558" y="191" fill="currentColor" fontSize="11" textAnchor="end">{fmt(max)}</text><text x="300" y="209" fill="currentColor" textAnchor="middle" fontSize="12">{spec.axisLabel}{spec.unit?' ('+spec.unit+')':''}</text>{spec.series.map((s,i)=><polyline key={i} points={s.points.map(p=>x(p.value)+','+y(p.density)).join(' ')} fill="none" stroke={tones[i]} strokeWidth="2.5" strokeDasharray={i?String(3+i*2)+' 3':undefined}/>)}</svg><p>Basis: {spec.basis}; shared density scale (max {fmt(top)}).</p><ul>{spec.series.map((s,i)=><li key={i}><span style={{color:tones[i]}}>● </span>{s.label}</li>)}</ul></>
}
function Body({spec}:{spec:NewVisualSpec}){
 switch(spec.type){
  case 'cycle': return <CycleView spec={spec}/>
  case 'distribution':return <Distribution spec={spec}/>
  case 'bottleneck':{const values=spec.stages.map(s=>s.capacity/s.required),min=Math.min(...values),max=Math.max(...values,1);return <><p>Output: {fmt(min)} {spec.unit}</p>{spec.stages.map((s,i)=><div key={s.id}><div>{s.label}: {fmt(values[i])} {spec.unit}{values[i]===min?' (bottleneck)':''}</div><div className="md-visual-track"><div className="md-visual-bar" style={{width:values[i]/max*100+'%',background:values[i]===min?'#a16207':undefined}}/></div></div>)}</>}
  case 'layers':return <ol className="md-visual-layers">{spec.layers.map((l,i)=><li key={i}><strong>{l.label}</strong>{l.detail&&<p>{l.detail}</p>}<ul>{l.items.map((v,j)=><li key={j}>{v.label}{v.detail?' — '+v.detail:''}</li>)}</ul></li>)}</ol>
  case 'heatmap':{const map=new Map(spec.cells.map(c=>[JSON.stringify([c.row,c.column]),c.value]));const scale=spec.scale;const alpha=(v:number|string)=>scale.kind==='numeric'?(Number(v)-scale.min)/(scale.max-scale.min):scale.values.indexOf(String(v))/(scale.values.length-1);return <><p>Scale: {scale.kind==='numeric'?scale.min+' – '+scale.max:scale.values.join(' → ')}; — = missing</p><div className="md-visual-scroll"><table><thead><tr><th scope="col"> </th>{spec.columns.map(c=><th key={c.id} scope="col">{c.label}</th>)}</tr></thead><tbody>{spec.rows.map(r=><tr key={r.id}><th scope="row">{r.label}</th>{spec.columns.map(c=>{const v=map.get(JSON.stringify([r.id,c.id]));return <td key={c.id} style={{background:v==null?undefined:'rgba(37,99,235,'+(.08+alpha(v)*.25)+')'}}>{v??'—'}</td>})}</tr>)}</tbody></table></div></>}
  case 'decomposition':{const children=(parts:typeof spec.parts)=><ul>{parts.map((p,i)=><li key={i}>{p.label}{p.value!==undefined?' — '+fmt(p.value)+' '+(spec.unit??''):''}{p.children&&children(p.children)}</li>)}</ul>;return <><strong>{spec.total.label}{spec.total.value!==undefined?' — '+fmt(spec.total.value)+' '+(spec.unit??''):''}</strong>{spec.mode==='quantitative'&&!!spec.total.value&&<div className="md-visual-stack">{spec.parts.map((p,i)=><div key={i} title={p.label} style={{width:p.value!/spec.total.value!*100+'%',background:tones[i%tones.length]}}/>)}</div>}{children(spec.parts)}</>}
 }
}
export function VisualV2View({spec,alt,theme}:{spec:ArticleVisualSpecV2;alt:string;theme?:'light'|'dark'}){
 if(!NEW_VISUAL_TYPES.includes(spec.type as typeof NEW_VISUAL_TYPES[number]))return <ArticleVisualView spec={spec as ArticleVisualSpecV1} alt={alt} theme={theme}/>
 return <figure className="md-visual" aria-label={alt}><figcaption><strong>{spec.title}</strong>{spec.caption&&<p>{spec.caption}</p>}</figcaption><Body spec={spec as NewVisualSpec}/></figure>
}
