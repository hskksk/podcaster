import {act,fireEvent,render,screen,within} from '@testing-library/react'
import {renderToString} from 'react-dom/server'
import {describe,expect,it,vi} from 'vitest'
import {MarkdocView} from '../index'
import {compileExpressions,evaluateExpression,parseExpression} from '../model/expression'
import {defaults,evaluateModel,snap} from '../model/evaluate'
import {parseModelSpec,type ModelSpec,type Parameter} from '../model/schema'
import {ModelView} from '../model/ModelView'
import {expectedDefaults,fixtureAlt,modelFixtures,type ModelFixtureName} from './fixtures/models'
const evalExpr=(s:string,budget={remaining:10000})=>evaluateExpression(parseExpression(s),new Map(),budget)
const parsed=(data:unknown,version='1',alt='alt')=>{const r=parseModelSpec(version,alt,JSON.stringify(data));if(!r.ok)throw new Error(r.issues[0].message);return r.spec}
const param=(o:Partial<Parameter>&{min:number;max:number;step:number;default:number}):Parameter=>({id:'x',label:'X',control:'slider',...o})
const base={
 title:'Model',
 parameters:[{id:'x',label:'X',default:5,min:0,max:10,step:1}],
 computed:{y:'x * 2'},
 outputs:[{type:'metric',label:'Y',value:'y'}],
}
const data={title:'Revenue model',parameters:[{id:'price',label:'Price',default:10,min:1,max:20,step:1},{id:'quantity',label:'Quantity',default:100,min:0,max:200,step:10}],computed:{revenue:'price * quantity'},outputs:[{type:'metric',label:'Revenue',value:'revenue',format:{decimals:0}}]}
describe('model expressions',()=>{
 it('evaluates precedence, associativity and unary signs',()=>{
  expect(evalExpr('2^3^2')).toEqual({ok:true,value:512})
  expect(evalExpr('-2^2')).toEqual({ok:true,value:-4})
  expect(evalExpr('2^-2')).toEqual({ok:true,value:.25})
  expect(evalExpr('2^-2^2')).toEqual({ok:true,value:.0625})
  expect(evalExpr('-2*3^2')).toEqual({ok:true,value:-18})
  expect(evalExpr('--2')).toEqual({ok:true,value:2})
  expect(evalExpr('2^+2')).toEqual({ok:true,value:4})
  expect(evalExpr('8/4/2')).toEqual({ok:true,value:1})
  expect(evalExpr('2-3-4')).toEqual({ok:true,value:-5})
  expect(evalExpr('2+3*4')).toEqual({ok:true,value:14})
 })
 it('checks function arity and accepts documented literals',()=>{
  expect(evalExpr('min(3,1,2)')).toEqual({ok:true,value:1})
  expect(evalExpr('max(1,2,3)')).toEqual({ok:true,value:3})
  expect(evalExpr('pow(2,3)')).toEqual({ok:true,value:8})
  expect(evalExpr('.5')).toEqual({ok:true,value:.5})
  expect(evalExpr('1.')).toEqual({ok:true,value:1})
  expect(evalExpr('1e3')).toEqual({ok:true,value:1000})
  expect(evalExpr('01')).toEqual({ok:true,value:1})
  expect(evalExpr('min (1,2)')).toEqual({ok:true,value:1})
  for(const expr of ['min()','sqrt()','pow(1)','pow(1,2,3)','abs(1,2)','foo(1)','min(1,)','min(1 2)'])expect(()=>parseExpression(expr)).toThrow()
 })
 it('rejects executable, dynamic, reserved and prototype expressions',()=>{
  for(const expr of [
   'constructor(1)','toString(1)','valueOf(1)','eval(1)','Function(1)','x.y','x[0]','a = 2','[1]','{a:1}','(() => 1)()','this','globalThis','new X','a ? b : c','1;','2 // comment','toString','valueOf','hasOwnProperty','__defineGetter__','constructor','__proto__','prototype','NaN','Infinity','undefined','null','true','false',
  ])expect(()=>parseExpression(expr)).toThrow()
 })
 it('enforces token, node and depth limits and rejects non-finite literals',()=>{
  expect(()=>parseExpression('1e999')).toThrow()
  expect(()=>parseExpression('')).toThrow()
  expect(()=>parseExpression('   ')).toThrow()
  expect(()=>parseExpression('1 2')).toThrow()
  expect(()=>parseExpression('1..2')).toThrow()
  expect(()=>parseExpression('2(3)')).toThrow()
  expect(()=>parseExpression('1'.repeat(513))).toThrow()
  expect(()=>parseExpression('1+'.repeat(200)+'1')).toThrow()
  expect(()=>parseExpression('('.repeat(20)+'1'+')'.repeat(20))).toThrow()
 })
 it('returns typed invalid results for division, domain and non-finite values',()=>{
  expect(evalExpr('1/0')).toEqual({ok:false,reason:'Division by zero'})
  expect(evalExpr('0/0')).toEqual({ok:false,reason:'Division by zero'})
  expect(evalExpr('1/(2-2)')).toEqual({ok:false,reason:'Division by zero'})
  for(const expr of ['sqrt(0-1)','log(0)','log(0-1)','exp(1000)','2^1024','(-2)^0.5'])expect(evalExpr(expr).ok).toBe(false)
  expect(evalExpr('0^0')).toEqual({ok:true,value:1})
  expect(evalExpr('(-2)^3')).toEqual({ok:true,value:-8})
 })
 it('counts the evaluation budget and degrades safely when exhausted',()=>{
  const ok={remaining:5}
  expect(evalExpr('1+2*3',ok)).toEqual({ok:true,value:7})
  expect(ok.remaining).toBe(0)
  expect(evalExpr('1+2*3',{remaining:4})).toEqual({ok:false,reason:'Evaluation budget exceeded'})
  expect(evalExpr('1+2*3',{remaining:0})).toEqual({ok:false,reason:'Evaluation budget exceeded'})
 })
 it('compiles dependencies in topological order and rejects cycles and duplicates',()=>{
  expect(compileExpressions([],{a:'1',b:'a+1',c:'a+b'}).order).toEqual(['a','b','c'])
  const cases:Record<string,string>[]=[{a:'b',b:'a'},{a:'a'},{a:'b'}]
  for(const computed of cases)expect(()=>compileExpressions([],computed)).toThrow()
  expect(()=>compileExpressions(['a'],{a:'1'})).toThrow(/Duplicate identifier/)
 })
})
describe('model schema and numeric bounds',()=>{
 it('parses and evaluates all six design fixtures',()=>{
  for(const [name,fixture] of Object.entries(modelFixtures)){
   const spec=parsed(fixture),program=compileExpressions(spec.parameters.map(p=>p.id),spec.computed),scope=evaluateModel(spec,program,defaults(spec))
   for(const [id,expected] of Object.entries(expectedDefaults[name as ModelFixtureName])){
    const value=scope.get(id)
    expect(value?.ok,name+'.'+id).toBe(true)
    if(value?.ok)expect(value.value,name+'.'+id).toBeCloseTo(expected,8)
   }
   expect(new TextEncoder().encode(JSON.stringify(fixture)).length).toBeLessThanOrEqual(65536)
   expect(JSON.parse(JSON.stringify(fixture))).toEqual(fixture)
  }
 })
 it('normalizes defaults to the step grid and snaps within range',()=>{
  const spec=parsed({...base,parameters:[{id:'x',label:'X',default:1.00000005,min:0,max:10,step:1}]})
  expect(spec.parameters[0].default).toBe(1)
  const offgrid=param({min:0,max:10.5,step:4,default:8})
  expect(snap(offgrid,10)).toBe(8)
  expect(snap(offgrid,8.1)).toBe(8)
  expect(snap(offgrid,-10)).toBe(0)
  const large=param({min:1e15,max:1e15+1e9,step:3,default:1e15+3})
  expect(snap(large,1e15+15)-1e15).toBe(15)
  expect(snap(large,1e15+3)-1e15).toBe(3)
  const fine=parsed({...base,parameters:[{id:'x',label:'X',default:.7,min:0,max:1,step:1e-9}]})
  expect(fine.parameters[0].default).toBeCloseTo(.7,12)
  expect(()=>parseModelSpec('1','alt',JSON.stringify({...base,parameters:[{id:'x',label:'X',default:1e16,min:1e16,max:1e16+1e9,step:1}]}))).not.toThrow()
  expect(parseModelSpec('1','alt',JSON.stringify({...base,parameters:[{id:'x',label:'X',default:1e16,min:1e16,max:1e16+1e9,step:1}]})).ok).toBe(false)
 })
 it('rejects invalid parameters, versions, identifiers and payloads',()=>{
  const invalid:Record<string,unknown>[]=[
   {...base,parameters:[{id:'x',label:'X',default:5,min:10,max:0,step:1}]},
   {...base,parameters:[{id:'x',label:'X',default:5,min:0,max:10,step:0}]},
   {...base,parameters:[{id:'x',label:'X',default:11,min:0,max:10,step:1}]},
   {...base,parameters:[{id:'x',label:'X',default:5.5,min:0,max:10,step:1}]},
   {...base,parameters:[{id:'x',label:'X',default:5,min:0,max:10,step:1,control:null}]},
   {...base,parameters:[{id:'x',label:'X',default:5,min:0,max:10,step:1},{id:'x',label:'X2',default:5,min:0,max:10,step:1}]},
   {...base,computed:{x:'1'}},
   {...base,computed:{toString:'1'}},
   {...base,parameters:[{id:'constructor',label:'X',default:5,min:0,max:10,step:1}]},
   {...base,outputs:[{type:'stackedBar',values:[-1,'x'],labels:['a','b']}]},
   {...base,outputs:[{type:'metric',label:'Y',value:'y',extra:true}]},
   {...base,outputs:[{type:'table',columns:['a'],rows:[{label:'r',values:['x','y']}]}]},
   {...base,outputs:[{type:'curve',parameter:'x',series:[{label:'Y',value:'y'}],samples:1}]},
   {...base,outputs:[{type:'curve',parameter:'x',series:[{label:'Y',value:'y'}],samples:201}]},
   {...base,outputs:[{type:'curve',parameter:'x',series:[{label:'Y',value:'y'}],samples:2.5}]},
   {...base,outputs:[{type:'curve',parameter:'x',series:[{label:'Y',value:'y'}],samples:2,domain:[11,20]}]},
  ]
  for(const value of invalid)expect(parseModelSpec('1','alt',JSON.stringify(value)).ok).toBe(false)
  expect(parseModelSpec('2','alt',JSON.stringify(base)).ok).toBe(false)
  expect(parseModelSpec('1','alt',undefined).ok).toBe(false)
  expect(parseModelSpec('1','alt','{').ok).toBe(false)
  expect(parseModelSpec('1','alt',' '.repeat(65537)).ok).toBe(false)
  expect(parseModelSpec('1','alt','{"title":"t","parameters":[],"computed":{},"outputs":[],"__proto__":{}}').ok).toBe(false)
  expect(parseModelSpec('1','alt','{"title":"t","parameters":[{"id":"x","label":"X","default":1e400,"min":0,"max":10,"step":1}],"computed":{},"outputs":[]}').ok).toBe(false)
 })
 it('enforces the curve sample budget independently of output order',()=>{
  const curve=(samples:number)=>({type:'curve',parameter:'x',series:[{label:'Y',value:'y'}],samples})
  expect(parsed({...base,outputs:[curve(200),curve(200),curve(200)]}).outputs).toHaveLength(3)
  expect(parseModelSpec('1','alt',JSON.stringify({...base,outputs:[curve(200),curve(200),curve(201)]})).ok).toBe(false)
  expect(parseModelSpec('1','alt',JSON.stringify({...base,outputs:[curve(201),curve(200),curve(200)]})).ok).toBe(false)
 })
 it('propagates out-of-range parameters and budget exhaustion',()=>{
  const spec=parsed(data),program=compileExpressions(spec.parameters.map(p=>p.id),spec.computed)
  const out=defaults(spec);out.price=999
  const scope=evaluateModel(spec,program,out)
  expect(scope.get('price')).toEqual({ok:false,reason:'Parameter out of range'})
  expect(scope.get('revenue')).toEqual({ok:false,reason:'Parameter out of range'})
  const exhausted=evaluateModel(spec,program,defaults(spec),{remaining:0})
  expect(exhausted.get('revenue')).toEqual({ok:false,reason:'Evaluation budget exceeded'})
 })
})
describe('model view',()=>{
 it('updates, resets and keeps two instances independent',()=>{
  const spec=parsed(data)
  const r=render(<><ModelView spec={spec} alt="one"/><ModelView spec={spec} alt="two"/></>)
  const [one,two]=Array.from(r.container.querySelectorAll('figure'))
  fireEvent.change(within(one as HTMLElement).getByLabelText('Price'),{target:{value:'15'}})
  expect(within(one as HTMLElement).getByText('1,500')).toBeInTheDocument()
  expect(within(two as HTMLElement).getByText('1,000')).toBeInTheDocument()
  fireEvent.click(within(one as HTMLElement).getByRole('button',{name:'初期値に戻す'}))
  expect(within(one as HTMLElement).getByText('1,000')).toBeInTheDocument()
  expect(within(one as HTMLElement).getByLabelText('Price')).toHaveValue('10')
 })
 it('lets number controls be typed incrementally and snaps on blur',()=>{
  const spec=parsed({title:'Number',parameters:[{id:'x',label:'X',default:0,min:0,max:200,step:10,control:'number'}],computed:{double:'x * 2'},outputs:[{type:'metric',label:'Double',value:'double',format:{decimals:0}}]})
  render(<ModelView spec={spec} alt="number"/>)
  const input=screen.getByLabelText('X')
  fireEvent.change(input,{target:{value:'1'}})
  expect(input).toHaveValue(1)
  fireEvent.change(input,{target:{value:'10'}})
  expect(input).toHaveValue(10)
  fireEvent.change(input,{target:{value:'100'}})
  expect(input).toHaveValue(100)
  expect(screen.getByText('200')).toBeInTheDocument()
  fireEvent.blur(input)
  expect(input).toHaveValue(100)
 })
 it('keeps fractional drafts and snaps fractional steps on blur',()=>{
  const spec=parsed({title:'Fraction',parameters:[{id:'x',label:'X',default:.2,min:0,max:10,step:.1,control:'number'}],computed:{y:'x'},outputs:[{type:'metric',label:'Y',value:'y',format:{decimals:1}}]})
  render(<ModelView spec={spec} alt="fraction"/>)
  const input=screen.getByLabelText('X')
  fireEvent.change(input,{target:{value:'0.25'}})
  expect(input).toHaveValue(0.25)
  fireEvent.blur(input)
  expect(input).toHaveValue(0.3)
 })
 it('falls back instead of throwing for malformed specs',()=>{
  expect(()=>render(<ModelView spec={({} as unknown as ModelSpec)} alt="broken"/>)).not.toThrow()
  expect(screen.getByText('broken')).toBeInTheDocument()
  expect(screen.getByText(/Invalid model specification/)).toBeInTheDocument()
 })
 it('renders initial values on the server',()=>{
  const spec=parsed(data)
  const html=renderToString(<ModelView spec={spec} alt="server"/>)
  expect(html).toContain('Revenue model')
  expect(html).toContain('1,000')
  expect(html).toContain('Price')
 })
 it('announces updates after debouncing',()=>{
  vi.useFakeTimers()
  try{
   const spec=parsed(data)
   render(<ModelView spec={spec} alt="live"/>)
   const status=document.querySelector('.article-visual__sr-only[role="status"]') as HTMLElement
   expect(status).toHaveAttribute('aria-live','polite')
   fireEvent.change(screen.getByLabelText('Price'),{target:{value:'15'}})
   expect(status).toHaveTextContent('')
   act(()=>{vi.advanceTimersByTime(600)})
   expect(status).toHaveTextContent('Price 15')
   expect(status).toHaveTextContent('Revenue 1,500')
  }finally{vi.useRealTimers()}
 })
})
describe('model fixtures',()=>{
 const entries=Object.entries(modelFixtures) as [ModelFixtureName,unknown][]
 it('covers all output types',()=>{
  const types=new Set(entries.flatMap(([,fixture])=>(fixture as {outputs:{type:string}[]}).outputs.map(o=>o.type)))
  expect([...types].sort()).toEqual(['bar','curve','metric','stackedBar','table'])
 })
 it.each(entries)('renders %s with expected default values',(name,fixture)=>{
  const spec=parsed(fixture, '1', fixtureAlt[name])
  const r=render(<ModelView spec={spec} alt={fixtureAlt[name]}/>)
  const figure=r.container.querySelector('figure') as HTMLElement
  expect(within(figure).getByText(spec.title)).toBeInTheDocument()
  const curve=spec.outputs.find(o=>o.type==='curve')
  if(curve){
   const details=within(figure).getByText('Sample values').closest('details') as HTMLElement
   expect(within(details).getAllByRole('row')).toHaveLength(curve.samples+1)
   expect(within(figure).getByRole('img',{name:/感度曲線/})).toBeInTheDocument()
  }
  for(const output of spec.outputs){
   if(output.type==='table')for(const column of output.columns)expect(within(figure).getAllByText(column).length).toBeGreaterThan(0)
   if(output.type==='stackedBar')expect(within(figure).getByText(output.labels[0]+':',{exact:false})).toBeInTheDocument()
   if(output.type==='bar')expect(within(figure).getByText(/Scale:/)).toBeInTheDocument()
  }
 })
 it('renders the documented default metric values',()=>{
  const expected:Record<ModelFixtureName,string[]>={elasticity:['1,000円'],bottleneck:['80件/時'],rareAccident:['299回','95.05%'],distribution:['400円'],profitability:['50個','1,000円'],compoundInterest:['1,629円','629円']}
  for(const [name,fixture] of entries){
   const spec=parsed(fixture,'1',fixtureAlt[name])
   const r=render(<ModelView spec={spec} alt={fixtureAlt[name]}/>)
   for(const text of expected[name])expect(within(r.container).getByText(text)).toBeInTheDocument()
   r.unmount()
  }
 })
})
describe('model markdoc integration',()=>{
 const source=(json:string,version='1')=>['Before','',`{% model version="${version}" alt="price model" %}`,'','```json',json,'```','','{% /model %}','','After'].join('\n')
 it('renders a valid model tag and keeps surrounding content',()=>{
  render(<MarkdocView source={source(JSON.stringify(modelFixtures.elasticity))}/>)
  expect(screen.getByText('需要の価格弾力性')).toBeInTheDocument()
  expect(screen.getByText('1,000円')).toBeInTheDocument()
  expect(screen.getByText('Before')).toBeInTheDocument()
  expect(screen.getByText('After')).toBeInTheDocument()
 })
 it('falls back locally for unknown versions and malformed JSON',()=>{
  for(const [json,version] of [[JSON.stringify(modelFixtures.elasticity),'99'],['{','1']]){
   const r=render(<MarkdocView source={source(json,version)}/>)
   expect(within(r.container).getByText('price model')).toBeInTheDocument()
   expect(within(r.container).getByText('Invalid or unsupported model.')).toBeInTheDocument()
   expect(within(r.container).getByText('After')).toBeInTheDocument()
   r.unmount()
  }
 })
})
