export function stepDecimals(step:number){
 const text=String(step).toLowerCase()
 const [mantissa,exponent]=text.split('e')
 const fraction=mantissa.split('.')[1]?.length??0
 const exp=exponent?Number(exponent):0
 return Math.max(0,fraction-exp)
}
export function gridValue(min:number,step:number,index:number){
 const value=min+index*step
 const decimals=stepDecimals(step)
 return decimals<=100?Number(value.toFixed(decimals)):value
}
