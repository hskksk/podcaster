#!/usr/bin/env tsx
import fs from "node:fs";
import path from "node:path";
import {validateDocumentVisualizations} from "@hskksk/markdoc-react/server";
import {parseFrontmatter} from "../lib/mdoc.ts";
import {getContentRoot} from "../lib/content-paths.ts";
const explicit=process.argv.slice(2).filter(a=>a!=="--all");
const roots=explicit.length?explicit:[path.join(getContentRoot(),"content"),path.join(getContentRoot(),"garden")];
const redact=process.env.CI==="true"||process.env.CI==="1";
function walk(p:string):string[]{
 if(!fs.existsSync(p))return [];
 const s=fs.lstatSync(p);if(s.isSymbolicLink())return [];
 if(s.isFile())return /\.(?:mdoc|markdoc)$/.test(p)?[p]:[];
 if(!s.isDirectory())return [];
 return fs.readdirSync(p).filter(n=>!n.startsWith(".")&&n!=="node_modules").flatMap(n=>walk(path.join(p,n)));
}
const paths=[...new Set(roots.flatMap(walk).map(p=>path.resolve(p)))];
if(explicit.length&&paths.length===0){console.error("markdoc:check-visuals: no input files");process.exit(2)}
let errors=0,warnings=0,checked=0;
for(const p of paths){
 const original=fs.readFileSync(p,"utf8"),{body}=parseFrontmatter(original);
 if(!/\{%\s*(?:visual|graphics|model|process)\b/.test(body))continue;
 checked++;
 const issues=validateDocumentVisualizations(body);
 const offset=(original.slice(0,original.length-body.length).match(/\n/g)||[]).length;
 for(const issue of issues){
  const severity=issue.severity??"error";
  if(severity==="warning")warnings++;else errors++;
  const report=severity==="warning"?console.warn:console.error;
  const line=issue.line+offset;
  if(redact)report(`visualization validation ${severity}: document ${checked} line ${line} ${issue.tag} ${issue.code}`);
  else report(`${p}:${line} [${issue.tag} v${issue.version} ${severity}] ${issue.path} ${issue.code}: ${issue.message}`);
 }
}
console.log(`markdoc:check-visuals: ${checked} documents with candidate tags, ${errors} errors, ${warnings} warnings`);
process.exitCode=errors?1:0;
