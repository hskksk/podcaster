/**
 * Site policy for document-supplied chart/graph JSON. Only a small,
 * local-data, data-only subset is accepted; build the engine spec ourselves.
 * Do not pass through arbitrary chart options, URLs or expression strings.
 */
type Dict=Record<string,unknown>;
const forbidden=["__proto__","constructor","prototype"];
const unsafe=/<\/?[a-z][^>]*>|\b(?:javascript|vbscript)\s*:|\bdata\s*:\s*(?:text\/html|image\/|application\/)/i;
function check(condition:unknown,message:string):asserts condition {if(!condition)throw new Error(message)}
function obj(value:unknown,allowed:readonly string[],path:string):Dict{
 check(value!==null&&typeof value==="object"&&!Array.isArray(value),path+": expected object");
 const o=value as Dict;for(const k of Object.keys(o))check(allowed.includes(k),path+": unsupported field "+k);return o;
}
function arr(value:unknown,max:number,path:string):unknown[]{check(Array.isArray(value)&&value.length<=max,path+": invalid array");return value}
function str(value:unknown,path:string,max=240):string{check(typeof value==="string"&&value.length<=max,path+": invalid string");check(!unsafe.test(value),path+": unsafe text");return value}
function ident(value:unknown,path:string):string{const s=str(value,path,64);check(!forbidden.includes(s),path+": reserved identifier");return s}
function finite(value:unknown,path:string):number{check(typeof value==="number"&&Number.isFinite(value)&&Math.abs(value)<=1e100,path+": invalid number");return value}
function choice<T extends string>(value:unknown,list:readonly T[],path:string):T{check(typeof value==="string"&&list.includes(value as T),path+": unsupported value");return value as T}
function data(value:unknown):unknown{
 if(value===null||typeof value==="boolean")return value;
 if(typeof value==="number")return finite(value,"data");
 return str(value,"data",1000);
}
function parse(source:string):unknown{
 check(source.length<=65536&&new TextEncoder().encode(source).length<=65536,"Visualization JSON exceeds 64 KiB");
 const value:unknown=JSON.parse(source);
 const pending=[{value,depth:0}];while(pending.length){const p=pending.pop()!;check(p.depth<=8,"Visualization nesting limit");check(typeof p.value!=="number"||Number.isFinite(p.value),"Non-finite number");if(p.value&&typeof p.value==="object"){for(const [k,v] of Object.entries(p.value)){check(!forbidden.includes(k),"Forbidden key");pending.push({value:v,depth:p.depth+1})}}}
 return value;
}
export function safeECharts(source:string){
 const s=obj(parse(source),["title","xAxis","yAxis","series","legend","tooltip"],"echarts");
 const axis=(v:unknown)=>{const o=obj(v,["type","data","name","min","max"],"axis");return{type:choice(o.type??"value",["category","value"] as const,"axis.type"),...(o.data===undefined?{}:{data:arr(o.data,500,"axis.data").map(x=>str(x,"category"))}),...(o.name===undefined?{}:{name:str(o.name,"axis.name")}),...(o.min===undefined?{}:{min:finite(o.min,"axis.min")}),...(o.max===undefined?{}:{max:finite(o.max,"axis.max")})}}
 const series=arr(s.series,12,"series").map(v=>{const o=obj(v,["type","name","data","stack"],"series"),type=choice(o.type,["bar","line","pie"] as const,"series.type");return{type,...(o.name===undefined?{}:{name:str(o.name,"series.name")}),...(o.stack===undefined?{}:{stack:str(o.stack,"series.stack")}),data:arr(o.data,500,"series.data").map(x=>{if(type==="pie"){const p=obj(x,["name","value"],"pie item");const n=finite(p.value,"pie.value");check(n>=0,"Pie values must be nonnegative");return{name:str(p.name,"pie.name"),value:n}}return x===null?null:finite(x,"series value")})}})
 const title=s.title===undefined?undefined:{text:str(obj(s.title,["text"],"title").text,"title.text")};
 if(s.legend!==undefined)obj(s.legend,[],"legend");
 if(s.tooltip!==undefined)obj(s.tooltip,[],"tooltip");
 return{title,xAxis:s.xAxis===undefined?undefined:axis(s.xAxis),yAxis:s.yAxis===undefined?undefined:axis(s.yAxis),series,legend:s.legend===undefined?undefined:{},tooltip:{show:false},animation:false};
}
const channels=["x","y","color","size","shape","column","row","opacity"] as const;
export function safeVegaLite(source:string){
 const o=obj(parse(source),["title","data","mark","encoding","width","height"],"vega-lite");
 const d=obj(o.data,["values"],"data");
 const values=arr(d.values,500,"data.values").map(v=>{check(v!==null&&typeof v==="object"&&!Array.isArray(v),"Expected local data record");const entries=Object.entries(v);check(entries.length<=20,"Too many fields");return Object.fromEntries(entries.map(([k,x])=>{check(/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(k),"Unsupported field name");check(k!=="image","Reserved field name");return[k,data(x)]}))});
 const fields=new Set(values.flatMap(v=>Object.keys(v)));
 const enc=obj(o.encoding,channels,"encoding");
 const encoding=Object.fromEntries(Object.entries(enc).map(([key,v])=>{const e=obj(v,["field","type","title","aggregate","bin"],"encoding."+key);const field=str(e.field,"field",64);check(fields.has(field),"Unknown field");check(e.bin===undefined||typeof e.bin==="boolean","Unsupported bin");return[key,{field,type:choice(e.type,["quantitative","nominal","ordinal","temporal"] as const,"encoding.type"),...(e.title===undefined?{}:{title:str(e.title,"encoding.title")}),...(e.aggregate===undefined?{}:{aggregate:choice(e.aggregate,["mean","sum","min","max","median","count"] as const,"aggregate")}),...(e.bin===undefined?{}:{bin:e.bin})}]}));
 const dimension=(v:unknown)=>{if(v===undefined||v==="container")return v;const n=finite(v,"dimension");check(n>=80&&n<=1600,"Dimension out of range");return n};
 return {data:{values},mark:choice(o.mark,["bar","line","point","area","rect","tick","rule"] as const,"mark"),encoding,...(o.title===undefined?{}:{title:str(o.title,"title")}),width:dimension(o.width),height:dimension(o.height)};
}
export function safeCytoscape(source:string){
 const o=obj(parse(source),["elements","layout"],"cytoscape");
 const elements=arr(o.elements,250,"elements").map(v=>{const e=obj(v,["data"],"element"),d=obj(e.data,["id","label","source","target"],"element.data");const id=d.id===undefined?undefined:ident(d.id,"id");const label=d.label===undefined?undefined:str(d.label,"label");const source=d.source===undefined?undefined:ident(d.source,"source"),target=d.target===undefined?undefined:ident(d.target,"target");check((source===undefined)===(target===undefined),"Edge endpoints must both exist");check(source!==undefined||!!id,"Node id required");return {data:{...(id===undefined?{}:{id}),...(label===undefined?{}:{label}),...(source===undefined?{}:{source,target})}}});
 const ids=elements.flatMap(e=>e.data.id===undefined?[]:[e.data.id]);check(new Set(ids).size===ids.length,"Duplicate id");
 const nodes=new Set(elements.filter(e=>e.data.source===undefined).map(e=>e.data.id));for(const e of elements)if(e.data.source!==undefined)check(nodes.has(e.data.source)&&nodes.has(e.data.target),"Unknown endpoint");
 const layout=o.layout===undefined?{}:obj(o.layout,["name","animate"],"layout");check(layout.animate===undefined||layout.animate===false,"Animation disabled");
 return {elements,layout:{name:choice(layout.name??"grid",["grid","circle","breadthfirst","concentric"] as const,"layout.name"),animate:false},style:[{selector:"node",style:{label:"data(label)","background-color":"#64748b"}},{selector:"edge",style:{"curve-style":"bezier","target-arrow-shape":"triangle","line-color":"#94a3b8","target-arrow-color":"#94a3b8"}}]};
}
