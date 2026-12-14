"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {spawnSync}=require("node:child_process");
const test=require("node:test");
test("UI layout paths and responsive browser evidence",t=>{
const cwd=fs.mkdtempSync(path.join(__dirname,"../node_modules/ui-test-"));
const write=(name,value)=>fs.writeFileSync(path.join(cwd,name),value);
function cli(args,code=0){
  const r=spawnSync(process.execPath,[path.join(__dirname,"../skill/scripts/designer-pipeline.cjs"),...args.split(" "),"--json"],{cwd,encoding:"utf8",windowsHide:true});
  assert.equal(r.status,code,r.stderr+r.stdout.slice(0,240));
  return JSON.parse(r.stdout);
}
const first={grouping:"inline",steps:["invite","send"],tradeoff:"fast"};
const spec={target:"html",goal:"invite",paths:[first,first],selected:0,reason:"fast",title:"h1",detail:"p",primary:"#send",secondary:"#cancel",assets:["site.css"]};
const save=()=>write("ui-layout.json",JSON.stringify(spec));
save();
assert.match(cli("verify ui",1).error.message,/Repeated/);
spec.paths[1]={grouping:"review",steps:["invite","review","send"],tradeoff:"extra step"};
save();
try { require("../skill/scripts/browser-locate.cjs").resolveBrowser(); } catch { return t.skip("Chrome unavailable"); }
write("index.html",'<link rel="stylesheet" href="site.css"><h1>Invite</h1><p>Email</p><button id="send">Send</button><button id="cancel">Cancel</button>');
write("site.css","h1{font:inherit}");
const bad=cli("verify ui",2);
assert.deepEqual(bad.views.map(v=>v.width),[390,768,1440]);
for(const v of bad.views) assert.equal(v.suggested.length,2);

write("site.css","h1{font:inherit}"+bad.views[0].suggested.join("\n"));
assert.equal(cli("verify ui").status,"passed");
spec.goal="Review a data table";
spec.componentStates="states.json";
save();
write("states.json",JSON.stringify({schema:"design-pipeline.component-state-matrix.v1",id:"test",entries:[
  {component:"Button",variant:"default",states:["hover","focus","pressed","disabled","loading","empty","error"],
   inputs:["keyboard","touch"],viewports:["mobile","desktop"],reducedMotion:"instant",evidence:["sample.txt"]}
]}));
assert.match(cli("verify ui",1).error.message,/dangling evidence/);
write("sample.txt","synthetic fixture");
write("site.css","body{min-width:600px}#send{font-weight:bold;transition:transform .2s}#send:hover{background:red}@media(prefers-reduced-motion:reduce){#send{transition:none}}");
const report=cli("verify ui",2);
assert.equal(report.modules.states,"passed");
assert.ok(report.modules.components.capabilities.includes("data-table"));
assert.ok(report.findings.some(f=>f.code==="ui-overflow"));
assert.equal(report.views[2].layout.overflow,0);
assert.equal(report.views[2].feedback.status,"observed");
assert.equal(report.views[2].feedback.reducedTransition,"0s");
spec.motionReceipt="motion.json";
save();
write("motion.json","{}");
assert.match(cli("verify ui",1).error.message,/motion evidence/);
});
