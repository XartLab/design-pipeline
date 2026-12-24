const erf=z=>{const t=1/(1+.3275911*Math.abs(z)),r=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-z*z);return z<0?-r:r},cdf=(v,u)=>.5*(1+erf((v-u)/3.1/Math.SQRT2)),mu=p=>{let a=-6,b=6;for(let i=0;i<30;i++){const c=(a+b)/2;1-cdf(0,c)<p?a=c:b=c}return a};
const ed=[99,7,5,3,1,0,-1,-3,-5,-7,-99],bl=["涨 7+","5~7","3~5","1~3","0~1","0~1","1~3","3~5","5~7","跌 7+"];
const WS=1016,HS=640,WR=400,HR=718;mkc("stage",WS,HS);mkc("strip",1040,118);mkc("top",400,88);mkc("rail",WR,HR);
// ---- 每只股票补上各种看法要用的数（全部编的） ----
const flat=stocks.flat(),fin=s=>chg(s,LAST),nameW={};stocks.forEach((a,t)=>a.forEach(s=>{s.t=t;s.sfx=s.n.slice(T[t][0].length);s.sn=({消费电子:"消电"}[T[t][0]]||T[t][0].slice(0,2))+s.sfx}));
stocks.forEach((a,t)=>{a.forEach(s=>s.fl=(fin(s)*.16+gs()*.35)*Math.sqrt(s.v)/3);const d=(T[t][4]-a.reduce((x,s)=>x+s.fl,0))/a.length;a.forEach(s=>s.fl+=d)});
// 昨天龙虎榜的净买额，和今天的涨跌、资金没有关系
flat.forEach((s,i)=>{const v=Math.sin(i*91.7+s.t*37.3)*43758.5453;s.db=-1.2+(v-Math.floor(v))*4.8});
const turn=(s,f)=>s.v*at0(S[2].t,f)/4386;
flat.forEach(s=>{const e=s.e;s.au=clamp(e?(e.b>1?4+rnd()*5.6:rnd()*5.5-.4):s.f*.45+gs()*1.3,-6,9.8);s.hot=30+rnd()*34+(e?(e.b-1)*14:0);s.y=e&&!e.x&&e.b>1?e.b-1:0});
{const free=flat.filter(s=>!s.e||s.e.x),pick=[3,3,2,2,1,1,1,1,1,1,1];pick.forEach((y,i)=>free[(i*7+3)%free.length].y=y);if(flat.filter(s=>s.y).length!==19)throw Error("昨天涨停 "+flat.filter(s=>s.y).length)}
for(let m=0;m<N;m++){const a=flat.filter(s=>s.y);prev[m]=a.reduce((x,s)=>x+chg(s,m),0)/a.length}
const flow=(s,f)=>s.fl*(f/22)**.9*(1+.22*Math.sin(f*.45+s.j)),speed=(s,f)=>f<1?0:chg(s,f)-chg(s,Math.max(0,f-5)),heat=(s,f)=>{const e=s.e;return s.hot+Math.sin(f*.33+s.j*2)*9+Math.max(-10,Math.min(10,chg(s,f)))*1.6+(e&&f>=e.m?22*Math.exp(-(f-e.m)/9):0)},isUp=(s,f)=>s.e&&!s.e.x&&f>=s.e.m,isBrk=(s,f)=>s.e&&s.e.x&&f>=s.e.m;
// 题材按成交加权的涨幅
const thChg=(t,f)=>stocks[t].reduce((a,s)=>a+chg(s,f)*s.v,0)/stocks[t].reduce((a,s)=>a+s.v,0);
const by=(fn,f)=>[...flat].sort((a,b)=>fn(b,f)-fn(a,f)),yi=v=>(v>0?"+":"")+v.toFixed(1)+" 亿",p1=v=>(v>0?"+":"")+v.toFixed(1)+"%",thFlow=(t,f)=>stocks[t].reduce((a,s)=>a+flow(s,f),0),thUp=(t,f)=>stocks[t].filter(s=>isUp(s,f)).length;
