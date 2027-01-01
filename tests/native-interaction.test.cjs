"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { discoverNative, runNative, nativePreflight } = require("../skill/scripts/interaction/native.cjs");
const { discover, compare } = require("../skill/scripts/interaction/semantic.cjs");
const cli = path.resolve(__dirname, "../skill/scripts/capture-interaction.cjs");

const check = market => "Recovery (sim) " + market + " [1]";
// Native auto spawns node_modules/.bin/<runner> directly, which native.cjs refuses on win32.
const direct = { skip: process.platform === "win32" && "native auto is unsupported on win32: no directly executable runner; use a reviewed adapter" };
function fixture(t, kind = "vite-plus") {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dp-native-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = "recover.test.js", sourceText = "// simulated recovery fixture\n";
  fs.writeFileSync(path.join(root, file), sourceText);
  const source = createHash("sha256").update(sourceText).digest("hex");
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify({devDependencies: {[kind]: "1.0.0"}}));
  const bin = path.join(root, "node_modules", ".bin");
  fs.mkdirSync(bin, { recursive: true });
  const exe = path.join(bin, kind === "vite-plus" ? "vp" : "vitest");
  // Protocol fixture, not business evidence. The real target runner is separately tested.
  fs.writeFileSync(exe, `#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path');
const args=process.argv.slice(2);
const extra=fs.existsSync('extra-cases.json')?JSON.parse(fs.readFileSync('extra-cases.json','utf8')):[];
const all=['CN','Crypto'].flatMap(m=>['',' negative',' boundary'].map(s=>({market:m,fullName:'Recovery (sim) '+m+' [1]'+s}))).concat(extra);
if(args.includes('list')){const file=path.resolve(args[args.indexOf('list')+1]);console.log(JSON.stringify(all.map(c=>({name:c.fullName.replace('Recovery (sim) ','Recovery (sim) > '),file,projectName:'unit',location:{line:1}}))));process.exit(0)}
const file=path.resolve(args[args.indexOf('run')+1]);
const pattern=new RegExp(args[args.indexOf('--testNamePattern')+1]);
const report=args.find(a=>a.startsWith('--outputFile=')).slice(13);
const mode=fs.existsSync('mode')?fs.readFileSync('mode','utf8'):'ok';
if(process.env.DP_NATIVE_TEST_SECRET)process.exit(9);
const checks=all.filter(c=>pattern.test(c.fullName));
const c=checks[0]; if(checks.length!==1)process.exit(2);
if(mode==='fail')process.exit(1);
const row={fullName:mode==='wrong'?'unrelated':c.fullName,status:'passed'};
fs.writeFileSync(report,JSON.stringify({success:true,numPassedTests:mode==='duplicate'?2:1,numFailedTests:0,testResults:[{name:file,assertionResults:mode==='duplicate'?[row,row]:[row]}]}));
if(mode==='change')fs.appendFileSync(file,'// changed');
if(mode!=='missing')fs.appendFileSync(process.env.DP_NATIVE_TRACE_FILE,JSON.stringify(mode==='bad'?[{kind:'secret',token:'x'}]:[{kind:'before',market:c.market,object:c.market},{kind:'after',market:c.market,object:c.market}])+'\\n');
if(mode==='twice')fs.appendFileSync(process.env.DP_NATIVE_TRACE_FILE,'[]\\n');
`, { mode: 0o755 });
  const base = { basis: "hypothesis", source: "https://example.invalid/product", section: "Recovery", claim: "simulated recovery", scope: "simulation", terms: [["recovery"]] };
  const rules = ["CN", "Crypto"].map(market => ({ ...base, id: market, from: {file, check: check(market), source},
    events: [{kind:"before",market,object:"$id"},{kind:"after",market,object:"$id"}] }));
  rules.push({...base,id:"draft",draft:true,events:[{kind:"before"}]},{...base,id:"unbound",events:[{kind:"before"}]});
  const map = path.join(root, "map.json");
  fs.writeFileSync(map, JSON.stringify({entry: "https://example.invalid", rules}));
  return {root, file, source, map, index: discover(root, map), exe};
}

test("native discovery and machine case binding keep markets and unreviewed rules apart", direct, t => {
  const f = fixture(t);
  const result = discoverNative(f.root, f.index);
  assert.equal(result.kind, "vite-plus");
  assert.equal(result.status, "ready");
  assert.equal(result.rules[0].candidates[0].source, f.source);
  process.env.DP_NATIVE_TEST_SECRET = "not inherited";
  try {
    const suites = runNative(f.root, f.index);
    assert.equal(suites.length, 1);
    assert.equal(suites[0].passed, 2);
    assert.equal(suites[0].generator.source, f.source);
    assert.deepEqual(suites[0].traces.map(t => t.events[0].market), ["CN", "Crypto"]);
    assert.ok(suites[0].traces.every(t => /^[a-f0-9]{64}$/.test(t.reportSha256)));
    assert.deepEqual(compare(f.index, suites, {boundOnly:true}).rows.map(r=>r.status),
      ["observed","observed","unreviewed","unmeasured"]);
  } finally { delete process.env.DP_NATIVE_TEST_SECRET; }
});

test("existing capture CLI discovers and executes a declared Vitest without an adapter", direct, t => {
  const f = fixture(t, "vitest");
  const args = [cli, "--map",f.map,"--isolate",f.root,"--native"];
  const discovery = spawnSync(process.execPath,[...args,"discover"],{encoding:"utf8"});
  assert.equal(discovery.status,0,discovery.stderr);
  const result = JSON.parse(discovery.stdout);
  assert.equal(result.native.kind,"vitest");
  assert.equal(result.status,"candidates");
  const listed=spawnSync(process.execPath,[...args,"discover","--native-file",f.file],{encoding:"utf8"});
  assert.equal(listed.status,0,listed.stderr);
  assert.deepEqual(JSON.parse(listed.stdout).native.cases,["CN","Crypto"].flatMap(market=>[""," negative"," boundary"].map(s=>({file:f.file,source:f.source,check:check(market)+s,project:"unit",line:1,template:false}))));
  const run = spawnSync(process.execPath,[...args,"auto"],{encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  const bound = JSON.parse(run.stdout);
  assert.equal(bound.status,"observed");
  assert.equal(bound.mapping.traces,2);
});

test("runner rejection: missing executable, stale source, failed, wrong, duplicate, missing/invalid projection", direct, t => {
  const f = fixture(t);
  for (const [mode, message] of [
    ["fail",/native case failed/],["wrong",/matching passing/],["duplicate",/matching passing/],
    ["missing",/needs observed events/],["bad",/invalid native scalar/],["twice",/exactly one fresh/],
    ["change",/changed during execution/],
  ]) {
    fs.writeFileSync(path.join(f.root,"mode"),mode);
    assert.throws(()=>runNative(f.root,f.index),message,mode);
  }
  assert.throws(()=>runNative(f.root,f.index),/stale test source/);
  fs.rmSync(f.exe);
  assert.equal(discoverNative(f.root,f.index).status,"missing");
  assert.throws(()=>runNative(f.root,f.index),/Install the repository/);
});

test("native execution refuses a draft binding and a path escape", direct, t => {
  const f = fixture(t);
  const row = f.index.rows[0];
  row.rule.draft=true;
  assert.throws(()=>runNative(f.root,f.index),/draft cannot bind/);
  delete row.rule.draft;
  row.rule.from.file="../outside.test.js";
  assert.throws(()=>runNative(f.root,f.index),/not a native unit test/);
});

test("preflight distinguishes required runner and optional build/browser, and checks exact case", direct, t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.root, "Cargo.toml"), "[package]");
  const result = nativePreflight(f.root, f.index);
  assert.equal(result.status, "ready");
  assert.ok(result.checks.some(c=>c.id === "native-build"));
  assert.ok(result.checks.some(c=>c.id === "browser" && c.status.startsWith("optional-")));
  assert.equal(result.cases.length, 2);
  f.index.rows[0].rule.from.check = "not a listed test";
  assert.equal(nativePreflight(f.root, f.index).status, "blocked");
  fs.rmSync(f.exe);
  const blocked = spawnSync(process.execPath,[cli,"--isolate",f.root,"--native","preflight"],{encoding:"utf8"});
  assert.equal(blocked.status,1);
  assert.equal(JSON.parse(blocked.stdout).error.code,"NATIVE_PREFLIGHT_BLOCKED");
});

test("coverage automatically expands each required market and fails closed on absent cells", direct, t => {
  const f = fixture(t);
  const doc = JSON.parse(fs.readFileSync(f.map, "utf8"));
  doc.acceptance = {markets:["CN","Crypto"], scenarios:["units"]};
  for (const rule of doc.rules.slice(0,2)) rule.acceptance={market:rule.id,scenario:"primary"};
  fs.writeFileSync(f.map,JSON.stringify(doc));
  const index=discover(f.root,f.map);
  const result=compare(index,runNative(f.root,index),{boundOnly:true}).acceptanceCoverage;
  assert.equal(result.status,"incomplete");
  assert.equal(result.cells.length,8);
  assert.equal(result.cells.filter(c=>c.status==="observed").length,2);
  assert.equal(result.cells.filter(c=>c.status==="missing").length,6);
  const run=spawnSync(process.execPath,[cli,"--map",f.map,"--isolate",f.root,"--native","auto"],{encoding:"utf8"});
  assert.equal(run.status,1,run.stderr);
  assert.equal(JSON.parse(run.stdout).error.details.mapping.acceptanceCoverage.status,"incomplete");
  // A market may not be labelled into coverage when its actual constraint differs.
  doc.rules[0].acceptance.market="Crypto";
  fs.writeFileSync(f.map,JSON.stringify(doc));
  assert.throws(()=>discover(f.root,f.map),/matching market observation/);
});

test("all required cells are bound only to fresh machine evidence, never shared market cases", direct, t => {
  const f=fixture(t);
  const doc=JSON.parse(fs.readFileSync(f.map,"utf8"));
  doc.acceptance={markets:["CN","Crypto"]};
  doc.rules=doc.rules.slice(0,2).flatMap(rule=>["primary","negative","boundary"].map(scenario=>({
    ...rule,id:rule.id+"-"+scenario,from:{...rule.from,check:rule.from.check+(scenario==="primary"?"":" "+scenario)},acceptance:{market:rule.id,scenario}
  })));
  fs.writeFileSync(f.map,JSON.stringify(doc));
  const index=discover(f.root,f.map);
  const suites=runNative(f.root,index);
  assert.equal(compare(index,suites,{boundOnly:true}).acceptanceCoverage.status,"observed");
  // Removing machine binding does not promote any cell.
  delete suites[0].traces[0].reportSha256;
  assert.equal(compare(index,suites,{boundOnly:true}).acceptanceCoverage.status,"incomplete");
  index.rows[3].rule.from=index.rows[0].rule.from;
  const shared=compare(index,suites,{boundOnly:true}).acceptanceCoverage;
  assert.ok(shared.cells.some(c=>c.checks.some(x=>x.status==="shared-acceptance-case")));
});

test("preflight checks a bound case beyond discovery's 200 visible candidates", direct, t => {
  const f = fixture(t);
  const extra = Array.from({length:205},(_,i)=>({market:"CN",fullName:"Recovery (sim) CN late "+i}));
  fs.writeFileSync(path.join(f.root,"extra-cases.json"),JSON.stringify(extra));
  f.index.rows[0].rule.from.check=extra.at(-1).fullName;
  const result=discoverNative(f.root,f.index,f.file);
  assert.equal(result.cases.length,200);
  assert.ok(!result.cases.some(c=>c.check===extra.at(-1).fullName));
  assert.equal(result.preflight.status,"ready");
  const suite=runNative(f.root,f.index);
  assert.ok(suite[0].checks.includes(extra.at(-1).fullName));
});

test("five markets expand to 15 distinct native cases without the old 12-case ceiling", direct, t => {
  const f=fixture(t);
  const doc=JSON.parse(fs.readFileSync(f.map,"utf8"));
  const example=doc.rules[0];
  const markets=["M1","M2","M3","M4","M5"];
  doc.acceptance={markets};
  const extra=[];
  doc.rules=markets.flatMap(market=>["primary","negative","boundary"].map(scenario=>{
    const fullName="Recovery (sim) "+market+" "+scenario;
    extra.push({market,fullName});
    return {...example,id:market+"-"+scenario,from:{...example.from,check:fullName},
      acceptance:{market,scenario},events:[{kind:"before",market,object:"$id"},{kind:"after",market,object:"$id"}]};
  }));
  fs.writeFileSync(path.join(f.root,"extra-cases.json"),JSON.stringify(extra));
  fs.writeFileSync(f.map,JSON.stringify(doc));
  const index=discover(f.root,f.map);
  assert.equal(nativePreflight(f.root,index).status,"ready");
  const progress=[];
  const suites=runNative(f.root,index,{onProgress:p=>progress.push(p)});
  assert.equal(suites[0].passed,15);
  assert.equal(progress.filter(p=>p.stage==="case-complete").length,15);
  assert.equal(compare(index,suites,{boundOnly:true}).acceptanceCoverage.status,"observed");
});

test("on win32 native auto reports unsupported and points to a reviewed adapter", t => {
  const f = fixture(t);
  const platform = Object.getOwnPropertyDescriptor(process, "platform");
  Object.defineProperty(process, "platform", { ...platform, value: "win32" });
  t.after(() => Object.defineProperty(process, "platform", platform));
  const result = discoverNative(f.root, f.index);
  assert.equal(result.status, "unsupported");
  assert.equal(result.kind, "vite-plus");
  assert.match(result.reason, /reviewed adapter on Windows/);
  assert.equal(result.preflight.status, "blocked");
  assert.throws(() => runNative(f.root, f.index), /reviewed adapter on Windows/);
});
