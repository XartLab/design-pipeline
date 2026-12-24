const L0=(a,b,p)=>a+(b-a)*p,at0=(a,f)=>{f=clamp(f,0,a.length-1);const i=Math.min(a.length-2,f|0);return L0(a[i],a[i+1],f-i)},body=document.body,LAST=N-1;
// ---- 弹簧：阻尼 + 响应时间；随时可改目标，位置和速度都接着走 ----
const all=[];let calm=false;
class Sp{constructor(v,o={}){this.x=this.t=v;this.v=0;this.r=o.r||.36;this.d=o.d||1;this.e=o.e||.004;this.base=[this.r,this.d];all.push(this)}
 to(t,v,r,d){this.t=t;this.r=r||this.base[0];this.d=d||this.base[1];if(v!==undefined)this.v=v;if(calm){this.x=t;this.v=0}wake()}
 set(x){this.x=this.t=x;this.v=0}get on(){return this.x!==this.t||this.v!==0}
 step(dt){if(!this.on)return;const w=6.28318/this.r,k=w*w,c=2*this.d*w;let n=Math.ceil(dt*240);const h=dt/n;while(n--){this.v+=(k*(this.t-this.x)-c*this.v)*h;this.x+=this.v*h}if(Math.abs(this.t-this.x)<this.e&&Math.abs(this.v)<this.e*12){this.x=this.t;this.v=0}}}
// ---- 三种风格：全部是数值，切换时从当前颜色和圆角接着变 ----
const LOOK={石墨:{bg:"#242424",panel:"#080808",ink:"#ffffff",ink2:"#cdcdcd",ink3:"#a0a0a0",grid:"#262626",up:"#f2607c",dn:"#5fae8c",am:"#eebd30",t0:"#242424",tu:"#a92c47",td:"#23704f",lim:"#f2607c",limInk:"#000000",tInk:"#ffffff",seg:"#1c1c1c",thumb:"#3a3a3a",pop:"#2b2b2b",g:1,r:0,tr:2,tg:1.5},
明亮:{bg:"#e9ebef",panel:"#ffffff",ink:"#14171c",ink2:"#3b414a",ink3:"#5f6772",grid:"#e3e6ea",up:"#c9233f",dn:"#127346",am:"#b86e00",t0:"#eceef1",tu:"#f2a5b1",td:"#8fcfae",lim:"#cc2742",limInk:"#ffffff",tInk:"#14171c",seg:"#eceef1",thumb:"#ffffff",pop:"#ffffff",g:10,r:12,tr:4,tg:2},
圆润:{bg:"#000000",panel:"#1c1c1e",ink:"#ffffff",ink2:"#d6d6da",ink3:"#a5a5ab",grid:"#38383b",up:"#ff6b70",dn:"#3ad07a",am:"#ffd21f",t0:"#323235",tu:"#a8333d",td:"#1f7447",lim:"#ff6b70",limInk:"#000000",tInk:"#ffffff",seg:"#303033",thumb:"#636368",pop:"#3a3a3d",g:10,r:24,tr:8,tg:3.5}};
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)),rgb=c=>`rgb(${c.map(v=>Math.round(clamp(v,0,255))).join()})`,mixc=(a,b,p)=>a.map((v,i)=>v+(b[i]-v)*p);
for(const k in LOOK)for(const q in LOOK[k])if(typeof LOOK[k][q]==="string")LOOK[k][q]=hex(LOOK[k][q]);
let look="石墨",P={...LOOK.石墨},from=P;const lookP=new Sp(1,{r:.5});
function setLook(k){if(k===look)return;from={...P};look=k;lookP.set(0);lookP.to(1)}
function blend(){const b=LOOK[look],p=lookP.x;P={};for(const k in b)P[k]=Array.isArray(b[k])?mixc(from[k],b[k],p):Math.max(0,L0(from[k],b[k],p));for(const k in P)body.parentNode.style.setProperty("--"+k,Array.isArray(P[k])?rgb(P[k]):P[k]);body.parentNode.style.setProperty("--upw",`rgba(${P.up.map(Math.round)},.14)`);body.parentNode.style.setProperty("--dnw",`rgba(${P.dn.map(Math.round)},.14)`)}
// ---- 画布 ----
const F='"Segoe UI Variable Text","Segoe UI","Noto Sans SC","PingFang SC","Microsoft YaHei UI",sans-serif',cv={};let zoomK=1;
function mkc(id,w,h){const e=$("#"+id),c=e.getContext("2d");cv[id]={e,c,w,h};e.style.width=w+"px";e.style.height=h+"px"}
function fit(){const bar=document.documentElement.dataset.mode==="half"?38:0;zoomK=Math.min(1.8,innerWidth/1440,innerHeight/(900+bar));body.style.marginTop=bar+"px";body.style.zoom=zoomK;const s=zoomK*devicePixelRatio;for(const k in cv){const q=cv[k];q.s=s;q.e.width=Math.round(q.w*s);q.e.height=Math.round(q.h*s)}wake()}
const begin=id=>{const q=cv[id],c=q.c;c.setTransform(q.s,0,0,q.s,0,0);c.globalAlpha=1;c.clearRect(0,0,q.w,q.h);return c};
const txt=(c,s,x,y,col,size=11,w=400,al="left")=>{c.font=`${w} ${size}px ${F}`;c.textAlign=al;c.fillStyle=col;c.fillText(s,x,y)};
const rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,Math.max(0,w),Math.max(0,h),Math.max(0,Math.min(r,w/2,h/2)))};
// ---- 分段开关 ----
const segs=[];function seg(id,names,cur,fn){const e=$(id);e.innerHTML="<i></i>"+names.map(n=>`<button role="radio" aria-checked="${n===cur}">${n}</button>`).join("");const b=[...e.querySelectorAll("button")],th=e.querySelector("i"),x=new Sp(0,{r:.32,e:.05}),w=new Sp(0,{r:.32,e:.05}),o={draw(){th.style.width=w.x+"px";th.style.transform=`translateX(${x.x}px)`},pick(i,now){b.forEach((q,k)=>q.setAttribute("aria-checked",k===i));const l=b[i].offsetLeft,ww=b[i].offsetWidth;now?(x.set(l),w.set(ww)):(x.to(l),w.to(ww))},fix(){o.pick(Math.max(0,b.findIndex(q=>q.getAttribute("aria-checked")==="true")),true);o.draw()}};b.forEach((q,i)=>q.onclick=()=>{o.pick(i);fn(names[i])});e.onkeydown=k=>{const d={ArrowLeft:-1,ArrowRight:1}[k.key];if(d){k.preventDefault();const i=clamp(b.indexOf(document.activeElement)+d,0,b.length-1);b[i].focus();b[i].click()}};segs.push(o);o.pick(names.indexOf(cur),true);const ro=new ResizeObserver(()=>o.fix());b.forEach(q=>ro.observe(q))}
