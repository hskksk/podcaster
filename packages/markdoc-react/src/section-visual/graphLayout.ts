import { layerNodes } from './flowLayers'

export type GraphNode = { id: string; label: string; detail?: string; emphasis?: boolean }
export type GraphEdge = { from: string; to: string; label?: string }
export type Point = { x: number; y: number }
export type NodeBox = GraphNode & { x: number; y: number; width: number; height: number; lines: string[]; details: string[] }
export type RoutedEdge = GraphEdge & { index: number; points: Point[]; badge?: Point }

// Conservative, deterministic text bounds: no browser measurement or font-loading
// dependency during SSR. CJK and wide Latin glyphs get a full em.
export function wrapLabel(value: string, width: number, fontSize = 14): string[] {
  const lines: string[] = []
  for (const paragraph of value.split('\n')) {
    let line = '', used = 0
    for (const char of Array.from(paragraph)) {
      const advance = (/^[a-z0-9.,:;!| ]$/i.test(char) && !/[MWmw]/.test(char)) ? fontSize * .78 : fontSize
      if (line && used + advance > width) { lines.push(line.trimEnd()); line = ''; used = 0 }
      if (!line && char === ' ') continue
      line += char
      used += advance
    }
    lines.push(line.trimEnd())
  }
  return lines
}

export function layoutFlow(nodes: GraphNode[], edges: GraphEdge[]) {
  const raw = layerNodes(nodes, edges)
  const byId = new Map(nodes.map(n => [n.id, n]))
  const order = new Map(nodes.map((n, i) => [n.id, i]))
  const rank = new Map<string, number>()
  const layers = raw.map((ids, i) => {
    // Prefer author order at the roots; place successors close to predecessors.
    const average = (id: string) => {
      const parents = edges.filter(e => e.to === id).map(e => order.get(e.from) ?? 0)
      return parents.length ? parents.reduce((a,b) => a+b,0)/parents.length : order.get(id) ?? 0
    }
    const layer = [...ids].sort((a,b) => average(a)-average(b) || (order.get(a) ?? 0)-(order.get(b) ?? 0))
    layer.forEach((id,j) => {rank.set(id,i); order.set(id,j)})
    return layer
  })
  const valid = edges.map((e,index) => ({...e,index})).filter(e =>
    rank.has(e.from) && rank.has(e.to) && rank.get(e.from)! < rank.get(e.to)!)
  const skip = valid.filter(e => rank.get(e.to)! - rank.get(e.from)! > 1)
  const skipIndex = new Map(skip.map((e,i) => [e.index,i]))
  const nodeWidth = 166, columnGap = 22, pad = 12
  const contentWidth = Math.max(1,...layers.map(l => l.length))* (nodeWidth+columnGap)-columnGap
  const width = pad*2+contentWidth+skip.length*16+(skip.length ? 14 : 0)
  const boxes = new Map<string, NodeBox>()
  const heights = layers.map(layer => Math.max(48,...layer.map(id => {
    const n=byId.get(id)!
    return 20+wrapLabel(n.label,nodeWidth-24).length*18+(n.detail?5+wrapLabel(n.detail,nodeWidth-24,12).length*15:0)
  })))
  // Every edge gets a track in each gap it enters/exits. Long edges run in
  // dedicated exterior gutters, never through intervening node rectangles.
  const gaps = layers.slice(0,-1).map((_,i) => {
    const entering = valid.filter(e => rank.get(e.from)===i || rank.get(e.to)===i+1)
    return { edges: entering, height: Math.max(42, entering.length*24+18) }
  })
  const rowY:number[]=[];let y=pad
  layers.forEach((layer,i)=>{
    rowY.push(y)
    const rowWidth=layer.length*(nodeWidth+columnGap)-columnGap
    layer.forEach((id,j)=>{
      const n=byId.get(id)!
      boxes.set(id,{...n,x:pad+(contentWidth-rowWidth)/2+j*(nodeWidth+columnGap),y,width:nodeWidth,height:heights[i],lines:wrapLabel(n.label,nodeWidth-24),details:n.detail?wrapLabel(n.detail,nodeWidth-24,12):[]})
    })
    y+=heights[i]+(gaps[i]?.height??0)
  })
  const track=(gap:number,index:number)=>rowY[gap]+heights[gap]+15+gaps[gap].edges.findIndex(e=>e.index===index)*24
  function port(box:NodeBox, e:typeof valid[number], out:boolean) {
    const related=valid.filter(k=>out?k.from===box.id:k.to===box.id)
      .sort((a,b)=>{
        const pa=boxes.get(out?a.to:a.from)!,pb=boxes.get(out?b.to:b.from)!
        return pa.x-pb.x || a.index-b.index
      })
    return box.x+box.width*(related.findIndex(k=>k.index===e.index)+1)/(related.length+1)
  }
  const routes:RoutedEdge[]=valid.map(e=>{
    const a=boxes.get(e.from)!,b=boxes.get(e.to)!,from=rank.get(e.from)!,to=rank.get(e.to)!
    const ax=port(a,e,true),bx=port(b,e,false),sy=track(from,e.index),ty=track(to-1,e.index)
    const points:Point[]=[{x:ax,y:a.y+a.height},{x:ax,y:sy}]
    let badge:Point|undefined
    if(to===from+1){
      points.push({x:bx,y:sy})
      if(e.label)badge={x:(ax+bx)/2,y:sy}
    }else{
      const gutter=pad+contentWidth+22+skipIndex.get(e.index)!*16
      points.push({x:gutter,y:sy},{x:gutter,y:ty},{x:bx,y:ty})
      if(e.label)badge={x:(ax+gutter)/2,y:sy}
    }
    points.push({x:bx,y:b.y})
    return {...e,points,badge}
  })
  return {width,height:y+pad,boxes:[...boxes.values()],routes}
}
