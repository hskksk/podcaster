import { bounds as box, extent, intersectShapeRay, type Bounds } from '../visualization/geometry/coordinates'
import { isGroup, type GraphicsSpec, type Leaf, type Node, type Point } from './schema'
export type { Bounds }
export type Placed={node:Leaf;dx:number;dy:number;bounds:Bounds;opacity:number}
type Layout={items:Placed[];bounds:Bounds;anchors:Map<string,Bounds>;shapes:Map<string,Node>}
export type ArrowGeometry={start:Point;end:Point;label:Point;selfLoop:boolean;d:string}
export const textSize={xs:10,sm:12,md:14,lg:18} as const
const LINE_HEIGHT=1.25
const WIDE=/[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]|[\uD800-\uDBFF][\uDC00-\uDFFF]/
const center=(b:Bounds):Point=>[b.x+b.width/2,b.y+b.height/2]
function hasShape(l:Layout){return l.items.some(i=>i.node.type!=='arrow')}

/** Approximate glyph advance. Wide scripts (CJK, Hangul, emoji) are ~1em. */
function charWidth(ch:string,size:number){return WIDE.test(ch)?size:size*.55}
export function measureText(value:string,size:number){let width=0;for(const ch of Array.from(value))width+=charWidth(ch,size);return width}
export function wrapText(value:string,size:number,maxWidth?:number):string[]{
 const limit=maxWidth&&maxWidth>0?maxWidth:Infinity,out:string[]=[]
 for(const raw of value.split('\n')){
  if(!raw){out.push('');continue}
  let line='',width=0
  for(const ch of Array.from(raw)){
   const next=charWidth(ch,size)
   if(line&&width+next>limit){out.push(line);line=ch;width=next}
   else{line+=ch;width+=next}
  }
  out.push(line)
 }
 return out.length?out:['']
}
export function textLines(n:Extract<Leaf,{type:'text'}>):string[]{return wrapText(n.text,textSize[n.size],n.maxWidth)}

function quadraticExtrema(p0:number,p1:number,p2:number):number[]{
 const denom=p0-2*p1+p2
 if(!denom)return[]
 const t=(p0-p1)/denom
 return t>0&&t<1?[t]:[]
}
function cubicExtrema(p0:number,p1:number,p2:number,p3:number):number[]{
 const a=-p0+3*p1-3*p2+p3,b=2*(p0-2*p1+p2),c=p1-p0,out:number[]=[]
 if(Math.abs(a)<1e-9){if(Math.abs(b)>1e-9){const t=-c/b;if(t>0&&t<1)out.push(t)}return out}
 const disc=b*b-4*a*c
 if(disc<0)return out
 const root=Math.sqrt(disc)
 for(const t of [(-b+root)/(2*a),(-b-root)/(2*a)])if(t>0&&t<1)out.push(t)
 return out
}
const quad=(p0:number,p1:number,p2:number,t:number)=>(1-t)*(1-t)*p0+2*(1-t)*t*p1+t*t*p2
const cubic=(p0:number,p1:number,p2:number,p3:number,t:number)=>Math.pow(1-t,3)*p0+3*Math.pow(1-t,2)*t*p1+3*(1-t)*t*t*p2+t*t*t*p3

/** Tight bounds for the absolute M/L/Q/C/Z commands allowed by the schema. */
export function pathBounds(n:Extract<Leaf,{type:'path'}>):Bounds{
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
 const add=(x:number,y:number)=>{if(x<minX)minX=x;if(y<minY)minY=y;if(x>maxX)maxX=x;if(y>maxY)maxY=y}
 let cx=0,cy=0,startX=0,startY=0
 for(const cmd of n.commands){
  switch(cmd[0]){
   case 'M':cx=cmd[1];cy=cmd[2];startX=cx;startY=cy;add(cx,cy);break
   case 'L':cx=cmd[1];cy=cmd[2];add(cx,cy);break
   case 'Q':{
    const x1=cmd[1],y1=cmd[2],x2=cmd[3],y2=cmd[4]
    add(x2,y2)
    for(const t of quadraticExtrema(cx,x1,x2))add(quad(cx,x1,x2,t),quad(cy,y1,y2,t))
    for(const t of quadraticExtrema(cy,y1,y2))add(quad(cx,x1,x2,t),quad(cy,y1,y2,t))
    cx=x2;cy=y2;break
   }
   case 'C':{
    const x1=cmd[1],y1=cmd[2],x2=cmd[3],y2=cmd[4],x3=cmd[5],y3=cmd[6]
    add(x3,y3)
    for(const t of cubicExtrema(cx,x1,x2,x3))add(cubic(cx,x1,x2,x3,t),cubic(cy,y1,y2,y3,t))
    for(const t of cubicExtrema(cy,y1,y2,y3))add(cubic(cx,x1,x2,x3,t),cubic(cy,y1,y2,y3,t))
    cx=x3;cy=y3;break
   }
   case 'Z':cx=startX;cy=startY;add(startX,startY);break
  }
 }
 if(!Number.isFinite(minX))return box(0,0,0,0)
 return box(minX,minY,maxX-minX,maxY-minY)
}

function leafBounds(n:Leaf):Bounds{
 switch(n.type){
 case 'rect':return box(n.x,n.y,n.width,n.height)
 case 'circle':return box(n.cx-n.r,n.cy-n.r,2*n.r,2*n.r)
 case 'line':return extent([box(n.x1,n.y1,0,0),box(n.x2,n.y2,0,0)])
 case 'path':return pathBounds(n)
 case 'text':{const lines=textLines(n),s=textSize[n.size],w=Math.max(0,...lines.map(l=>measureText(l,s)));return box(n.x-(n.align==='center'?w/2:n.align==='right'?w:0),n.y-s,w,lines.length*s*LINE_HEIGHT)}
 case 'axis':return n.orientation==='horizontal'?box(n.x,n.y,n.length,32):box(n.x-32,n.y-n.length,32,n.length+18)
 case 'arrow':return box(0,0,0,0)
 }
}

function shift(l:Layout,x:number,y:number):Layout{
 const b=(v:Bounds)=>({...v,x:v.x+x,y:v.y+y})
 return {
  bounds:b(l.bounds),
  anchors:new Map([...l.anchors].map(([k,v])=>[k,b(v)])),
  shapes:l.shapes,
  items:l.items.map(i=>({...i,dx:i.dx+x,dy:i.dy+y,bounds:b(i.bounds)})),
 }
}
function merge(ls:Layout[]):Layout{
 return {
  items:ls.flatMap(l=>l.items),
  anchors:new Map(ls.flatMap(l=>[...l.anchors])),
  shapes:new Map(ls.flatMap(l=>[...l.shapes])),
  bounds:extent(ls.filter(hasShape).map(l=>l.bounds)),
 }
}

function layout(n:Node,parentOpacity=1):Layout{
 const opacity=parentOpacity*(n.opacity??1)
 if(!isGroup(n)){
  const bounds=leafBounds(n)
  return {
   bounds,
   items:[{node:n,dx:0,dy:0,bounds,opacity}],
   anchors:new Map(n.id&&n.type!=='arrow'?[[n.id,bounds]]:[]),
   shapes:new Map(n.id&&n.type!=='arrow'?[[n.id,n]]:[]),
  }
 }
 const children=n.children.map(c=>layout(c,opacity))
 const shaped=children.filter(hasShape)
 const maxW=Math.max(0,...shaped.map(c=>c.bounds.width)),maxH=Math.max(0,...shaped.map(c=>c.bounds.height))
 const pad=n.padding
 const offset=(space:number,size:number)=>n.align==='center'?(space-size)/2:n.align==='end'?space-size:0
 let placed:Layout[]
 if(n.type==='group'){
  placed=pad?children.map(c=>shift(c,pad,pad)):children
 }else if(n.type==='row'||n.type==='column'){
  const row=n.type==='row'
  const explicit=row?n.height:n.width
  const cross=explicit===undefined?(row?maxH:maxW):Math.max(row?maxH:maxW,explicit-2*pad)
  let cursor=pad
  placed=children.map(c=>{
   if(!hasShape(c))return c
   const tx=row?cursor:pad+offset(cross,c.bounds.width)
   const ty=row?pad+offset(cross,c.bounds.height):cursor
   const moved=shift(c,tx-c.bounds.x,ty-c.bounds.y)
   cursor+=(row?c.bounds.width:c.bounds.height)+n.gap
   return moved
  })
 }else if(n.type==='grid'){
  const rows=Math.max(1,Math.ceil(shaped.length/n.columns))
  const cellW=n.width===undefined?maxW:Math.max(maxW,(n.width-2*pad-Math.max(0,n.columns-1)*n.gap)/n.columns)
  const cellH=n.height===undefined?maxH:Math.max(maxH,(n.height-2*pad-Math.max(0,rows-1)*n.gap)/rows)
  let index=0
  placed=children.map(c=>{
   if(!hasShape(c))return c
   const col=index%n.columns,row=Math.floor(index/n.columns)
   index+=1
   return shift(c,pad+col*(cellW+n.gap)+offset(cellW,c.bounds.width)-c.bounds.x,pad+row*(cellH+n.gap)+offset(cellH,c.bounds.height)-c.bounds.y)
  })
 }else{
  const crossW=n.width===undefined?maxW:Math.max(maxW,n.width-2*pad),crossH=n.height===undefined?maxH:Math.max(maxH,n.height-2*pad)
  placed=children.map(c=>hasShape(c)?shift(c,pad+offset(crossW,c.bounds.width)-c.bounds.x,pad+offset(crossH,c.bounds.height)-c.bounds.y):c)
 }
 const arranged=merge(placed)
 const content=shaped.length?extent(placed.filter(hasShape).map(c=>c.bounds)):box(pad,pad,0,0)
 const left=Math.min(0,content.x-pad),top=Math.min(0,content.y-pad)
 const right=Math.max(n.width??0,content.x+content.width+pad),bottom=Math.max(n.height??0,content.y+content.height+pad)
 const bounds=box(left,top,Math.max(0,right-left),Math.max(0,bottom-top))
 arranged.bounds=bounds
 if(n.id){arranged.anchors.set(n.id,bounds);arranged.shapes.set(n.id,n)}
 return shift(arranged,n.x,n.y)
}

export function layoutGraphics(spec:GraphicsSpec){return merge(spec.elements.map(n=>layout(n)))}

function edge(bounds:Bounds,shape:Node|undefined,target:Point):Point{
 const point=intersectShapeRay(bounds,shape?.type==='circle'?'circle':'rectangle',{x:target[0],y:target[1]})
 return[point.x,point.y]
}

type Resolved={point:Point;bounds?:Bounds;shape?:Node}
function resolve(endpoint:string|Point,dx:number,dy:number,anchors:Map<string,Bounds>,shapes:Map<string,Node>):Resolved{
 if(typeof endpoint==='string'){
  const bounds=anchors.get(endpoint)
  return bounds?{point:center(bounds),bounds,shape:shapes.get(endpoint)}:{point:[dx,dy]}
 }
 return{point:[endpoint[0]+dx,endpoint[1]+dy]}
}

function loop(bounds:Bounds|undefined,point:Point,shape?:Node):ArrowGeometry{
 const b=bounds??box(point[0],point[1],0,0)
 const c=center(b)
 const half=Math.max(6,Math.min(16,(b.height||16)*.25))
 const k=Math.max(24,Math.min(72,b.width*.45+18))
 let start:Point,end:Point,label:Point
 if(shape?.type==='circle'){
  const r=Math.min(b.width,b.height)/2,angle=Math.asin(Math.min(.9,half/Math.max(r,1)))
  start=[c[0]+r*Math.cos(-angle),c[1]+r*Math.sin(-angle)]
  end=[c[0]+r*Math.cos(angle),c[1]+r*Math.sin(angle)]
  label=[c[0]+r+k*.55,c[1]]
 }else{
  start=[b.x+b.width,c[1]-half]
  end=[b.x+b.width,c[1]+half]
  label=[b.x+b.width+k*.55,c[1]]
 }
 const d=`M ${start[0]} ${start[1]} C ${start[0]+k} ${c[1]-k} ${end[0]+k} ${c[1]+k} ${end[0]} ${end[1]}`
 return{start,end,label,selfLoop:true,d}
}

export function arrowGeometry(n:Extract<Leaf,{type:'arrow'}>,dx:number,dy:number,anchors:Map<string,Bounds>,shapes:Map<string,Node>=new Map()):ArrowGeometry{
 const a=resolve(n.from,dx,dy,anchors,shapes),b=resolve(n.to,dx,dy,anchors,shapes)
 const sameRef=typeof n.from==='string'&&n.from===n.to
 const samePoint=Math.abs(a.point[0]-b.point[0])<.01&&Math.abs(a.point[1]-b.point[1])<.01
 if(sameRef)return loop(a.bounds??b.bounds,a.point,a.shape)
 if(samePoint&&(!a.bounds||!b.bounds))return loop(a.bounds??b.bounds,a.point,a.shape??b.shape)
 if(samePoint){
  const start:Point=[a.point[0]-6,a.point[1]],end:Point=[a.point[0]+6,a.point[1]]
  return{start,end,label:[a.point[0],a.point[1]-8],selfLoop:false,d:`M ${start[0]} ${start[1]} L ${end[0]} ${end[1]}`}
 }
 const start=a.bounds?edge(a.bounds,a.shape,b.point):a.point
 const end=b.bounds?edge(b.bounds,b.shape,a.point):b.point
 const midX=(start[0]+end[0])/2,midY=(start[1]+end[1])/2
 if(n.route==='orthogonal'){
  return{start,end,label:[midX,midY-4],selfLoop:false,d:`M ${start[0]} ${start[1]} H ${midX} V ${end[1]} H ${end[0]}`}
 }
 if(n.route==='curve'){
  const lift=Math.min(48,Math.max(12,Math.hypot(end[0]-start[0],end[1]-start[1])*.2))
  return{start,end,label:[midX,Math.min(start[1],end[1])-lift*.45],selfLoop:false,d:`M ${start[0]} ${start[1]} Q ${midX} ${Math.min(start[1],end[1])-lift} ${end[0]} ${end[1]}`}
 }
 return{start,end,label:[midX,midY-4],selfLoop:false,d:`M ${start[0]} ${start[1]} L ${end[0]} ${end[1]}`}
}

export function arrowPoints(n:Extract<Leaf,{type:'arrow'}>,dx:number,dy:number,anchors:Map<string,Bounds>,shapes?:Map<string,Node>):[Point,Point]{
 const g=arrowGeometry(n,dx,dy,anchors,shapes)
 return[g.start,g.end]
}
