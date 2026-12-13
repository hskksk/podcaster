import Markdoc from '@markdoc/markdoc'
import type {Config,Node,Schema} from '@markdoc/markdoc/dist/src/types.js'
import {firstContentFence} from './blockSource'
import type {Result} from '../visualization/validation'
export function declarativeTag<T>(name:string,parse:(version:unknown,alt:unknown,source:unknown)=>Result<T>):Schema{
 return {render:name,attributes:{version:{type:String,required:true},alt:{type:String,required:true}},transform(node:Node,config:Config){
  const attrs=node.transformAttributes(config),fence=firstContentFence(node)
  const source=node.children.length===1&&fence?.attributes.language==='json'?fence.attributes.content:undefined
  const r=parse(attrs.version,attrs.alt,source)
  const alt=typeof attrs.alt==='string'?attrs.alt.slice(0,240):name+' unavailable'
  return new Markdoc.Tag(name,r.ok?{alt,spec:JSON.parse(JSON.stringify(r.spec))}:{alt},[])
 }}
}
