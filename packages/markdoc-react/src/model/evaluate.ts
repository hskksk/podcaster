import {evaluateExpression,type Program,type Value,type Budget} from './expression'
import type {ModelSpec,Parameter,Reference} from './schema'
import {gridValue} from './numeric'
export const createBudget=():Budget=>({remaining:5_000_000})
export function defaults(spec:ModelSpec):Record<string,number>{return Object.fromEntries(spec.parameters.map(p=>[p.id,p.default]))}
/** Clamp to [min,max] and snap to the step grid measured from min. */
export function snap(p:Parameter,value:number){
 if(!Number.isFinite(value))return p.default
 const clamped=Math.min(p.max,Math.max(p.min,value))
 const maxIndex=Math.floor((p.max-p.min)/p.step)
 const index=Math.min(maxIndex,Math.max(0,Math.round((clamped-p.min)/p.step)))
 return Math.min(p.max,Math.max(p.min,gridValue(p.min,p.step,index)))
}
export function evaluateModel(spec:ModelSpec,program:Program,values:Record<string,number>,budget=createBudget()):Map<string,Value>{
 const scope=new Map<string,Value>()
 for(const p of spec.parameters){const value=Object.prototype.hasOwnProperty.call(values,p.id)?values[p.id]:p.default;scope.set(p.id,Number.isFinite(value)&&value>=p.min&&value<=p.max?{ok:true,value}:{ok:false,reason:'Parameter out of range'})}
 for(const id of program.order)scope.set(id,evaluateExpression(program.programs.get(id)!,scope,budget))
 return scope
}
export function getValue(ref:Reference,scope:ReadonlyMap<string,Value>):Value{
 if(typeof ref==='number')return Number.isFinite(ref)?{ok:true,value:ref}:{ok:false,reason:'Non-finite value'}
 return scope.get(ref)??{ok:false,reason:'Unknown value'}
}
