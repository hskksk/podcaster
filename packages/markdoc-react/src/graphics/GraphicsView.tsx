import {useId} from 'react'
import {arrowGeometry,layoutGraphics,textLines,textSize,wrapText} from './layout'
import {TONES,type GraphicsSpec,type Tone} from './schema'
const color:Record<Tone,string>={
 neutral:'currentColor',
 primary:'var(--md-graphics-primary, #2563eb)',
 accent:'var(--md-graphics-accent, #9333ea)',
 success:'var(--md-graphics-success, #0f766e)',
 warning:'var(--md-graphics-warning, #a16207)',
 danger:'var(--md-graphics-danger, #be123c)',
 muted:'var(--md-graphics-muted, #64748b)',
}
const ARROW_LABEL_SIZE=11,ARROW_LABEL_WIDTH=140
export function GraphicsView({spec,alt}:{spec:GraphicsSpec;alt:string}){
 const rawId=useId(),uid='mdg-'+rawId.replace(/[^a-zA-Z0-9_-]/g,'_')
 const {items,anchors,shapes}=layoutGraphics(spec)
 const marker=(tone:Tone)=>uid+'-'+tone
 const minWidth=Math.min(spec.viewBox[2],720)
 return <figure className="md-visual md-graphics">
  {(spec.title||spec.caption)&&<figcaption>{spec.title&&<strong>{spec.title}</strong>}{spec.caption&&<p>{spec.caption}</p>}</figcaption>}
  <div className="md-graphics__scroll" tabIndex={0} role="group" aria-label={alt}>
   <svg viewBox={spec.viewBox.join(' ')} width="100%" role="img" aria-label={alt} style={{minWidth}}>
    <defs>{TONES.map(k=><marker key={k} id={marker(k)} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto" markerUnits="strokeWidth"><path d="M0 0L7 3.5L0 7Z" fill={color[k]}/></marker>)}</defs>
    {items.map(({node:n,dx,dy,opacity},i)=>{
     const c=color[n.tone??'neutral'];let body
     switch(n.type){
      case 'rect':body=<rect x={n.x} y={n.y} width={n.width} height={n.height} rx={n.radius} fill={c} fillOpacity=".12" stroke={c}/>;break
      case 'circle':body=<circle cx={n.cx} cy={n.cy} r={n.r} fill={c} fillOpacity=".12" stroke={c}/>;break
      case 'line':body=<line x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} stroke={c} strokeWidth={n.strokeWidth} strokeDasharray={n.dash?.join(' ')}/>;break
      case 'path':body=<path d={n.commands.map(cmd=>cmd.join(' ')).join(' ')} stroke={c} strokeWidth="1.5" fill="none"/>;break
      case 'text':body=<text x={n.x} y={n.y} textAnchor={n.align==='center'?'middle':n.align==='right'?'end':'start'} fontSize={textSize[n.size]} fontWeight={n.weight} fill={c}>{textLines(n).map((l,j)=><tspan key={j} x={n.x} dy={j?textSize[n.size]*1.25:0}>{l}</tspan>)}</text>;break
      case 'axis':{const horizontal=n.orientation==='horizontal';body=<g stroke={c} fill={c}><line x1={n.x} y1={n.y} x2={n.x+(horizontal?n.length:0)} y2={n.y-(horizontal?0:n.length)}/>{n.ticks.map(t=>{const z=(t-n.domain[0])/(n.domain[1]-n.domain[0])*n.length;const x=n.x+(horizontal?z:0),y=n.y-(horizontal?0:z);return <g key={t}><line x1={x} y1={y} x2={x+(horizontal?0:-4)} y2={y+(horizontal?4:0)}/><text x={x+(horizontal?0:-6)} y={y+(horizontal?15:4)} textAnchor={horizontal?'middle':'end'} stroke="none" fontSize="10">{Number(t.toPrecision(5))}</text></g>})}{n.unit&&<text x={n.x+n.length} y={n.y+28} textAnchor="end" stroke="none" fontSize="10">{n.unit}</text>}</g>;break}
      case 'arrow':{const g=arrowGeometry(n,dx,dy,anchors,shapes),lines=n.label?wrapText(n.label,ARROW_LABEL_SIZE,ARROW_LABEL_WIDTH):[];return <g key={i} opacity={opacity}><path d={g.d} fill="none" stroke={c} strokeWidth="1.5" markerEnd={'url(#'+marker(n.tone??'neutral')+')'}/>{lines.length>0&&<text x={g.label[0]} y={g.label[1]} textAnchor="middle" fill={c} fontSize={ARROW_LABEL_SIZE}>{lines.map((line,j)=><tspan key={j} x={g.label[0]} dy={j?ARROW_LABEL_SIZE*1.2:0}>{line}</tspan>)}</text>}</g>}
     }
     return <g key={i} transform={'translate('+dx+' '+dy+')'} opacity={opacity}>{body}</g>
    })}
   </svg>
  </div>
 </figure>
}
