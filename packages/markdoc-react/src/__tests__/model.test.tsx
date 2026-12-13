import {describe,it,expect} from 'vitest'
import {render,screen,fireEvent} from '@testing-library/react'
import {parseExpression,evaluateExpression,compileExpressions} from '../model/expression'
import {parseModelSpec} from '../model/schema'
import {ModelView} from '../model/ModelView'
const evalExpr=(s:string)=>evaluateExpression(parseExpression(s),new Map(),{remaining:1000})
const data={title:'Revenue model',parameters:[{id:'price',label:'Price',default:10,min:1,max:20,step:1},{id:'quantity',label:'Quantity',default:100,min:0,max:200,step:10}],computed:{revenue:'price * quantity'},outputs:[{type:'metric',label:'Revenue',value:'revenue',format:{decimals:0}}]}
describe('model',()=>{
 it('evaluates right-associative powers and unary precedence',()=>{expect(evalExpr('2^3^2')).toEqual({ok:true,value:512});expect(evalExpr('-2^2')).toEqual({ok:true,value:-4});expect(evalExpr('2^-2')).toEqual({ok:true,value:.25});expect(evalExpr('1/0').ok).toBe(false)})
 it('rejects executable expressions, unknown variables and cycles',()=>{for(const expr of ['constructor(1)','x.y','(()=>1)()','[1]','a=2'])expect(()=>parseExpression(expr)).toThrow();expect(()=>compileExpressions([],{a:'b',b:'a'})).toThrow();expect(()=>compileExpressions([],{a:'b'})).toThrow()})
 it('updates and resets a model',()=>{const r=parseModelSpec('1','test model',JSON.stringify(data));expect(r.ok).toBe(true);if(!r.ok)return;render(<ModelView spec={r.spec} alt="test model"/>);expect(screen.getByText('1000')).toBeInTheDocument();fireEvent.change(screen.getByLabelText(/Price/),{target:{value:'15'}});expect(screen.getByText('1500')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'初期値に戻す'}));expect(screen.getByText('1000')).toBeInTheDocument()})
 it('rejects invalid output references',()=>expect(parseModelSpec('1','alt',JSON.stringify({...data,outputs:[{type:'metric',label:'bad',value:'unknown'}]})).ok).toBe(false))
})
