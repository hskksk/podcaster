import { array,check,json,num,object,oneOf,optionalText,text,unique,validated,type Result } from '../visualization/validation'
export const TONES=['neutral','primary','accent','success','warning','danger','muted'] as const
export type Tone=typeof TONES[number]
export type Point=[number,number]
type Common={id?:string;tone?:Tone;opacity?:number}
type Command=['M'|'L',number,number]|['Q',number,number,number,number]|['C',number,number,number,number,number,number]|['Z']
type Group=Common & {type:'group'|'row'|'column'|'grid'|'stack';x:number;y:number;width?:number;height?:number;gap:number;padding:number;align:'start'|'center'|'end';columns:number;children:Node[]}
export type Leaf=Common & (
 | {type:'rect';x:number;y:number;width:number;height:number;radius:number}
 | {type:'circle';cx:number;cy:number;r:number}
 | {type:'line';x1:number;y1:number;x2:number;y2:number;strokeWidth:number;dash?:number[]}
 | {type:'arrow';from:string|Point;to:string|Point;label?:string;route:'straight'|'orthogonal'|'curve'}
 | {type:'path';commands:Command[]}
 | {type:'text';x:number;y:number;text:string;align:'left'|'center'|'right';size:'xs'|'sm'|'md'|'lg';weight:'normal'|'bold';maxWidth?:number}
 | {type:'axis';x:number;y:number;length:number;orientation:'horizontal'|'vertical';domain:Point;ticks:number[];unit?:string}
)
export type Node=Group|Leaf
export type GraphicsSpec={title?:string;caption?:string;viewBox:[number,number,number,number];elements:Node[]}
export const GRAPHICS_LIMITS={nodes:200,depth:8,pathCommands:500,text:240,id:64,coordinates:100000,bytes:65536} as const
const coordinate=(v:unknown,p:string)=>num(v,p,-GRAPHICS_LIMITS.coordinates,GRAPHICS_LIMITS.coordinates)
const size=(v:unknown,p:string)=>num(v,p,0,GRAPHICS_LIMITS.coordinates)
const optionalSize=(v:unknown,p:string)=>v===undefined?undefined:size(v,p)
const point=(v:unknown,p:string):Point=>{const a=array(v,p,2,2);return [coordinate(a[0],p+'.0'),coordinate(a[1],p+'.1')]}
export const isGroup=(n:Node):n is Group=>'children'in n
export function parseGraphicsSpec(version:unknown,alt:unknown,source:unknown):Result<GraphicsSpec>{
 return validated(()=>{
  check(version==='1','version','Unsupported graphics version');text(alt,'alt',GRAPHICS_LIMITS.text)
  const raw=object(json(source),['title','caption','viewBox','elements'],'spec')
  const v=array(raw.viewBox,'viewBox',4,4)
  const viewBox:[number,number,number,number]=[coordinate(v[0],'viewBox.0'),coordinate(v[1],'viewBox.1'),num(v[2],'viewBox.2',1,GRAPHICS_LIMITS.coordinates),num(v[3],'viewBox.3',1,GRAPHICS_LIMITS.coordinates)]
  let count=0,commands=0;const ids:string[]=[],arrows:{from:string|Point;to:string|Point}[]=[],nonTargets=new Set<string>()
  function parse(v:unknown,p:string,depth:number):Node{
   check(++count<=GRAPHICS_LIMITS.nodes,p,'Node limit exceeded');check(depth<=GRAPHICS_LIMITS.depth,p,'Depth limit exceeded')
   check(v!==null&&typeof v==='object'&&!Array.isArray(v),p,'Expected node')
   const type=(v as Record<string,unknown>).type
   const keys=['type','id','tone','opacity']
   const common=(o:Record<string,unknown>):Common=>{const id=optionalText(o.id,p+'.id',GRAPHICS_LIMITS.id);if(id)ids.push(id);return {id,tone:o.tone===undefined?undefined:oneOf(o.tone,TONES,p+'.tone'),opacity:o.opacity===undefined?undefined:num(o.opacity,p+'.opacity',0,1)}}
   const o=(extra:string[])=>object(v,[...keys,...extra],p)
   const xy=(r:Record<string,unknown>)=>({x:coordinate(r.x??0,p+'.x'),y:coordinate(r.y??0,p+'.y')})
   switch(type){
    case 'rect':{const r=o(['x','y','width','height','radius']);const width=size(r.width,p+'.width'),height=size(r.height,p+'.height');return{...common(r),type,...xy(r),width,height,radius:num(r.radius??0,p+'.radius',0,Math.min(width,height)/2)}}
    case 'circle':{const r=o(['cx','cy','r']);return{...common(r),type,cx:coordinate(r.cx,p+'.cx'),cy:coordinate(r.cy,p+'.cy'),r:size(r.r,p+'.r')}}
    case 'line':{const r=o(['x1','y1','x2','y2','strokeWidth','dash']);return{...common(r),type,x1:coordinate(r.x1,p+'.x1'),y1:coordinate(r.y1,p+'.y1'),x2:coordinate(r.x2,p+'.x2'),y2:coordinate(r.y2,p+'.y2'),strokeWidth:num(r.strokeWidth??1.5,p+'.strokeWidth',.1,30),dash:r.dash===undefined?undefined:array(r.dash,p+'.dash',1,10).map((x,i)=>num(x,p+'.dash.'+i,.1,100))}}
    case 'arrow':{const r=o(['from','to','label','route']);const c=common(r);if(c.id)nonTargets.add(c.id);const endpoint=(v:unknown,k:string)=>typeof v==='string'?text(v,p+'.'+k,GRAPHICS_LIMITS.id):point(v,p+'.'+k);const from=endpoint(r.from,'from'),to=endpoint(r.to,'to');arrows.push({from,to});return{...c,type,from,to,label:optionalText(r.label,p+'.label'),route:oneOf(r.route??'straight',['straight','orthogonal','curve'] as const,p+'.route')}}
    case 'path':{const r=o(['commands']);const c=array(r.commands,p+'.commands',1,GRAPHICS_LIMITS.pathCommands).map((x,i)=>{const q=p+'.commands.'+i,a=array(x,q,1,7);const k=oneOf(a[0],['M','L','Q','C','Z'] as const,q);const arity={M:3,L:3,Q:5,C:7,Z:1}[k];check(a.length===arity,q,'Invalid path arity');return[k,...a.slice(1).map((n,j)=>coordinate(n,q+'.'+j))] as Command});check(c[0][0]==='M',p,'Path must start with M');commands+=c.length;check(commands<=GRAPHICS_LIMITS.pathCommands,p,'Scene path budget exceeded');return{...common(r),type,commands:c}}
    case 'text':{const r=o(['x','y','text','align','size','weight','maxWidth']);return{...common(r),type,...xy(r),text:text(r.text,p+'.text'),align:oneOf(r.align??'left',['left','center','right'] as const,p+'.align'),size:oneOf(r.size??'md',['xs','sm','md','lg'] as const,p+'.size'),weight:oneOf(r.weight??'normal',['normal','bold'] as const,p+'.weight'),maxWidth:r.maxWidth===undefined?undefined:num(r.maxWidth,p+'.maxWidth',10,GRAPHICS_LIMITS.coordinates)}}
    case 'axis':{const r=o(['x','y','length','orientation','domain','ticks','unit']);const domain=point(r.domain,p+'.domain');check(domain[1]>domain[0],p+'.domain','Domain must increase');const ticks=r.ticks===undefined?Array.from({length:5},(_,i)=>domain[0]+(domain[1]-domain[0])*i/4):array(r.ticks,p+'.ticks',1,20).map((x,i)=>num(x,p+'.ticks.'+i,...domain));check(ticks.every((x,i)=>i===0||x>ticks[i-1]),p+'.ticks','Ticks must increase');return{...common(r),type,...xy(r),length:num(r.length,p+'.length',1,100000),orientation:oneOf(r.orientation,['horizontal','vertical'] as const,p+'.orientation'),domain,ticks,unit:optionalText(r.unit,p+'.unit',40)}}
    case 'group':case 'row':case 'column':case 'grid':case 'stack':{const extras=type==='group'?['x','y','width','height','padding','children']:type==='stack'?['x','y','width','height','padding','align','children']:type==='grid'?['x','y','width','height','gap','padding','align','columns','children']:['x','y','width','height','gap','padding','align','children'];const r=o(extras);const columns=num(r.columns??1,p+'.columns',1,20);check(Number.isInteger(columns),p+'.columns','Expected integer');check(type==='grid'||r.columns===undefined,p+'.columns','columns only for grid');return{...common(r),type,...xy(r),width:optionalSize(r.width,p+'.width'),height:optionalSize(r.height,p+'.height'),gap:size(r.gap??8,p+'.gap'),padding:size(r.padding??0,p+'.padding'),align:oneOf(r.align??'start',['start','center','end'] as const,p+'.align'),columns,children:array(r.children,p+'.children',1,GRAPHICS_LIMITS.nodes).map((x,i)=>parse(x,p+'.children.'+i,depth+1))}}
    default:check(false,p+'.type','Unknown graphics primitive')
   }
  }
  const elements=array(raw.elements,'elements',1,GRAPHICS_LIMITS.nodes).map((x,i)=>parse(x,'elements.'+i,1))
  unique(ids,'elements');const set=new Set(ids)
  for(const a of arrows)for(const e of [a.from,a.to])if(typeof e==='string')check(set.has(e)&&!nonTargets.has(e),'arrow','Unknown or invalid endpoint')
  return{viewBox,elements,title:optionalText(raw.title,'title'),caption:optionalText(raw.caption,'caption')}
 })
}
