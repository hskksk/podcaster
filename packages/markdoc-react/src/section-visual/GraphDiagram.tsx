import { useId } from 'react'
import { layoutFlow, type GraphNode, type GraphEdge } from './graphLayout'

export function GraphDiagram({nodes,edges}:{nodes:GraphNode[];edges:GraphEdge[]}) {
  const marker=useId(),title=useId(),description=useId()
  const {width,height,boxes,routes}=layoutFlow(nodes,edges)
  const names=new Map(nodes.map(n=>[n.id,n.label]))
  const relation=(edge:GraphEdge)=>names.get(edge.from)+' → '+names.get(edge.to)+(edge.label?' — '+edge.label:'')
  return <div className="article-visual__graph">
    <div className="article-visual__graph-scroll" tabIndex={0} role="region" aria-label="Process diagram (scroll if needed)">
      <svg className="article-visual__graph-svg" viewBox={'0 0 '+width+' '+height} width={width} height={height}
        role="img" aria-labelledby={title} aria-describedby={description}>
        <title id={title}>Directed flow</title>
        <desc id={description}>{nodes.map(n=>n.label+(n.detail?' — '+n.detail:'')).join('; ')}. {edges.map(relation).join('; ')}</desc>
        <defs><marker id={marker} markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" className="article-visual__graph-arrowhead"/></marker></defs>
        {routes.map(e=><polyline key={e.index} data-edge-from={e.from} data-edge-to={e.to}
          points={e.points.map(p=>p.x+','+p.y).join(' ')} className="article-visual__graph-edge"
          markerEnd={'url(#'+marker+')'}/>)}
        {boxes.map(b=>{
          const textHeight=b.lines.length*18+(b.details.length?5+b.details.length*15:0)
          const top=b.y+(b.height-textHeight)/2
          return <g key={b.id} data-node-id={b.id} data-emphasis={b.emphasis||undefined} className="article-visual__graph-node">
            <rect x={b.x} y={b.y} width={b.width} height={b.height} rx="7"/>
            <text x={b.x+b.width/2} y={top+14} textAnchor="middle" className="article-visual__graph-label">{b.lines.map((line,i)=><tspan key={i} x={b.x+b.width/2} dy={i?18:0}>{line}</tspan>)}</text>
            {!!b.details.length&&<text x={b.x+b.width/2} y={top+b.lines.length*18+17} textAnchor="middle" className="article-visual__graph-detail">{b.details.map((line,i)=><tspan key={i} x={b.x+b.width/2} dy={i?15:0}>{line}</tspan>)}</text>}
          </g>
        })}
        {routes.filter(e=>e.badge).map(e=><g key={e.index} className="article-visual__graph-edge-key" aria-hidden="true">
          <circle cx={e.badge!.x} cy={e.badge!.y} r="9"/>
          <text x={e.badge!.x} y={e.badge!.y+3.5} textAnchor="middle">{e.index+1}</text>
        </g>)}
      </svg>
    </div>
    {routes.some(e=>e.label)&&<ul className="article-visual__graph-legend">
      {routes.filter(e=>e.label).map(e=><li key={e.index}><span>{e.index+1}</span><div><small>{names.get(e.from)} → {names.get(e.to)}</small><strong>{e.label}</strong></div></li>)}
    </ul>}
  </div>
}
