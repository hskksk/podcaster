import {render,screen} from '@testing-library/react'
import {describe,it,expect} from 'vitest'
import {ArticleVisualView} from '../section-visual/ArticleVisualView'
import {layoutFlow,wrapLabel} from '../section-visual/graphLayout'

const nodes=['a','b','c','d','e','isolated'].map(id=>({id,label:id==='b'?'長い日本語ラベルの折り返しを確認するための文章':id}))
const edges=[{from:'a',to:'b',label:'Branch A'},{from:'a',to:'c'},{from:'b',to:'d'},{from:'c',to:'e'},{from:'d',to:'e'},{from:'a',to:'e',label:'Skip'}]
describe('article visual geometry',()=>{
 it('preserves exact edges, endpoints and intermediate node clearance',()=>{
  const l=layoutFlow(nodes,edges)
  expect(l.routes.map(e=>[e.from,e.to])).toEqual(edges.map(e=>[e.from,e.to]))
  expect(l.routes.some(e=>e.from==='isolated'||e.to==='isolated')).toBe(false)
  for(const e of l.routes){
   const a=l.boxes.find(b=>b.id===e.from)!,b=l.boxes.find(b=>b.id===e.to)!
   expect(e.points[0].y).toBe(a.y+a.height)
   expect(e.points.at(-1)?.y).toBe(b.y)
   for(const p of e.points){expect(p.x).toBeGreaterThanOrEqual(0);expect(p.x).toBeLessThanOrEqual(l.width);expect(p.y).toBeLessThanOrEqual(l.height)}
   for(let i=1;i<e.points.length;i++){
    const p=e.points[i-1],q=e.points[i]
    expect(p.x===q.x||p.y===q.y).toBe(true)
    for(const box of l.boxes){
     const crosses=p.x===q.x
       ? p.x>box.x&&p.x<box.x+box.width&&Math.max(p.y,q.y)>box.y&&Math.min(p.y,q.y)<box.y+box.height
       : p.y>box.y&&p.y<box.y+box.height&&Math.max(p.x,q.x)>box.x&&Math.min(p.x,q.x)<box.x+box.width
     expect(crosses).toBe(false)
    }
   }
  }
  expect(layoutFlow(nodes,edges)).toEqual(l)
 })
 it('wraps CJK text and retains all characters',()=>{const s='日本語の長いラベルを折り返して表示する';const lines=wrapLabel(s,70);expect(lines.length).toBeGreaterThan(1);expect(lines.join('')).toBe(s)})
 it('renders real edge elements and labels, not synthetic layer connectors',()=>{
  const {container}=render(<ArticleVisualView spec={{type:'flow',title:'Flow',nodes,edges}} alt="Flow example"/>)
  expect(container.querySelectorAll('[data-edge-from]')).toHaveLength(edges.length)
  expect(screen.getByText('Branch A')).toBeInTheDocument()
  expect(screen.getByText('Skip')).toBeInTheDocument()
 })
 it('shows all four levels of a hierarchy',()=>{
  render(<ArticleVisualView spec={{type:'hierarchy',title:'Hierarchy',root:{label:'Root',children:[{label:'Second',children:[{label:'Third',children:[{label:'Fourth'}]}]}]}}} alt="Hierarchy example"/>)
  expect(screen.getByText('Fourth')).toBeInTheDocument()
 })
 it('draws a genuine self-message and unique marker IDs across figures',()=>{
  const spec={type:'interaction' as const,title:'Messages',actors:[{id:'a',label:'A'},{id:'b',label:'B'}],steps:[{from:'a',to:'a',label:'Self'},{from:'a',to:'b',label:'Send'}]}
  const {container}=render(<><ArticleVisualView spec={spec} alt="One"/><ArticleVisualView spec={spec} alt="Two"/></>)
  expect(container.querySelector('[data-message-from="a"][data-message-to="a"] path')?.getAttribute('d')).toContain('v22')
  const ids=[...container.querySelectorAll('marker')].map(m=>m.id)
  expect(new Set(ids).size).toBe(2)
 })
})
