import {
 createChartRenderer, createGraphRenderer, createEChartsChartHandler,
 createVegaLiteChartHandler, createCytoscapeGraphHandler,
 type ChartRenderer, type GraphRenderer, type EChartsLike, type VegaEmbedLike, type CytoscapeLike,
} from "@hskksk/markdoc-react";
import {safeECharts,safeVegaLite,safeCytoscape} from "./chart-profile";
const message=(e:unknown)=>e instanceof Error?e.message:"Unable to render visualization";
export const siteChartRenderer:ChartRenderer=async(input,container)=>{
 try{
  if(input.engine==="echarts"){
   const spec=safeECharts(input.source);
   const engine=await import("echarts");
   return createChartRenderer({echarts:createEChartsChartHandler(engine as unknown as EChartsLike)})({...input,source:JSON.stringify(spec)},container);
  }
  if(input.engine==="vega-lite"){
   const spec=safeVegaLite(input.source);
   const {default:embed}=await import("vega-embed");
   return createChartRenderer({"vega-lite":createVegaLiteChartHandler(embed as unknown as VegaEmbedLike)})({...input,source:JSON.stringify(spec)},container);
  }
  return {error:"Unsupported chart engine"};
 }catch(e){return {error:message(e)}}
};
export const siteGraphRenderer:GraphRenderer=async(input,container)=>{
 try{
  if(input.engine!=="cytoscape")return {error:"Unsupported graph engine"};
  const spec=safeCytoscape(input.source);
  const {default:cytoscape}=await import("cytoscape");
  return createGraphRenderer({cytoscape:createCytoscapeGraphHandler(cytoscape as unknown as CytoscapeLike)})({...input,source:JSON.stringify(spec)},container);
 }catch(e){return {error:message(e)}}
};
