import assert from "node:assert/strict";
import {safeECharts,safeVegaLite,safeCytoscape} from "../lib/markdoc/chart-profile";

const j=(value:unknown)=>JSON.stringify(value);
const ok=(name:string,fn:()=>unknown)=>{assert.doesNotThrow(fn,name)};
const bad=(name:string,fn:()=>unknown,matcher?:RegExp)=>{matcher?assert.throws(fn,matcher,name):assert.throws(fn,name)};
const nest=(depth:number)=>{let value:unknown="leaf";for(let i=0;i<depth;i++)value={a:value};return value};
const many=<T,>(length:number,make:(i:number)=>T):T[]=>Array.from({length},(_,i)=>make(i));

const echarts=safeECharts(j({
 title:{text:"Sales"},
 xAxis:{type:"category",data:["A","B"],name:"Month"},
 yAxis:{type:"value",min:0,max:100,name:"Units"},
 series:[
  {type:"bar",name:"2024",stack:"year",data:[1,2]},
  {type:"line",name:"2025",data:[2,null,3]}
 ],
 legend:{},
 tooltip:{}
}));
assert.deepEqual(echarts,{
 title:{text:"Sales"},
 xAxis:{type:"category",data:["A","B"],name:"Month"},
 yAxis:{type:"value",name:"Units",min:0,max:100},
 series:[{type:"bar",name:"2024",stack:"year",data:[1,2]},{type:"line",name:"2025",data:[2,null,3]}],
 legend:{},tooltip:{show:false},animation:false
});
const pie=safeECharts(j({series:[{type:"pie",data:[{name:"A",value:0},{name:"B",value:5}]}]}));
assert.deepEqual(pie.series[0].data,[{name:"A",value:0},{name:"B",value:5}]);
assert.equal(pie.title,undefined);
assert.equal(pie.legend,undefined);
assert.equal(pie.tooltip.show,false);
assert.equal(pie.animation,false);
for(const mark of ["bar","line","pie"])ok("echarts mark "+mark,()=>safeECharts(j({series:[{type:mark,data:mark==="pie"?[{name:"A",value:1}]:[1]}]})));

bad("echarts external symbol",()=>safeECharts(j({series:[{type:"line",data:[1],symbol:"image://https://example.com/x.png"}]})));
bad("echarts external background",()=>safeECharts(j({series:[{type:"bar",data:[1]}],backgroundColor:"url(https://example.com/x.png)"})));
bad("echarts item style passthrough",()=>safeECharts(j({series:[{type:"bar",data:[1],itemStyle:{color:"red"}}]})));
bad("echarts tooltip formatter",()=>safeECharts(j({series:[{type:"bar",data:[1]}],tooltip:{formatter:"<img src=x onerror=alert(1)>"}})));
bad("echarts legend data",()=>safeECharts(j({series:[{type:"bar",data:[1]}],legend:{data:["x"]}})));
bad("echarts title extra field",()=>safeECharts(j({title:{text:"A",link:"https://example.com"},series:[{type:"bar",data:[1]}]})));
bad("echarts title html",()=>safeECharts(j({title:{text:"<script>alert(1)</script>"},series:[{type:"bar",data:[1]}]})),/unsafe text/);
bad("echarts axis html",()=>safeECharts(j({xAxis:{type:"category",data:["<img src=x onerror=alert(1)>"]},series:[{type:"bar",data:[1]}]})),/unsafe text/);
bad("echarts pie label html",()=>safeECharts(j({series:[{type:"pie",data:[{name:"<b>bad</b>",value:1}]}]})),/unsafe text/);
bad("echarts javascript label",()=>safeECharts(j({series:[{type:"bar",data:[1],name:"javascript:alert(1)"}]})),/unsafe text/);
bad("echarts unknown axis field",()=>safeECharts(j({xAxis:{type:"category",data:["A"],axisLabel:{formatter:"{value}"}},series:[{type:"bar",data:[1]}]})));
bad("echarts unknown series type",()=>safeECharts(j({series:[{type:"scatter",data:[1]}]})));
bad("echarts series not array",()=>safeECharts(j({series:{type:"bar",data:[1]}})));
bad("echarts series missing type",()=>safeECharts(j({series:[{data:[1]}]})));
bad("echarts non-pie object value",()=>safeECharts(j({series:[{type:"bar",data:[{value:1}]}]})));
bad("echarts pie object missing name",()=>safeECharts(j({series:[{type:"pie",data:[{value:1}]}]})));
bad("echarts pie negative",()=>safeECharts(j({series:[{type:"pie",data:[{name:"A",value:-1}]}]})));
bad("echarts non-finite data",()=>safeECharts('{"series":[{"type":"bar","data":[1e999]}]}'));
bad("echarts non-finite axis",()=>safeECharts('{"xAxis":{"type":"value","min":1e999},"series":[{"type":"bar","data":[1]}]}'));
bad("echarts too many series",()=>safeECharts(j({series:many(13,()=>({type:"bar",data:[1]}))})));
bad("echarts too many values",()=>safeECharts(j({series:[{type:"bar",data:many(501,()=>1)}]})));
bad("echarts too many categories",()=>safeECharts(j({xAxis:{type:"category",data:many(501,i=>"C"+i)},series:[{type:"bar",data:[1]}]})));
bad("echarts nested value",()=>safeECharts(j({series:[{type:"bar",data:[[1]]}]})));
bad("echarts too deep",()=>safeECharts(j(nest(10))));
bad("echarts oversized source",()=>safeECharts(j({series:[{type:"bar",data:[1]}],padding:"x".repeat(70000)})));
bad("echarts invalid json",()=>safeECharts("{"));
bad("echarts non-object",()=>safeECharts(j([1,2,3])));
bad("echarts prototype key",()=>safeECharts('{"__proto__":{"polluted":true},"series":[{"type":"bar","data":[1]}]}'));
bad("echarts nested prototype key",()=>safeECharts('{"series":[{"type":"bar","data":[1],"constructor":{"prototype":{"polluted":true}}}]}'));
bad("echarts array prototype key",()=>safeECharts('{"series":[{"type":"bar","data":[{"__proto__":{"polluted":true}}]}]}'));

ok("vega marks",()=>{for(const mark of ["bar","line","point","area","rect","tick","rule"])safeVegaLite(j({data:{values:[{x:1,y:2,cat:"A"}]},mark,encoding:{x:{field:"x",type:"quantitative"},y:{field:"y",type:"quantitative"}}}))});
const vega=safeVegaLite(j({
 title:"Points",
 width:"container",
 height:320,
 data:{values:[{x:1,y:2,cat:"A",ok:true,missing:null},{x:2,y:3,cat:"B",ok:false,missing:null}]},
 mark:"point",
 encoding:{
  x:{field:"x",type:"quantitative",title:"X",bin:true},
  y:{field:"y",type:"quantitative",aggregate:"mean"},
  color:{field:"cat",type:"nominal"},
  size:{field:"y",type:"quantitative"},
  shape:{field:"cat",type:"nominal"},
  opacity:{field:"y",type:"quantitative"}
 }
}));
assert.deepEqual(vega.data.values,[{x:1,y:2,cat:"A",ok:true,missing:null},{x:2,y:3,cat:"B",ok:false,missing:null}]);
assert.equal(vega.title,"Points");
assert.equal(vega.mark,"point");
assert.equal(vega.width,"container");
assert.equal(vega.height,320);
assert.equal(vega.encoding.x.bin,true);
assert.equal(vega.encoding.y.aggregate,"mean");
assert.equal(vega.encoding.color.type,"nominal");

bad("vega external data url",()=>safeVegaLite(j({data:{url:"https://example.com/data.json"},mark:"point",encoding:{}})));
bad("vega transform",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}},transform:[{calculate:"datum.x",as:"y"}]})));
bad("vega calculate",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}},calculate:"datum.x"})));
bad("vega params",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}},params:[{name:"p",expr:"1"}]})));
bad("vega selection",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}},selection:{p:{type:"single"}}})));
bad("vega signal",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}},signals:[{name:"s",update:"1"}]})));
bad("vega config",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}},config:{axis:{labelExpr:"datum.x"}}})));
bad("vega schema passthrough",()=>safeVegaLite(j({$schema:"https://vega.github.io/schema/vega-lite/v6.json",data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega href channel",()=>safeVegaLite(j({data:{values:[{x:1,u:"https://example.com"}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"},href:{field:"u",type:"nominal"}}})));
bad("vega url channel",()=>safeVegaLite(j({data:{values:[{x:1,u:"https://example.com"}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"},url:{field:"u",type:"nominal"}}})));
bad("vega tooltip channel",()=>safeVegaLite(j({data:{values:[{x:1,t:"<b>x</b>"}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"},tooltip:{field:"t",type:"nominal"}}})));
bad("vega text channel",()=>safeVegaLite(j({data:{values:[{x:1,t:"x"}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"},text:{field:"t",type:"nominal"}}})));
bad("vega encoding expr",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative",expr:"datum.x"}}})));
bad("vega encoding condition",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative",condition:{test:"1",value:"red"}}}})));
bad("vega encoding axis",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative",axis:{title:"X"}}}})));
bad("vega image mark",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"image",encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega text mark",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"text",encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega mark object",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:{type:"point",tooltip:true},encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega mark array",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:["point"],encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega title object",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",title:{text:"X",href:"https://example.com"},encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega title html",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",title:"<script>alert(1)</script>",encoding:{x:{field:"x",type:"quantitative"}}})),/unsafe text/);
bad("vega encoding title html",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative",title:"<img src=x onerror=alert(1)>"}}})),/unsafe text/);
bad("vega data value html",()=>safeVegaLite(j({data:{values:[{x:"<script>alert(1)</script>"}]},mark:"point",encoding:{x:{field:"x",type:"nominal"}}})),/unsafe text/);
bad("vega data value javascript",()=>safeVegaLite(j({data:{values:[{x:"javascript:alert(1)"}]},mark:"point",encoding:{x:{field:"x",type:"nominal"}}})),/unsafe text/);
bad("vega image data field",()=>safeVegaLite(j({data:{values:[{x:1,image:"https://example.com/x.png"}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}}})),/Reserved field name/);
bad("vega nested data value",()=>safeVegaLite(j({data:{values:[{x:{nested:true}}]},mark:"point",encoding:{x:{field:"x",type:"nominal"}}})));
bad("vega array data value",()=>safeVegaLite(j({data:{values:[{x:[1,2]}]},mark:"point",encoding:{x:{field:"x",type:"nominal"}}})));
bad("vega non-object record",()=>safeVegaLite(j({data:{values:["record"]},mark:"point",encoding:{}})));
bad("vega too many fields",()=>safeVegaLite(j({data:{values:[Object.fromEntries(many(21,i=>["f"+i,i] as [string,unknown]))]},mark:"point",encoding:{f0:{field:"f0",type:"quantitative"}}})));
bad("vega invalid field name",()=>safeVegaLite(j({data:{values:[{"bad field":1}]},mark:"point",encoding:{}})));
bad("vega long field name",()=>safeVegaLite(j({data:{values:[{["a".repeat(65)]:1}]},mark:"point",encoding:{}})));
bad("vega unknown field reference",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"y",type:"quantitative"}}})));
bad("vega unsupported aggregate",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative",aggregate:"variance"}}})));
bad("vega unsupported type",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"geo"}}})));
bad("vega bin non-boolean",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative",bin:"yes"}}})));
bad("vega data format passthrough",()=>safeVegaLite(j({data:{values:[{x:1}],format:{parse:"x:number"}},mark:"point",encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega non-finite data",()=>safeVegaLite('{"data":{"values":[{"x":1e999}]},"mark":"point","encoding":{"x":{"field":"x","type":"quantitative"}}}'));
bad("vega non-finite width",()=>safeVegaLite('{"data":{"values":[]},"mark":"point","encoding":{},"width":1e999}'));
bad("vega width too small",()=>safeVegaLite(j({data:{values:[]},mark:"point",encoding:{},width:79})));
bad("vega width too large",()=>safeVegaLite(j({data:{values:[]},mark:"point",encoding:{},width:1601})));
bad("vega width wrong type",()=>safeVegaLite(j({data:{values:[]},mark:"point",encoding:{},width:true})));
bad("vega too many values",()=>safeVegaLite(j({data:{values:many(501,()=>({x:1}))},mark:"point",encoding:{x:{field:"x",type:"quantitative"}}})));
bad("vega too deep",()=>safeVegaLite(j(nest(10))));
bad("vega oversized source",()=>safeVegaLite(j({data:{values:[{x:1}]},mark:"point",encoding:{x:{field:"x",type:"quantitative"}},padding:"x".repeat(70000)})));
bad("vega invalid json",()=>safeVegaLite("{"));
bad("vega non-object",()=>safeVegaLite(j("point")));
bad("vega prototype key",()=>safeVegaLite('{"__proto__":{"polluted":true},"data":{"values":[]},"mark":"point","encoding":{}}'));
bad("vega nested prototype key",()=>safeVegaLite('{"data":{"values":[{"x":1,"constructor":{"prototype":{"polluted":true}}}]},"mark":"point","encoding":{"x":{"field":"x","type":"quantitative"}}}'));

const cyto=safeCytoscape(j({
 elements:[
  {data:{id:"a",label:"A"}},
  {data:{id:"b",label:"B"}},
  {data:{source:"a",target:"b"}}
 ],
 layout:{name:"circle",animate:false}
}));
assert.deepEqual(cyto.elements,[{data:{id:"a",label:"A"}},{data:{id:"b",label:"B"}},{data:{source:"a",target:"b"}}]);
assert.equal(cyto.layout.name,"circle");
assert.equal(cyto.layout.animate,false);
assert.deepEqual(cyto.style,[
 {selector:"node",style:{label:"data(label)","background-color":"#64748b"}},
 {selector:"edge",style:{"curve-style":"bezier","target-arrow-shape":"triangle","line-color":"#94a3b8","target-arrow-color":"#94a3b8"}}
]);
assert.equal(safeCytoscape(j({elements:[]})).layout.name,"grid");
ok("cytoscape edge before nodes",()=>safeCytoscape(j({elements:[{data:{source:"a",target:"b"}},{data:{id:"a"}},{data:{id:"b"}}]})));
ok("cytoscape edge id",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{id:"b"}},{data:{id:"e",source:"a",target:"b"}}]})));

bad("cytoscape style injection",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],style:[{selector:"node",style:{"background-image":"https://example.com/x.png"}}]})));
bad("cytoscape stylesheet injection",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],stylesheet:[{selector:"node",style:{color:"red"}}]})));
bad("cytoscape container passthrough",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],container:{}})));
bad("cytoscape data image",()=>safeCytoscape(j({elements:[{data:{id:"a",image:"https://example.com/x.png"}}]})));
bad("cytoscape data url",()=>safeCytoscape(j({elements:[{data:{id:"a",url:"https://example.com"}}]})));
bad("cytoscape element class",()=>safeCytoscape(j({elements:[{data:{id:"a"},classes:"bad"}]})));
bad("cytoscape element style",()=>safeCytoscape(j({elements:[{data:{id:"a"},style:{"background-color":"red"}}]})));
bad("cytoscape label html",()=>safeCytoscape(j({elements:[{data:{id:"a",label:"<img src=x onerror=alert(1)>"}}]})),/unsafe text/);
bad("cytoscape label javascript",()=>safeCytoscape(j({elements:[{data:{id:"a",label:"javascript:alert(1)"}}]})),/unsafe text/);
bad("cytoscape id html",()=>safeCytoscape(j({elements:[{data:{id:"<b>x</b>"}}]})),/unsafe text/);
bad("cytoscape id proto",()=>safeCytoscape(j({elements:[{data:{id:"__proto__"}}]})),/reserved identifier/);
bad("cytoscape id constructor",()=>safeCytoscape(j({elements:[{data:{id:"constructor"}}]})));
bad("cytoscape id prototype",()=>safeCytoscape(j({elements:[{data:{id:"prototype"}}]})));
bad("cytoscape endpoint proto",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{source:"a",target:"__proto__"}}]})));
bad("cytoscape duplicate id",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{id:"a"}}]})));
bad("cytoscape duplicate edge id",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{id:"b"}},{data:{id:"a",source:"a",target:"b"}}]})));
bad("cytoscape unknown source",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{source:"x",target:"a"}}]})));
bad("cytoscape unknown target",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{source:"a",target:"x"}}]})));
bad("cytoscape missing target",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{source:"a"}}]})));
bad("cytoscape missing source",()=>safeCytoscape(j({elements:[{data:{id:"a"}},{data:{target:"a"}}]})));
bad("cytoscape node missing id",()=>safeCytoscape(j({elements:[{data:{label:"A"}}]})));
bad("cytoscape element missing data",()=>safeCytoscape(j({elements:[{label:"A"}]})));
bad("cytoscape layout animation",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],layout:{name:"grid",animate:true}})));
bad("cytoscape layout null animation",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],layout:{name:"grid",animate:null}})));
bad("cytoscape layout unknown name",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],layout:{name:"preset"}})));
bad("cytoscape layout extra field",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],layout:{name:"grid",fit:true}})));
bad("cytoscape layout non-object",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],layout:"grid"})));
bad("cytoscape elements not array",()=>safeCytoscape(j({elements:{}})));
bad("cytoscape too many elements",()=>safeCytoscape(j({elements:many(251,()=>({data:{id:"n"}}))})));
bad("cytoscape long id",()=>safeCytoscape(j({elements:[{data:{id:"a".repeat(65)}}]})));
bad("cytoscape long label",()=>safeCytoscape(j({elements:[{data:{id:"a",label:"a".repeat(241)}}]})));
bad("cytoscape nested data",()=>safeCytoscape(j({elements:[{data:{id:{nested:true}}}]})));
bad("cytoscape too deep",()=>safeCytoscape(j(nest(10))));
bad("cytoscape oversized source",()=>safeCytoscape(j({elements:[{data:{id:"a"}}],padding:"x".repeat(70000)})));
bad("cytoscape invalid json",()=>safeCytoscape("{"));
bad("cytoscape non-object",()=>safeCytoscape(j([{data:{id:"a"}}])));
bad("cytoscape prototype key",()=>safeCytoscape('{"__proto__":{"polluted":true},"elements":[{"data":{"id":"a"}}]}'));
bad("cytoscape nested prototype key",()=>safeCytoscape('{"elements":[{"data":{"id":"a","prototype":{"polluted":true}}}]}'));

console.log("chart-profile-check: ok");
