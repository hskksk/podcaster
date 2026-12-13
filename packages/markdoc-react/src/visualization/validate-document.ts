import Markdoc from '@markdoc/markdoc'
import type {Node} from '@markdoc/markdoc/dist/src/types.js'
import {createMarkdocConfig} from '../config/createConfig'
import {firstContentFence} from '../config/blockSource'
import type {FenceTagMode} from '../config/types'
import {parseVisualSpec} from '../section-visual/parse-visual'
import {parseGraphicsSpec} from '../graphics/schema'
import {parseModelSpec} from '../model/schema'
import type {Issue} from './validation'
import {readProcessTag} from '../process/authoring'
import type {ProcessIssue} from '../process/types'
export type DocumentVisualIssue=Issue & {tag:string;version:string;line:number;severity?:ProcessIssue['severity']}
/** Strict author-time validation; preserves the literal fence policy of the renderer. */
export function validateDocumentVisualizations(source:string,options:{fenceTags?:FenceTagMode}={}):DocumentVisualIssue[]{
 const config=createMarkdocConfig(undefined,options),issues:DocumentVisualIssue[]=[]
 const visit=(node:Node)=>{
  if(node.type==='fence'){const lang=node.attributes.language;if(options.fenceTags==='off'||node.attributes.process===false||(node.attributes.process!==true&&['md','markdown','markdoc','mdoc'].includes(lang)))return}
  if(node.type==='tag'&&node.tag==='process'){
   const {version,result}=readProcessTag(node,config)
   for(const issue of result.ok?result.warnings:result.issues)issues.push({...issue,tag:'process',version:String(version??''),line:(node.lines?.[0]??0)+1})
   return
  }
  if(node.type==='tag'&&node.tag&&['visual','graphics','model'].includes(node.tag)){
   const tag=node.tag,attrs=node.transformAttributes(config),fence=firstContentFence(node),payload=node.children.length===1&&fence?.attributes.language==='json'?fence.attributes.content:undefined
   const result=tag==='visual'?parseVisualSpec(attrs.engine,attrs.version,attrs.alt,payload):tag==='graphics'?parseGraphicsSpec(attrs.version,attrs.alt,payload):parseModelSpec(attrs.version,attrs.alt,payload)
   if(!result.ok)for(const issue of result.issues)issues.push({...issue,tag,version:String(attrs.version??''),line:(node.lines?.[0]??0)+1})
   const allowed=tag==='visual'?['engine','version','alt']:['version','alt']
   for(const key of Object.keys(node.attributes))if(!allowed.includes(key))issues.push({tag,version:String(attrs.version??''),line:(node.lines?.[0]??0)+1,path:key,code:'schema',message:'Unknown tag attribute'})
   return
  }
  node.children.forEach(visit)
 }
 visit(Markdoc.parse(source));return issues
}
