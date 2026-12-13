import {describe,it,expect} from 'vitest'
import {render,screen} from '@testing-library/react'
import {parseGraphicsSpec} from '../graphics/schema'
import {layoutGraphics,arrowPoints} from '../graphics/layout'
import {GraphicsView} from '../graphics/GraphicsView'
const parse=(elements:unknown[])=>parseGraphicsSpec('1','test graphic',JSON.stringify({viewBox:[0,0,320,100],elements}))
describe('graphics',()=>{
 it('lays out nested groups and resolves edges',()=>{const r=parse([{type:'row',x:10,y:20,gap:20,children:[{type:'rect',id:'a',width:50,height:20},{type:'rect',id:'b',width:40,height:20},{type:'arrow',from:'a',to:'b'}]}]);expect(r.ok).toBe(true);if(!r.ok)return;const l=layoutGraphics(r.spec);expect(l.anchors.get('a')?.x).toBe(10);expect(l.anchors.get('b')?.x).toBe(80);const a=l.items.find(x=>x.node.type==='arrow')!;if(a.node.type==='arrow')expect(arrowPoints(a.node,a.dx,a.dy,l.anchors)).toEqual([[60,30],[80,30]]);render(<GraphicsView spec={r.spec} alt="test graphic"/>);expect(screen.getByRole('img',{name:'test graphic'})).toBeInTheDocument()})
 it('rejects unknown fields, duplicate IDs and broken references',()=>{for(const elements of [[{type:'rect',width:1,height:1,href:'https://example.com'}],[{type:'rect',width:1,height:1,id:'a'},{type:'rect',width:1,height:1,id:'a'}],[{type:'arrow',from:'a',to:'b'}]])expect(parse(elements).ok).toBe(false)})
})
