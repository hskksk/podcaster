import { describe,expect,it } from 'vitest'
import { render,screen } from '@testing-library/react'
import { parseArticleVisualSpecV2 } from '../section-visual/parse-v2'
import { VisualV2View } from '../section-visual/VisualV2View'
const cases=[
 {type:'cycle',title:'Cycle',nodes:[{id:'a',label:'A'},{id:'b',label:'B'}],edges:[{from:'a',to:'b'},{from:'b',to:'a'}]},
 {type:'distribution',title:'Distribution',axisLabel:'x',basis:'illustrative',series:[{label:'A',points:[{value:0,density:0},{value:1,density:1}]}]},
 {type:'bottleneck',title:'Bottleneck',unit:'items',stages:[{id:'a',label:'A',capacity:10,required:2},{id:'b',label:'B',capacity:5,required:1}]},
 {type:'layers',title:'Layers',layers:[{label:'Top',items:[{label:'A'}]}]},
 {type:'heatmap',title:'Heatmap',rows:[{id:'r',label:'R'}],columns:[{id:'c',label:'C'}],cells:[{row:'r',column:'c',value:null}],scale:{kind:'numeric',min:0,max:1}},
 {type:'decomposition',title:'Decomposition',mode:'quantitative',total:{label:'Total',value:10},parts:[{label:'Part',value:10}]},
]
describe('semantic v2',()=>{
 for(const raw of cases)it('renders '+raw.type,()=>{const r=parseArticleVisualSpecV2(raw);expect(r.ok).toBe(true);if(r.ok){render(<VisualV2View spec={r.spec} alt="summary"/>);expect(screen.getByText(raw.title)).toBeInTheDocument()}})
 it('rejects unknown edges and unmatched sums',()=>{expect(parseArticleVisualSpecV2({...cases[0],edges:[{from:'a',to:'unknown'}]}).ok).toBe(false);expect(parseArticleVisualSpecV2({...cases[5],parts:[{label:'Part',value:3}]}).ok).toBe(false)})
 it('preserves v1',()=>expect(parseArticleVisualSpecV2({type:'cards',title:'Old',items:[{label:'a'},{label:'b'}]}).ok).toBe(true))
})
