export type ModelFixtureName='elasticity'|'bottleneck'|'rareAccident'|'distribution'|'profitability'|'compoundInterest'

export const fixtureAlt:Record<ModelFixtureName,string>={
 elasticity:'価格を変えたときの需要量と売上高',
 bottleneck:'各工程の能力と需要から決まるスループット',
 rareAccident:'事故率と目標検出率から求める必要試験回数',
 distribution:'所得を食費・住居費・その他に分ける分配',
 profitability:'固定費・単価・変動費から求める損益分岐点',
 compoundInterest:'元本・年利・年数から求める複利運用',
}

export const modelFixtures={
 elasticity:{
  title:'需要の価格弾力性',
  caption:'弾力性一定の仮想モデル。基準価格10に対し、需要量が価格比の -e 乗で変化すると仮定。',
  parameters:[
   {id:'price',label:'価格',default:10,min:1,max:20,step:1,unit:'円'},
   {id:'baseQuantity',label:'基準需要量',default:100,min:10,max:200,step:10,unit:'個'},
   {id:'elasticity',label:'価格弾力性',default:1.5,min:0.5,max:3,step:0.5},
  ],
  computed:{demand:'baseQuantity * (price / 10) ^ (0 - elasticity)',revenue:'price * demand'},
  outputs:[
   {type:'metric',label:'売上高',value:'revenue',format:{decimals:0,suffix:'円'}},
   {type:'table',columns:['価格','需要量','売上高'],rows:[{label:'現在',values:['price','demand','revenue']}]},
   {type:'curve',parameter:'price',series:[{label:'需要量',value:'demand'}],samples:11,domain:[1,20],unit:'個'},
  ],
 },
 bottleneck:{
  title:'工程のボトルネック',
  caption:'各工程の時間あたり能力と需要の最小値が全体のスループットになる。',
  parameters:[
   {id:'machining',label:'加工',default:120,min:40,max:200,step:10,unit:'件/時'},
   {id:'assembly',label:'組立',default:80,min:40,max:200,step:10,unit:'件/時'},
   {id:'inspection',label:'検査',default:100,min:40,max:200,step:10,unit:'件/時'},
   {id:'demand',label:'需要',default:90,min:0,max:200,step:10,unit:'件/時'},
  ],
  computed:{throughput:'min(machining, assembly, inspection, demand)'},
  outputs:[
   {type:'bar',values:['machining','assembly','inspection','demand'],labels:['加工','組立','検査','需要'],unit:'件/時',domain:[0,200]},
   {type:'metric',label:'スループット',value:'throughput',format:{decimals:0,suffix:'件/時'}},
  ],
 },
 rareAccident:{
  title:'希少事故の試験回数',
  caption:'独立試行で事故率 p が一定という仮定。n回中1回以上起こる確率 1-(1-p)^n を目標に近づける最小回数。',
  parameters:[
   {id:'accidentRate',label:'1回あたり事故率',default:0.01,min:0.001,max:0.05,step:0.001},
   {id:'target',label:'目標検出率',default:0.95,min:0.5,max:0.99,step:0.01},
  ],
  computed:{trials:'ceil(log(1 - target) / log(1 - accidentRate))',achieved:'1 - (1 - accidentRate) ^ trials'},
  outputs:[
   {type:'metric',label:'必要試験回数',value:'trials',format:{decimals:0,suffix:'回'}},
   {type:'metric',label:'達成確率',value:'achieved',format:{decimals:2,percent:true}},
   {type:'table',columns:['事故率','目標','必要回数','達成確率'],rows:[{label:'現在',values:['accidentRate','target','trials','achieved']}]},
  ],
 },
 distribution:{
  title:'収入の分配',
  caption:'説明用の仮想予算。合計を食費・住居費・その他に分ける。',
  parameters:[
   {id:'income',label:'可処分所得',default:1000,min:0,max:2000,step:100,unit:'円'},
   {id:'foodRate',label:'食費の割合',default:30,min:0,max:100,step:5,unit:'%'},
   {id:'housingRate',label:'住居費の割合',default:30,min:0,max:100,step:5,unit:'%'},
  ],
  computed:{food:'income * foodRate / 100',housing:'income * housingRate / 100',other:'income - food - housing'},
  outputs:[
   {type:'stackedBar',values:['food','housing','other'],labels:['食費','住居費','その他'],unit:'円',normalize:true},
   {type:'metric',label:'その他',value:'other',format:{decimals:0,suffix:'円'}},
  ],
 },
 profitability:{
  title:'採算と損益分岐点',
  caption:'単価・変動費・固定費からの仮想採算。需要が販売量に等しいと仮定。',
  parameters:[
   {id:'fixedCost',label:'固定費',default:1000,min:0,max:5000,step:100,unit:'円'},
   {id:'unitPrice',label:'販売単価',default:50,min:10,max:100,step:5,unit:'円'},
   {id:'variableCost',label:'変動費',default:30,min:0,max:80,step:5,unit:'円'},
   {id:'volume',label:'販売量',default:100,min:0,max:500,step:10,unit:'個'},
  ],
  computed:{revenue:'unitPrice * volume',variableTotal:'variableCost * volume',contribution:'unitPrice - variableCost',breakEven:'ceil(fixedCost / contribution)',profit:'revenue - variableTotal - fixedCost'},
  outputs:[
   {type:'metric',label:'損益分岐点',value:'breakEven',format:{decimals:0,suffix:'個'}},
   {type:'metric',label:'利益',value:'profit',format:{decimals:0,suffix:'円'}},
   {type:'table',columns:['売上高','変動費','固定費','利益'],rows:[{label:'現在',values:['revenue','variableTotal','fixedCost','profit']}]},
   {type:'bar',values:['revenue','variableTotal','fixedCost','profit'],labels:['売上高','変動費','固定費','利益'],unit:'円',domain:[0,6000]},
   {type:'curve',parameter:'volume',series:[{label:'利益',value:'profit'}],samples:11,domain:[0,500],unit:'円'},
  ],
 },
 compoundInterest:{
  title:'複利運用',
  caption:'年1回複利。追加拠出・税金・手数料を無視した仮想計算。',
  parameters:[
   {id:'principal',label:'元本',default:1000,min:100,max:10000,step:100,unit:'円'},
   {id:'annualRate',label:'年利',default:5,min:1,max:10,step:0.5,unit:'%'},
   {id:'years',label:'年数',default:10,min:1,max:30,step:1,unit:'年'},
  ],
  computed:{growth:'principal * (1 + annualRate / 100) ^ years',interest:'growth - principal'},
  outputs:[
   {type:'metric',label:'元利合計',value:'growth',format:{decimals:0,suffix:'円'}},
   {type:'metric',label:'利息',value:'interest',format:{decimals:0,suffix:'円'}},
   {type:'table',columns:['元本','年利','年数','元利合計'],rows:[{label:'現在',values:['principal','annualRate','years','growth']}]},
   {type:'curve',parameter:'years',series:[{label:'元利合計',value:'growth'}],samples:30,domain:[1,30],unit:'円'},
  ],
 },
} satisfies Record<ModelFixtureName,unknown>

export const expectedDefaults:Record<ModelFixtureName,Record<string,number>>={
 elasticity:{demand:100,revenue:1000},
 bottleneck:{throughput:80},
 rareAccident:{trials:299,achieved:0.9504637433623376},
 distribution:{food:300,housing:300,other:400},
 profitability:{contribution:20,breakEven:50,revenue:5000,variableTotal:3000,profit:1000},
 compoundInterest:{growth:1628.8946267774422,interest:628.8946267774422},
}
