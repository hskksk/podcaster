import type {GraphicsSpec} from '../graphics/schema'
import {GraphicsView} from '../graphics/GraphicsView'
export function Graphics({spec,alt}:{spec?:GraphicsSpec;alt:string}){
 return spec?<GraphicsView spec={spec} alt={alt}/>:<aside role="note" className="article-visual-fallback">{alt || 'Graphic unavailable'}<p>Invalid or unsupported graphic.</p></aside>
}
