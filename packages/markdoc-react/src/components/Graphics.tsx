import type {GraphicsSpec} from '../graphics/schema'
import {GraphicsView} from '../graphics/GraphicsView'
export function Graphics({spec,alt}:{spec?:GraphicsSpec;alt?:string}){
 const label=(alt??'').trim()||spec?.title?.trim()||'Graphic'
 return spec?<GraphicsView spec={spec} alt={label}/>:<aside role="note" className="article-visual-fallback">{label}<p>Invalid or unsupported graphic.</p></aside>
}
