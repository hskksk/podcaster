// A closed arithmetic grammar. Document text is never executable JS.
export type Expr = {kind:'number';value:number}|{kind:'var';id:string}|{kind:'unary';op:'+'|'-';arg:Expr}|{kind:'binary';op:string;left:Expr;right:Expr}|{kind:'call';name:string;args:Expr[]}
type Fn={min:number;max:number;run:(a:number[])=>number}
const funcs:Record<string,Fn>=Object.assign(Object.create(null) as Record<string,Fn>,{
 min:{min:1,max:16,run:a=>Math.min(...a)},max:{min:1,max:16,run:a=>Math.max(...a)},
 abs:{min:1,max:1,run:a=>Math.abs(a[0])},sqrt:{min:1,max:1,run:a=>Math.sqrt(a[0])},log:{min:1,max:1,run:a=>Math.log(a[0])},exp:{min:1,max:1,run:a=>Math.exp(a[0])},
 pow:{min:2,max:2,run:a=>Math.pow(a[0],a[1])},round:{min:1,max:1,run:a=>Math.round(a[0])},floor:{min:1,max:1,run:a=>Math.floor(a[0])},ceil:{min:1,max:1,run:a=>Math.ceil(a[0])},
} as Record<string,Fn>)
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k)
// Reserved words, globals, and Object.prototype names cannot be used as IDs.
// Scope lookups are Map-based, but rejecting them keeps specs unambiguous and
// prevents collisions with inherited properties on plain objects.
const reserved=new Set<string>([
 'await','break','case','catch','class','const','continue','debugger','default','delete','do','else','enum','export','extends','false','finally','for','function','if','import','in','instanceof','let','new','null','return','static','super','switch','this','throw','true','try','typeof','var','void','while','with','yield',
 'eval','Function','globalThis','process','window','document','Math','Number','String','Boolean','Array','Object','JSON','NaN','Infinity','undefined',
 'constructor','prototype','__proto__','hasOwnProperty','isPrototypeOf','propertyIsEnumerable','toLocaleString','toString','valueOf','__defineGetter__','__defineSetter__','__lookupGetter__','__lookupSetter__',
])
export function validIdentifier(id:string){return /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(id)&&!own(funcs,id)&&!reserved.has(id)}
type Token={kind:'num'|'id'|'op'|'eof';text:string}
function tokenize(s:string):Token[]{
 if(s.length>512)throw new Error('Expression length limit')
 const result:Token[]=[];let i=0
 while(i<s.length){const rest=s.slice(i);const ws=/^\s+/.exec(rest);if(ws){i+=ws[0].length;continue}const n=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);if(n){result.push({kind:'num',text:n[0]});i+=n[0].length;continue}const id=/^[A-Za-z_][A-Za-z0-9_]*/.exec(rest);if(id){result.push({kind:'id',text:id[0]});i+=id[0].length;continue}if('+-*/^(),'.includes(s[i])){result.push({kind:'op',text:s[i++]});continue}throw new Error('Unexpected expression token')}
 result.push({kind:'eof',text:''});return result
}
export function parseExpression(source:string):Expr{
 const tokens=tokenize(source);let i=0,count=0
 const take=()=>tokens[i++],peek=()=>tokens[i]
 const node=<T extends Expr>(e:T):T=>{if(++count>128)throw new Error('Expression node limit');return e}
 function parse(min:number,depth:number):Expr{
  if(depth>16)throw new Error('Expression depth limit')
  const t=take();let left:Expr
  if(t.kind==='num'){const value=Number(t.text);if(!Number.isFinite(value))throw new Error('Non-finite literal');left=node({kind:'number',value})}
  else if(t.kind==='id'){
   if(peek().text==='('){take();if(!own(funcs,t.text))throw new Error('Unknown function '+t.text);const args:Expr[]=[];if(peek().text!==')'){for(;;){args.push(parse(0,depth+1));if(peek().text!==',')break;take();if(args.length>=16)throw new Error('Argument limit')}}if(take().text!==')')throw new Error('Expected )');const f=funcs[t.text];if(args.length<f.min||args.length>f.max)throw new Error('Wrong function arity');left=node({kind:'call',name:t.text,args})}
   else {if(!validIdentifier(t.text))throw new Error('Invalid variable identifier');left=node({kind:'var',id:t.text})}
  }else if(t.text==='('){left=parse(0,depth+1);if(take().text!==')')throw new Error('Expected )')}
  else if(t.text==='+'||t.text==='-'){left=node({kind:'unary',op:t.text,arg:parse(25,depth+1)})}
  else throw new Error('Expected expression')
  while(peek()?.kind==='op'){const op=peek().text,bp=op==='+'||op==='-'?10:op==='*'||op==='/'?20:op==='^'?30:0;if(!bp||bp<min)break;take();left=node({kind:'binary',op,left,right:parse(bp+(op==='^'?0:1),depth+1)})}
  return left
 }
 const expr=parse(0,0);if(peek()?.kind!=='eof')throw new Error('Unexpected trailing tokens')
 function verify(e:Expr,d:number){if(d>16)throw new Error('AST depth limit');if(e.kind==='unary')verify(e.arg,d+1);if(e.kind==='binary'){verify(e.left,d+1);verify(e.right,d+1)}if(e.kind==='call')e.args.forEach(a=>verify(a,d+1))}
 verify(expr,1);return expr
}
export function dependencies(expr:Expr):string[]{
 const set=new Set<string>();function visit(e:Expr){if(e.kind==='var')set.add(e.id);else if(e.kind==='unary')visit(e.arg);else if(e.kind==='binary'){visit(e.left);visit(e.right)}else if(e.kind==='call')e.args.forEach(visit)}visit(expr);return [...set]
}
export type Value={ok:true;value:number}|{ok:false;reason:string}
export type Budget={remaining:number}
function finite(n:number):Value{return Number.isFinite(n)?{ok:true,value:n}:{ok:false,reason:'Non-finite result or domain error'}}
export function evaluateExpression(e:Expr,scope:ReadonlyMap<string,Value>,budget:Budget):Value{
 if(budget.remaining<=0){budget.remaining=0;return{ok:false,reason:'Evaluation budget exceeded'}}
 budget.remaining--
 if(e.kind==='number')return finite(e.value)
 if(e.kind==='var')return scope.get(e.id)??{ok:false,reason:'Unknown variable '+e.id}
 if(e.kind==='unary'){const a=evaluateExpression(e.arg,scope,budget);return a.ok?finite(e.op==='-'?-a.value:a.value):a}
 if(e.kind==='call'){const f=funcs[e.name];if(!f)return{ok:false,reason:'Unknown function '+e.name};const a:number[]=[];for(const arg of e.args){const r=evaluateExpression(arg,scope,budget);if(!r.ok)return r;a.push(r.value)}return finite(f.run(a))}
 const a=evaluateExpression(e.left,scope,budget);if(!a.ok)return a;const b=evaluateExpression(e.right,scope,budget);if(!b.ok)return b
 if(e.op==='/'&&b.value===0)return{ok:false,reason:'Division by zero'}
 return finite(e.op==='+'?a.value+b.value:e.op==='-'?a.value-b.value:e.op==='*'?a.value*b.value:e.op==='/'?a.value/b.value:Math.pow(a.value,b.value))
}
export function compileExpressions(parameters:readonly string[],computed:Record<string,string>){
 const programs=new Map(Object.entries(computed).map(([id,s])=>[id,parseExpression(s)])),params=new Set(parameters),active=new Set<string>(),done=new Set<string>(),order:string[]=[]
 for(const id of programs.keys())if(params.has(id))throw new Error('Duplicate identifier: '+id)
 function visit(id:string){if(done.has(id)||params.has(id))return;if(active.has(id))throw new Error('Cyclic dependency: '+id);const ast=programs.get(id);if(!ast)throw new Error('Unknown variable: '+id);active.add(id);dependencies(ast).forEach(visit);active.delete(id);done.add(id);order.push(id)}
 programs.forEach((_,id)=>visit(id));return{programs,order}
}
export type Program=ReturnType<typeof compileExpressions>
