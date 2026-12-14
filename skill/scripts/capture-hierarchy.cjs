"use strict";
const {pathToFileURL} = require("node:url");
const {resolvePuppeteer} = require("./film-capture-core.cjs");

function measure(spec, trial) {
  const metrics={}, issues=[], fixes=[];
  const nodes = new Set();
  for (const role of ["title","detail","primary","secondary"]) {
    const el=document.querySelector(spec[role]);
    if (!el || nodes.has(el) || !el.checkVisibility({opacityProperty:true,visibilityProperty:true}) || !el.getClientRects().length) {
      issues.push([role,"Select a distinct visible element for "+role]);
      continue;
    }
    nodes.add(el);
    const style=getComputedStyle(el);
    const box=el.getBoundingClientRect();
    if (box.width<=0 || box.height<=0 || box.left < -1 || box.right>innerWidth+1)
      issues.push([role,"Fix width or clipping of "+role]);
    metrics[role]={size:parseFloat(style.fontSize),weight:parseFloat(style.fontWeight),
      color:style.color,background:style.backgroundColor,border:style.border,shadow:style.boxShadow,
      width:Math.round(box.width),height:Math.round(box.height)};
  }
  function compare(a,b,action) {
    const x=metrics[a],y=metrics[b];
    if (!x || !y) return;
    if (action && ["background","border","shadow","color"].some(k=>x[k]!==y[k])) return;
    if (x.size>y.size || x.weight>y.weight) return;
    const el=document.querySelector(spec[a]);
    const weight=Math.max(600,y.weight+100);
    const css=weight<=900 ? ["font-weight",String(weight)] : ["font-size",(y.size+2)+"px"];
    if (trial) el.style.setProperty(...css,"important");
    fixes.push(spec[a]+" { "+css[0]+": "+css[1]+"; }");
    issues.push([a,"Increase emphasis of "+a+" relative to "+b+" using a matching design token."]);
  }
  compare("title","detail",false);
  compare("primary","secondary",true);
  return {metrics,issues,fixes};
}

// Collect geometry before any temporary emphasis edits.
function geometry(spec) {
  const rect=role=>document.querySelector(spec[role])?.getBoundingClientRect();
  const a=rect("primary"), b=rect("secondary"), title=rect("title"), detail=rect("detail");
  const overflow=Math.max(0,document.documentElement.scrollWidth-innerWidth);
  const tables=[...document.querySelectorAll("table")].filter(t=>t.offsetWidth>0);
  const wide=tables.filter(t=>t.scrollWidth>innerWidth).length;
  const notes=[];
  if (wide) notes.push("Compare a compact row with expandable details against a contained scroll area. Preserve column labels and actions.");
  if(title && detail && Math.abs(title.left-detail.left)>1 && Math.abs(title.left-detail.left)<=6)
    notes.push("Check title/detail start alignment against the spacing grid.");
  let actions="unavailable", centerDelta=null;
  if(a && b && a.width && b.width) {
    actions=Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)?"row":"stack";
    if(actions==="row") {
      centerDelta=Math.abs(a.top+a.height/2-b.top-b.height/2);
      if(centerDelta>2) notes.push("Check action row centering and baseline alignment.");
    }
    if(Math.min(a.width,b.width,a.height,b.height)<24) notes.push("Review small action hit areas and adjacent spacing.");
  }
  return {overflow,wideTables:wide,actions,centerDelta,notes};
}

function appearance(selector) {
  const el=document.querySelector(selector);
  if(!el || !el.getClientRects().length) return null;
  const s=getComputedStyle(el);
  const keys=["color","backgroundColor","borderColor","boxShadow","opacity","transform","outline","filter","textDecoration"];
  return {styles:Object.fromEntries(keys.map(k=>[k,s[k]])),transition:s.transitionDuration,animation:s.animationDuration};
}

async function feedback(page,selector) {
  const rest=await page.evaluate(appearance,selector);
  if(!rest) return {status:"unavailable"};
  try {
    await page.hover(selector);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const hover=await page.evaluate(appearance,selector);
    if(!hover) return {status:"unavailable"};
    const changes=Object.keys(rest.styles).filter(k=>rest.styles[k]!==hover.styles[k]);
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    const reduced=await page.evaluate(appearance,selector);
    return {status:changes.length?"observed":"review",changes,transition:hover.transition,
      reducedTransition:reduced?.transition,animation:hover.animation,reducedAnimation:reduced?.animation,
      note:changes.length?"Check timing against the motion receipt.":"Check feedback on the control or its children."};
  } catch(e) {return {status:"unavailable",reason:e.message};}
}

async function run() {
  const [input,chrome,modulePath]=process.argv.slice(2);
  const spec=JSON.parse(input);
  const executablePath=require("./browser-locate.cjs").resolveBrowser(chrome || undefined);
  const browser=await resolvePuppeteer(process.cwd(),modulePath||undefined).launch({headless:true,executablePath});
  const views=[],findings=[];
  try {
    for(const width of [390,768,1440]) {
      const page=await browser.newPage();
      await page.setViewport({width,height:900});
      await page.setRequestInterception(true);
      page.on("request",r=> /^(file|data|blob):/.test(r.url()) ? r.continue() : r.abort());
      await page.goto(pathToFileURL(spec.html).href,{waitUntil:"load",timeout:12000});
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      const before=await page.evaluate(measure,spec,false);
      const layout=await page.evaluate(geometry,spec);
      const view={width,before,layout};
      if(layout.overflow>1) findings.push({code:"ui-overflow",severity:"error",
        message:width+"px: page exceeds viewport by "+layout.overflow+"px",
        fix:"Inspect fixed widths and grid minima. Keep intentional horizontal scrolling inside the component."});
      if(before.fixes.length && !spec.locked) {
        await page.evaluate(measure,spec,true);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        view.trial=await page.evaluate(measure,spec,false);
        const after=await page.evaluate(geometry,spec);
        if(!view.trial.issues.length && after.overflow<=layout.overflow && after.actions===layout.actions) view.suggested=before.fixes;
        await page.reload({waitUntil:"load",timeout:12000});
        await page.evaluate(()=>document.fonts.ready.then(()=>true));
      }
      for(const [role,fix] of before.issues)
        findings.push({code:"ui-"+role,severity:"error",message:width+"px: "+role,fix:spec.locked?"Check the reference and selector mapping before changing the replica.":fix});
      view.feedback=await feedback(page,spec.primary);
      views.push(view);
      await page.close();
    }
    return {status:findings.length?"failed":"passed",findings,views};
  } finally {await browser.close();}
}
run().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1;});
