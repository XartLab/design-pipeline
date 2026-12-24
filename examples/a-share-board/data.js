// 全部是编的示例数据；股票名是题材加代号
const N=23,X=30,rnd=(s=>()=>(s=s*16807%2147483647)/2147483647)(77),$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const gs=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.28318*rnd()),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mk=(a,b,n,p,w)=>Array.from({length:n},(_,i)=>i&&i<n-1?a+(b-a)*(i/(n-1))**p+(rnd()-.5)*w:i?b:a);
// 名称、全天到此刻的成交（亿）、平均涨幅、涨停数、资金进出（亿）；成交合计 4,386 亿
const T=[["机器人",612,2.6,9,18.4],["液冷",548,2.4,7,12.1],["创新药",301,1.5,5,5.2],["低空经济",187,1.2,4,2.6],["黄金",96,-1.4,2,-3.1],["半导体",702,1.3,4,9.7],["固态电池",264,1,4,4.4],["消费电子",418,-1.1,3,-6.8],["军工",153,.4,2,1.2],["煤炭",88,-1.6,1,-4.5],["银行",240,-.4,0,-2.2],["证券",210,.6,0,1.9],["汽车",190,.3,0,.8],["白酒",160,-1.3,0,-3.9],["电力",120,-.3,0,-.6],["地产",97,-2.1,0,-2.7]],HOT=10;
if(T.reduce((a,t)=>a+t[1],0)!==4386)throw Error("turnover");
const plan=[];{const c=T.map(()=>0),fix=[1,0,1,3,0,2,1,3,0,2,1,0,5,0,2,1,3,6,1,2,0,6,4,0,3,7,0,2,5,6,0,8,1,5,0,4,7,9,6,7,8,5];for(const t of fix)if(c[t]<T[t][3]){c[t]++;plan.push(t)}T.forEach((w,i)=>{while(c[i]<w[3]){c[i]++;plan.push(i)}})}
const per=[5,4,3,2,3,1,2,1,2,3,1,0,2,1,3,1,0,2,1,2,1,0,1],boards=[5,3,2,3,2,2,2,2],kn=T.map(()=>0),ev=[];{let j=0;per.forEach((n,m)=>{while(n--){const t=plan[j];ev.push({m,t,b:boards[j]||1,n:T[t][0]+"甲乙丙丁戊己庚辛壬癸"[kn[t]++],q:.4+rnd()*5.6});j++}})}
if(ev.length!==41)throw Error("seals "+ev.length);
const bt=[0,2,5,1,7,3,6,0,5];[4,9,12,15,16,18,19,20,21].forEach((m,i)=>ev.push({m,t:bt[i],b:1,x:1,n:T[bt[i]][0]+"子丑寅卯辰巳午未申"[i]}));
const seals=ev.filter(e=>!e.x),brk=ev.filter(e=>e.x),upto=(a,m)=>a.filter(e=>e.m<=m);
const S=[{k:"涨停",t:Array.from({length:N},(_,m)=>upto(seals,m).length),u:Array.from({length:X+1},(_,m)=>1+25*(m/22)**.62),lo:0,hi:44,f:v=>Math.round(v)+" 家",d:v=>Math.abs(Math.round(v))+" 家"},
 {k:"每 100 只里在涨的",t:mk(45,58.1,N,.6,2),u:mk(48,49.5,X+1,1,1),lo:42,hi:60,f:v=>v.toFixed(0)+" 只",d:v=>Math.abs(v).toFixed(0)+" 只"},
 {k:"成交额",t:mk(190,4386,N,.84,0),u:Array.from({length:X+1},(_,m)=>260+3630*(m/22)**.72),lo:0,hi:5100,f:v=>Math.round(v).toLocaleString("en-US")+" 亿",d:v=>Math.abs(Math.round(v)).toLocaleString("en-US")+" 亿"}];
const idx=[["上证",.62],["深成指",.97],["创业板",1.18],["科创 50",1.45],["中证 2000",.94],["北证 50",-.31]].map(a=>[a[0],mk(a[1]*.1-.12,a[1],N,.8,.22)]);
const prev=mk(-.4,2.3,N,.5,.3),fall=mk(9,3,N,.7,0);
const at=i=>{i+=570;return String(i/60|0).padStart(2,"0")+":"+String(i%60).padStart(2,"0")},pc=v=>(v>0?"+":"")+v.toFixed(2)+"%";
// 个股：涨停和炸板的按事件走，其余围绕题材平均涨幅
const stocks=T.map((t,ti)=>{const e=ev.filter(q=>q.t===ti),n=Math.max(e.length+3,5+Math.round(t[1]/75)),a=Array.from({length:n},(_,i)=>{const q=e[i],w=q?.5+rnd()*1.1:.35+rnd()**2*3.2;return{e:q,n:q?q.n:t[0]+"ABCDEFGHIJKLMNOP"[i-e.length],w,f:q?0:clamp(t[2]*.7+gs()*1.5,-7,8.5),j:rnd()*6}});const z=a.reduce((s,q)=>s+q.w,0);a.forEach(q=>q.v=q.w/z*t[1]);return a.sort((p,q)=>q.v-p.v)});
const chg=(s,m)=>{const q=s.e;if(!q)return s.f*(m/22)**.55+Math.sin(m*.7+s.j)*.25;if(m>=q.m)return q.x?Math.max(4.5,10-(m-q.m)*1.4):10;return 2.5+6*(m/Math.max(1,q.m))};
function squarify(items,x,y,w,h){const out=[],tot=items.reduce((a,i)=>a+i.v,0);let k=w*h/tot,r=[...items];const worst=(row,l)=>{const s=row.reduce((a,i)=>a+i.v*k,0),mx=row[0].v*k,mn=row[row.length-1].v*k;return Math.max(l*l*mx/(s*s),s*s/(l*l*mn))};while(r.length){const l=Math.min(w,h);let row=[r[0]],i=1;while(i<r.length&&worst([...row,r[i]],l)<=worst(row,l))row.push(r[i++]);const s=row.reduce((a,q)=>a+q.v*k,0),d=s/l;let o=0;for(const q of row){const z=q.v*k/d;out.push(w>=h?{q,x,y:y+o,w:d,h:z}:{q,x:x+o,y,w:z,h:d});o+=z}if(w>=h){x+=d;w-=d}else{y+=d;h-=d}r=r.slice(row.length)}return out}
