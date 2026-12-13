import type {ModelSpec} from '../model/schema'
import {ModelView} from '../model/ModelView'
export function Model({spec,alt}:{spec?:ModelSpec;alt:string}){return spec?<ModelView spec={spec} alt={alt}/>:<aside role="note" className="article-visual-fallback">{alt||'Model unavailable'}<p>Invalid or unsupported model.</p></aside>}
