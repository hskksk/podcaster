import { isGroup,type GraphicsSpec,type Leaf,type Node,type Point } from './schema'
export type Bounds={x:number;y:number;width:number;height:number}
export type Placed={node:Leaf;dx:number;dy:number;bounds:Bounds;opacity:number}
type Layout={items:Placed[];bounds:Bounds;anchors:Map<string,Bounds>}
export const textSize={xs:10,sm:12,md:14,lg:18} as const
export function textLines(n:Extract<Leaf,{type:'text'}>):string[]{
 const cap=n.maxWidth?Math.max(1,Math.floor(n.maxWidth/textSize[n.size])):240
 return n.text.split('\n').flatMap(line=>{const chars=Array.from(line);return chars.length?Array.from({length:Math.ceil(chars.length/cap)},(_,i)=>chars.slice(i*cap,(i+1)*cap).join('')):['']})
}
const box=(x:number,y:number,width:number,height:number):Bounds=>({x,y,width,height})
function extent(b:Bounds[]):Bounds{if(!b.length)return box(0,0,0,0);const x=Math.min(...b.map(p=>p.x)),y=Math.min(...b.map(p=>p.y));return box(x,y,Math.max(...b.map(p=>p.x+p.width))-x,Math.max(...b.map(p=>p.y+p.height))-y)}
function leafBounds(n:Leaf):Bounds{
 switch(n.type){
 case 'rect':return box(n.x,n.y,n.width,n.height)
 case 'circle':return box(n.cx-n.r,n.cy-n.r,2*n.r,2*n.r)
 case 'line':return extent([box(n.x1,n.y1,0,0),box(n.x2,n.y2,0,0)])
 case 'path':return extent(n.commands.flatMap(c=>{const p=c.slice(1) as number[];return Array.from({length:p.length/2},(_,i)=>box(p[i*2],p[i*2+1],0,0))}))
 case 'text':{const lines=textLines(n),s=textSize[n.size],w=Math.max(...lines.map(l=>Array.from(l).length*s));return box(n.x-(n.align==='center'?w/2:n.align==='right'?w:0),n.y-s,w,lines.length*s*1.2)}
 case 'axis':return n.orientation==='horizontal'?box(n.x,n.y,n.length,24):box(n.x-32,n.y-n.length,32,n.length)
 case 'arrow':return box(0,0,0,0)
 }
}
function shift(l:Layout,x:number,y:number):Layout{
 const b=(v:Bounds)=>({...v,x:v.x+x,y:v.y+y})
 return {bounds:b(l.bounds),anchors:new Map([...l.anchors].map(([k,v])=>[k,b(v)])),items:l.items.map(i=>({...i,dx:i.dx+x,dy:i.dy+y,bounds:b(i.bounds)}))}
}
function merge(ls:Layout[]):Layout{return{items:ls.flatMap(l=>l.items),anchors:new Map(ls.flatMap(l=>[...l.anchors])),bounds:extent(ls.filter(l=>l.items.some(i=>i.node.type!=='arrow')).map(l=>l.bounds))}}
function layout(n:Node,parentOpacity=1):Layout{
 const opacity=parentOpacity*(n.opacity??1)
 if(!isGroup(n)){const bounds=leafBounds(n);return {bounds,items:[{node:n,dx:0,dy:0,bounds,opacity}],anchors:new Map(n.id&&n.type!=='arrow'?[[n.id,bounds]]:[])}}
 const children=n.children.map(c=>layout(c,opacity));let ls:Layout[]
 const offset=(space:number,size:number)=>n.align==='center'?(space-size)/2:n.align==='end'?space-size:0
 const normal=children.filter(c=>c.items.some(i=>i.node.type!=='arrow'))
 const maxW=Math.max(0,...normal.map(c=>c.bounds.width)),maxH=Math.max(0,...normal.map(c=>c.bounds.height))
 let cursor=n.padding
 if(n.type==='group')ls=children
 else if(n.type==='row'||n.type==='column'){
  const row=n.type==='row',cross=Math.max(row?maxH:maxW,(row?n.height:n.width)??0)
  ls=children.map(c=>{if(c.items.every(i=>i.node.type==='arrow'))return c;const result=shift(c,(row?cursor:n.padding+offset(cross,c.bounds.width))-c.bounds.x,(row?n.padding+offset(cross,c.bounds.height):cursor)-c.bounds.y);cursor+=(row?c.bounds.width:c.bounds.height)+n.gap;return result})
 }else if(n.type==='grid'){
  let i=0;ls=children.map(c=>{if(c.items.every(i=>i.node.type==='arrow'))return c;const col=i%n.columns,r=Math.floor(i++/n.columns);return shift(c,n.padding+col*(maxW+n.gap)+offset(maxW,c.bounds.width)-c.bounds.x,n.padding+r*(maxH+n.gap)+offset(maxH,c.bounds.height)-c.bounds.y)})
 }else ls=children.map(c=>c.items.every(i=>i.node.type==='arrow')?c:shift(c,n.padding+offset(maxW,c.bounds.width)-c.bounds.x,n.padding+offset(maxH,c.bounds.height)-c.bounds.y))
 const result=merge(ls);const b=result.bounds;result.bounds=extent([b,box(0,0,n.width??b.x+b.width+n.padding,n.height??b.y+b.height+n.padding)])
 if(n.id)result.anchors.set(n.id,result.bounds)
 return shift(result,n.x,n.y)
}
export function layoutGraphics(spec:GraphicsSpec){return merge(spec.elements.map(n=>layout(n)))}
const center=(b:Bounds):Point=>[b.x+b.width/2,b.y+b.height/2]
function edge(b:Bounds,target:Point):Point{const c=center(b),dx=target[0]-c[0],dy=target[1]-c[1];if(!dx&&!dy)return c;const k=Math.min(dx?b.width/2/Math.abs(dx):Infinity,dy?b.height/2/Math.abs(dy):Infinity);return[c[0]+dx*k,c[1]+dy*k]}
export function arrowPoints(n:Extract<Leaf,{type:'arrow'}>,dx:number,dy:number,anchors:Map<string,Bounds>):[Point,Point]{
 const a=typeof n.from==='string'?anchors.get(n.from):undefined,b=typeof n.to==='string'?anchors.get(n.to):undefined
 const p:Point=a?center(a):[(n.from as Point)[0]+dx,(n.from as Point)[1]+dy],q:Point=b?center(b):[(n.to as Point)[0]+dx,(n.to as Point)[1]+dy]
 return[a?edge(a,q):p,b?edge(b,p):q]
}
