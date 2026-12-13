import {evaluateExpression,type Program,type Value,type Budget} from './expression'
import type {ModelSpec,Parameter,Reference} from './schema'
export const createBudget=():Budget=>({remaining:5_000_000})
export function defaults(spec:ModelSpec):Record<string,number>{return Object.fromEntries(spec.parameters.map(p=>[p.id,p.default]))}
export function snap(p:Parameter,value:number){if(!Number.isFinite(value))return p.default;const clamped=Math.min(p.max,Math.max(p.min,value));return Math.max(p.min,Math.min(p.max,Number((p.min+Math.round((clamped-p.min)/p.step)*p.step).toPrecision(15))))}
export function evaluateModel(spec:ModelSpec,program:Program,values:Record<string,number>,budget=createBudget()):Map<string,Value>{
 const scope=new Map<string,Value>();for(const p of spec.parameters){const value=values[p.id]??p.default;scope.set(p.id,Number.isFinite(value)&&value>=p.min&&value<=p.max?{ok:true,value}:{ok:false,reason:'Parameter out of range'})}
 for(const id of program.order)scope.set(id,evaluateExpression(program.programs.get(id)!,scope,budget))
 return scope
}
export function getValue(ref:Reference,scope:ReadonlyMap<string,Value>):Value{return typeof ref==='number'?{ok:true,value:ref}:scope.get(ref)??{ok:false,reason:'Unknown value'}}
