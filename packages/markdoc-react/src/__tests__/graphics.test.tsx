import {render,screen} from '@testing-library/react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe,expect,it} from 'vitest'
import {MarkdocView} from '../index'
import {GraphicsView} from '../graphics/GraphicsView'
import {arrowGeometry,arrowPoints,layoutGraphics,measureText,pathBounds,textLines,wrapText} from '../graphics/layout'
import {GRAPHICS_LIMITS,parseGraphicsSpec} from '../graphics/schema'

const spec=(elements:unknown[])=>({viewBox:[0,0,320,100],elements})
const parse=(elements:unknown[])=>parseGraphicsSpec('1','test graphic',JSON.stringify(spec(elements)))
const parseRaw=(source:string)=>parseGraphicsSpec('1','test graphic',source)
const ok=(elements:unknown[])=>{
 const r=parse(elements)
 if(!r.ok)throw new Error(JSON.stringify(r.issues))
 return r.spec
}

describe('graphics schema',()=>{
 it('accepts forward ID references within one scene',()=>{
  expect(parse([
   {type:'arrow',from:'b',to:'a'},
   {type:'rect',id:'a',width:20,height:10},
   {type:'rect',id:'b',x:60,width:20,height:10},
  ]).ok).toBe(true)
 })
 it('rejects unknown fields, duplicate IDs, arrow targets and unknown primitives',()=>{
  const bad=[
   [{type:'rect',width:1,height:1,href:'https://example.com'}],
   [{type:'rect',width:1,height:1,onClick:'alert(1)'}],
   [{type:'rect',width:1,height:1,id:'a'},{type:'rect',width:1,height:1,id:'a'}],
   [{type:'arrow',from:'a',to:'b'}],
   [{type:'arrow',id:'a',from:'b',to:'b'},{type:'rect',id:'b',width:1,height:1},{type:'arrow',from:'a',to:'b'}],
   [{type:'image',href:'x'}],
   [{type:'text',x:0,y:0,text:'ok',maxWidth:999999}],
   [{type:'axis',x:0,y:0,length:100,orientation:'horizontal',domain:[1,0]}],
   [{type:'grid',columns:1.5,children:[{type:'rect',width:1,height:1}]}],
   [{type:'row',columns:2,children:[{type:'rect',width:1,height:1}]}],
   [{type:'group',gap:8,children:[{type:'rect',width:1,height:1}]}],
   [{type:'group',align:'center',children:[{type:'rect',width:1,height:1}]}],
   [{type:'stack',gap:8,children:[{type:'rect',width:1,height:1}]}],
  ]
  for(const elements of bad)expect(parse(elements).ok).toBe(false)
 })
 it('enforces node, depth, path, text and source budgets',()=>{
  const many=Array.from({length:GRAPHICS_LIMITS.nodes+1},()=>({type:'rect',width:1,height:1}))
  expect(parse(many).ok).toBe(false)
  let deep:Record<string,unknown>={type:'rect',width:1,height:1}
  for(let i=0;i<GRAPHICS_LIMITS.depth+1;i++)deep={type:'group',children:[deep]}
  expect(parse([deep]).ok).toBe(false)
  const commands=Array.from({length:GRAPHICS_LIMITS.pathCommands+1},(_,i)=>i?['L',i,0]:['M',0,0])
  expect(parse([{type:'path',commands}]).ok).toBe(false)
  expect(parse([{type:'path',commands:[['L',0,0]]}]).ok).toBe(false)
  expect(parse([{type:'path',commands:Array.from({length:GRAPHICS_LIMITS.pathCommands+2},()=>['M',0,0])}]).ok).toBe(false)
  expect(parse([{type:'text',x:0,y:0,text:'あ'.repeat(GRAPHICS_LIMITS.text+1)}]).ok).toBe(false)
  expect(parse([{type:'rect',x:GRAPHICS_LIMITS.coordinates+1,width:1,height:1}]).ok).toBe(false)
  expect(parseRaw(' '.repeat(GRAPHICS_LIMITS.bytes+1)).ok).toBe(false)
 })
 it('rejects malformed JSON, non-finite numbers and prototype keys',()=>{
  expect(parseRaw('{').ok).toBe(false)
  expect(parseRaw('{"viewBox":[0,0,10,10],"elements":[{"type":"rect","width":1e999,"height":1}]}').ok).toBe(false)
  expect(parseRaw('{"viewBox":[0,0,10,10],"elements":[],"__proto__":{"polluted":true}}').ok).toBe(false)
  expect(({} as Record<string,unknown>).polluted).toBeUndefined()
  expect(parseGraphicsSpec('2','alt',JSON.stringify(spec([{type:'rect',width:1,height:1}]))).ok).toBe(false)
  expect(parseGraphicsSpec('1','',JSON.stringify(spec([{type:'rect',width:1,height:1}]))).ok).toBe(false)
 })
})

describe('graphics layout',()=>{
 it('lays out nested rows and resolves edges',()=>{
  const l=layoutGraphics(ok([{type:'row',x:10,y:20,gap:20,children:[
   {type:'rect',id:'a',width:50,height:20},{type:'rect',id:'b',width:40,height:20},{type:'arrow',from:'a',to:'b'},
  ]}]))
  expect(l.anchors.get('a')?.x).toBe(10)
  expect(l.anchors.get('b')?.x).toBe(80)
  const a=l.items.find(x=>x.node.type==='arrow')!
  if(a.node.type==='arrow')expect(arrowPoints(a.node,a.dx,a.dy,l.anchors,l.shapes)).toEqual([[60,30],[80,30]])
 })
 it('anchors arrows on the circle circumference',()=>{
  const l=layoutGraphics(ok([
   {type:'circle',id:'c',cx:50,cy:50,r:20},
   {type:'rect',id:'r',x:100,y:40,width:40,height:20},
   {type:'arrow',from:'c',to:'r'},
  ]))
  const a=l.items.find(x=>x.node.type==='arrow')!
  if(a.node.type==='arrow')expect(arrowPoints(a.node,a.dx,a.dy,l.anchors,l.shapes)).toEqual([[70,50],[100,50]])
 })
 it('draws self connections as a loop instead of a zero-length arrow',()=>{
  const l=layoutGraphics(ok([{type:'rect',id:'a',x:10,y:20,width:50,height:20},{type:'arrow',from:'a',to:'a'}]))
  const a=l.items.find(x=>x.node.type==='arrow')!
  if(a.node.type!=='arrow')throw new Error('expected arrow')
  const g=arrowGeometry(a.node,a.dx,a.dy,l.anchors,l.shapes)
  expect(g.selfLoop).toBe(true)
  expect(g.d).toContain('C')
  expect(g.d).not.toContain('NaN')
  expect(g.start).not.toEqual(g.end)
 })
 it('keeps a circle self-loop on the circumference',()=>{
  const l=layoutGraphics(ok([{type:'circle',id:'a',cx:50,cy:50,r:20},{type:'arrow',from:'a',to:'a'}]))
  const a=l.items.find(x=>x.node.type==='arrow')!
  if(a.node.type!=='arrow')throw new Error('expected arrow')
  const g=arrowGeometry(a.node,a.dx,a.dy,l.anchors,l.shapes)
  for(const p of [g.start,g.end])expect(Math.hypot(p[0]-50,p[1]-50)).toBeCloseTo(20,5)
  expect(g.d).not.toContain('NaN')
 })
 it('connects distinct overlapping shapes without a false self-loop',()=>{
  const l=layoutGraphics(ok([
   {type:'rect',id:'a',x:0,y:0,width:40,height:40},
   {type:'rect',id:'b',x:10,y:10,width:20,height:20},
   {type:'arrow',from:'a',to:'b'},
  ]))
  const a=l.items.find(x=>x.node.type==='arrow')!
  if(a.node.type!=='arrow')throw new Error('expected arrow')
  const g=arrowGeometry(a.node,a.dx,a.dy,l.anchors,l.shapes)
  expect(g.selfLoop).toBe(false)
  expect(g.d).not.toContain('NaN')
 })
 it('centers children inside explicit cross sizes with padding',()=>{
  const l=layoutGraphics(ok([
   {type:'stack',x:0,y:0,width:100,height:40,padding:10,align:'center',children:[{type:'rect',id:'s',width:20,height:10}]},
   {type:'row',x:0,y:60,width:100,height:40,padding:10,align:'center',children:[{type:'rect',id:'r',width:20,height:10}]},
  ]))
  expect(l.anchors.get('s')).toMatchObject({x:40,y:15})
  expect(l.anchors.get('r')).toMatchObject({x:10,y:75})
 })
 it('places row, column, grid and stack children with padding and alignment',()=>{
  const l=layoutGraphics(ok([
   {type:'grid',x:0,y:0,columns:2,gap:10,children:[
    {type:'rect',id:'g1',width:50,height:20},{type:'rect',id:'g2',width:50,height:20},{type:'rect',id:'g3',width:50,height:20},
   ]},
   {type:'column',x:0,y:70,gap:5,children:[{type:'rect',id:'c1',width:40,height:20},{type:'rect',id:'c2',width:20,height:30}]},
   {type:'stack',x:100,y:0,width:60,height:40,align:'center',children:[{type:'rect',id:'s1',width:20,height:10},{type:'rect',id:'s2',width:10,height:10}]},
   {type:'group',x:200,y:0,padding:5,children:[{type:'rect',id:'p',width:20,height:10}]},
  ]))
  expect(l.anchors.get('g1')).toMatchObject({x:0,y:0})
  expect(l.anchors.get('g2')).toMatchObject({x:60,y:0})
  expect(l.anchors.get('g3')).toMatchObject({x:0,y:30})
  expect(l.anchors.get('c1')).toMatchObject({x:0,y:70})
  expect(l.anchors.get('c2')).toMatchObject({x:0,y:95})
  expect(l.anchors.get('s1')).toMatchObject({x:120,y:15})
  expect(l.anchors.get('s2')).toMatchObject({x:125,y:15})
  expect(l.anchors.get('p')).toMatchObject({x:205,y:5})
 })
 it('computes tight bounds for quadratic and cubic paths',()=>{
  expect(pathBounds({type:'path',commands:[['M',0,0],['C',0,100,100,100,100,0]]} as never)).toMatchObject({x:0,y:0,width:100,height:75})
  expect(pathBounds({type:'path',commands:[['M',0,0],['Q',50,100,100,0]]} as never)).toMatchObject({width:100,height:50})
 })
 it('wraps long Japanese labels by measured width',()=>{
  const n={type:'text',x:0,y:0,text:'日本語の長いラベルです',align:'left',size:'md',weight:'normal',maxWidth:50} as const
  const lines=textLines(n)
  expect(lines.length).toBeGreaterThan(2)
  expect(lines.every(line=>measureText(line,14)<=50)).toBe(true)
  expect(lines.join('')).toBe(n.text)
  expect(wrapText('abc\ndef',12)).toEqual(['abc','def'])
 })
})

describe('graphics renderer',()=>{
 it('renders an accessible SVG with resolved arrows and wrapped labels',()=>{
  const r=ok([
   {type:'rect',id:'a',x:10,y:20,width:80,height:40,tone:'primary'},
   {type:'text',x:50,y:45,text:'日本語の入力ラベル',align:'center',maxWidth:70},
   {type:'rect',id:'b',x:190,y:20,width:80,height:40,tone:'neutral'},
   {type:'arrow',from:'a',to:'b',label:'長い日本語の矢印ラベルです'},
  ])
  const {container}=render(<GraphicsView spec={r} alt="二つの箱"/>) 
  expect(screen.getByRole('img',{name:'二つの箱'})).toBeInTheDocument()
  expect(container.querySelectorAll('marker')).toHaveLength(7)
  expect(container.querySelector('path[marker-end]')).toBeInTheDocument()
  expect(container.textContent).toContain('日本語の入力ラベル'.slice(0,3))
  expect(container.textContent).toContain('矢印ラベル')
 })
 it('produces stable, URL-safe marker ids during SSR and hydration',()=>{
  const r=ok([{type:'rect',id:'a',width:20,height:10},{type:'rect',id:'b',x:40,width:20,height:10},{type:'arrow',from:'a',to:'b',tone:'danger'}])
  const first=renderToStaticMarkup(<GraphicsView spec={r} alt="ssr"/>)
  const second=renderToStaticMarkup(<GraphicsView spec={r} alt="ssr"/>)
  expect(first).toBe(second)
  expect(first).not.toMatch(/id="[^"]*:[^"]*"/)
  expect(first).not.toContain('url(#:')
  expect(first).toMatch(/marker-end="url\(#[A-Za-z0-9_-]+-danger\)"/)
 })
 it('exposes a horizontal-scroll surface and readable minimum width',()=>{
  const wide=ok([{type:'rect',width:1,height:1}])
  wide.viewBox=[0,0,800,100]
  const {container,unmount}=render(<GraphicsView spec={wide} alt="wide"/>)
  expect(container.querySelector('.md-graphics__scroll')).toBeInTheDocument()
  expect(container.querySelector('svg')?.getAttribute('style')).toContain('min-width: 720px')
  unmount()
 })
 it('integrates with the Markdoc graphics tag and falls back on invalid input',()=>{
  const payload=JSON.stringify(spec([{type:'rect',id:'a',width:40,height:20},{type:'text',x:20,y:35,text:'入力',align:'center'},{type:'rect',id:'b',x:80,width:40,height:20},{type:'arrow',from:'a',to:'b'}]))
  const doc=(version:string,json:string)=>['Before','','{% graphics version="'+version+'" alt="箱の図" %}','','```json',json,'```','','{% /graphics %}','','After'].join('\n')
  render(<MarkdocView source={doc('1',payload)}/>)
  expect(screen.getByRole('img',{name:'箱の図'})).toBeInTheDocument()
  expect(screen.getByText('入力')).toBeInTheDocument()
  expect(screen.getByText('After')).toBeInTheDocument()
 })
 it('keeps surrounding text when the graphics payload is invalid',()=>{
  const doc=['Before','','{% graphics version="1" alt="箱の図" %}','','```json','{"viewBox":[0,0,10,10],"elements":[{"type":"rect","width":1,"height":1,"href":"https://x"}]}','```','','{% /graphics %}','','After'].join('\n')
  render(<MarkdocView source={doc}/>)
  expect(screen.getByText('箱の図')).toBeInTheDocument()
  expect(screen.getByText('After')).toBeInTheDocument()
 })
})
