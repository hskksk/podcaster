import assert from "node:assert/strict";
import {test} from "node:test";
import {textifyBody} from "./mdoc.ts";
const block=(tag:string)=>["{% "+tag+' version="1" alt="説明" %}',"```json",'{"secretFixture":"payload"}',"```","{% /"+tag+" %}"].join("\n");
test("text extraction replaces live visualization JSON with alt",()=>{
 const body="Before\n\n"+block("model")+"\n\n"+block("graphics")+"\n\n"+block("process")+"\n\nAfter";
 const text=textifyBody(body);
 assert.match(text,/Before/);assert.match(text,/After/);
 assert.equal((text.match(/図: 説明/g)||[]).length,3);
 assert.doesNotMatch(text,/secretFixture|\{%/);
});
test("literal code examples survive text extraction",()=>{
 const body="````mdoc\n"+block("model")+"\n````";
 assert.equal(textifyBody(body),body);
});
