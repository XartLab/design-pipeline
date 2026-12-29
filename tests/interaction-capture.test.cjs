"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { captureInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

// The canonical recording the evaluator consumes: the browser capture is asserted against its
// shape so the two layers cannot drift apart on keys, types or units.
const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "interaction-samples.json"), "utf8"));
const CANONICAL = FIXTURE.capture.probes[0].samples[0];
const PUPPETEER_MODULE = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE;

// Only a missing tool skips, and the resolver's own message is the reason. Anything else thrown
// here is a bug in the capture layer and must fail the run: in this repository the skip path is
// the one CI takes, so a broad catch would hide a broken module forever.
function missingTool() {
  for (const probe of [() => resolvePuppeteer(process.cwd(), PUPPETEER_MODULE), () => resolveBrowser()]) {
    try {
      probe();
    } catch (error) {
      if (error.code !== "TOOL_MISSING") throw error;
      return `no browser for the interaction probe (${error.message})`;
    }
  }
  return false;
}
const skip = missingTool();

// A 1x1 PNG, so the "external" origin serves a real image instead of a failed request.
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

// The card sits at exactly the fixture's rest geometry (200,300 320x200) so a real recording's
// first box can be compared with the canonical one value for value.
// overflow:hidden keeps a scrollbar from appearing when the card travels past the viewport edge,
// which would move the box for reasons that have nothing to do with the interaction.
const CARD_CSS = "html,body{margin:0;overflow:hidden;background:#101014}#card{position:absolute;left:200px;top:300px;width:320px;height:200px;background:#44aaff;will-change:transform}";

function liveHtml() {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>live card</title><style>${CARD_CSS}</style></head>
<body><div id="card"></div><img src="/pixel.png" alt="" width="1" height="1">
<script>
var card = document.getElementById("card");
var target = 0, x = 0, velocity = 0;
// A fresh headless page has its pointer parked at (0,0), and Chrome may send a mousemove there by
// itself once the page has laid out; whether it lands before the recording is a race. The card
// follows only moves that actually travel, so that stray event cannot pull it off its rest box.
window.addEventListener("mousemove", function (event) { if (event.movementX || event.movementY) target = event.clientX - 200; });
function tick() {
  velocity = (velocity + (target - x) * 0.14) * 0.78;
  x += velocity;
  card.style.transform = "translateX(" + x.toFixed(3) + "px)";
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
</script></body></html>`;
}

// The data: icon stops Chrome from fetching /favicon.ico on its own: it does so on the first load only,
// so the two probes' request lists would differ by a request the page never made.
function deadHtml(externalOrigin) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>dead card</title><link rel="icon" href="data:,"><style>${CARD_CSS}</style></head>
<body><div id="card"></div><img src="${externalOrigin}/remote.png" alt="" width="1" height="1"></body></html>`;
}

function serve(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

const close = (server) => new Promise((resolve) => server.close(resolve));

function fileServer(dir) {
  return serve((request, response) => {
    const name = request.url.split("?")[0].replace(/^\//, "") || "index.html";
    if (name === "pixel.png") {
      response.writeHead(200, { "content-type": "image/png" });
      response.end(PIXEL);
      return;
    }
    const file = path.join(dir, path.basename(name));
    if (!fs.existsSync(file)) {
      response.writeHead(404).end("no");
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(fs.readFileSync(file));
  });
}

// A fully specified document, the way validateProbeFile hands one over: the capture re-defaults
// nothing, so anything left out here would surface as a capture error rather than a guess.
function document_(url, ...probes) {
  return { schema: FIXTURE.document.schema, id: "browser-probe", url, viewport: { width: 1280, height: 800 }, probes };
}

function sweep(id, durationMs, settleWithinMs) {
  return {
    id,
    target: "#card",
    input: { kind: "pointer-sweep", from: [200, 400], to: [1080, 400], durationMs },
    expect: { responds: true, settleWithinMs, returnsToRest: false, response: "spring" },
  };
}

function assertCanonicalShape(sample, label) {
  assert.deepEqual(Object.keys(sample).sort(), Object.keys(CANONICAL).sort(), `${label}: sample keys`);
  assert.deepEqual(Object.keys(sample.box).sort(), Object.keys(CANONICAL.box).sort(), `${label}: box keys`);
  for (const key of Object.keys(CANONICAL)) assert.equal(typeof sample[key], typeof CANONICAL[key], `${label}: type of ${key}`);
  for (const key of Object.keys(CANONICAL.box)) assert.equal(typeof sample.box[key], typeof CANONICAL.box[key], `${label}: type of box.${key}`);
  assert.ok(Number.isFinite(sample.t) && sample.t >= 0, `${label}: t must be milliseconds from the recording start, got ${sample.t}`);
  assert.ok(["pre", "input", "post"].includes(sample.phase), `${label}: phase ${sample.phase}`);
  assert.ok(sample.opacity >= 0 && sample.opacity <= 1, `${label}: opacity ${sample.opacity}`);
}

const xs = (samples) => samples.map((sample) => sample.box.x);
const gaps = (samples) => samples.slice(1).map((sample, index) => sample.t - samples[index].t);

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

async function capture(dir, doc) {
  const probeFile = path.join(dir, "interaction.json");
  fs.writeFileSync(probeFile, JSON.stringify(doc, null, 2));
  return captureInteraction(probeFile, { doc, puppeteerModule: PUPPETEER_MODULE });
}

test("journey selects an enabled native option and reports unusable targets and values", { skip }, async () => {
  const temp = process.platform === "win32" && fs.existsSync("D:/tmp") ? "D:/tmp" : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(temp, "interaction-select-"));
  try {
    fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><main>
      <select id="color"><option>Red</option><option disabled value=" Blue ">Disabled duplicate</option>
      <option value=" Blue ">Blue</option><option disabled>Green</option>
      <optgroup label="Unavailable" disabled><option>Black</option></optgroup></select>
      <output id="events"></output></main><select id="outside"><option>Red</option></select>
      <script>for (const type of ['input', 'change']) document.querySelector('main').addEventListener(type, event => {
        document.querySelector('#events').textContent += event.type + ':' + event.target.selectedOptions[0].text + ';';
      });</script>`);
    const probe = { id: "palette", target: "main", steps: [{ id: "choose", timeoutMs: 20,
      input: { kind: "select", selector: "#color", value: " Blue " },
      assertions: [{ selector: "#events", kind: "text", equals: "input:Blue;change:Blue;" }] }] };
    const doc = document_("index.html", probe);
    const recorded = await capture(dir, doc);
    assert.equal(recorded.probes[0].steps[0].observations[0].actual, "input:Blue;change:Blue;");
    for (const [selector, value, expected] of [
      ["#events", "Red", /step "choose".*must name a <select>/],
      ["#outside", "Red", /step "choose".*inside main/],
      ["#color", "Missing", /step "choose".*"Missing".*available values: \["Red"," Blue "\]/],
      ["#color", "Green", /step "choose".*"Green".*available values: \["Red"," Blue "\]/],
      ["#color", "Black", /step "choose".*"Black".*available values: \["Red"," Blue "\]/],
    ]) {
      probe.steps[0].input = { kind: "select", selector, value };
      await assert.rejects(capture(dir, doc), expected);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("journey hit tests covered and clipped controls and restores horizontal, window and focus state", { skip }, async () => {
  const temp = process.platform === "win32" && fs.existsSync("D:/tmp") ? "D:/tmp" : os.tmpdir();
  const dir = fs.mkdtempSync(path.join(temp, "interaction-reach-"));
  try {
    fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><main>
      <input id="field"><button id="covered" style="position:absolute;left:220px;top:8px">Covered</button>
      <div style="position:absolute;left:220px;top:8px;width:100px;height:40px;background:black"></div>
      <div style="clip-path:inset(0 80% 0 0);width:400px"><button id="clipped" style="margin-left:150px">Clipped</button></div>
      <div style="height:950px"></div>
      <div id="scroller" style="width:230px;overflow:auto;scroll-behavior:smooth"><table style="width:680px;table-layout:fixed"><tr><td>Start</td><td>Middle</td><td><button id="last"><span>Last</span></button></td></tr></table></div>
      <output id="keys"></output><output id="scroll"></output>
      <script>
        const field = document.querySelector('#field'), scroller = document.querySelector('#scroller');
        const keys = document.querySelector('#keys'), scroll = document.querySelector('#scroll');
        field.addEventListener('keydown', event => { if (event.isTrusted) keys.textContent += event.key; });
        scroller.scrollTo({left: 17, behavior: 'instant'});
        function readScroll() { scroll.textContent = window.scrollY + '/' + scroller.scrollLeft; requestAnimationFrame(readScroll); }
        readScroll();
      </script></main>`);
    const doc = document_("index.html", { id: "hit-test", target: "main", steps: [
      { id: "observe", timeoutMs: 60, input: { kind: "type", selector: "#field", text: "abc" }, assertions: [
        { selector: "#covered", kind: "reachable", equals: false }, { selector: "#clipped", kind: "reachable", equals: false },
        { selector: "#last", kind: "reachable", equals: true }, { selector: "#field", kind: "focused", equals: true },
      ] },
      { id: "after", timeoutMs: 60, assertions: [{ selector: "#keys", kind: "text", equals: "abc" }, { selector: "#scroll", kind: "text", equals: "0/17" }] },
    ] });
    const raw = await capture(dir, doc);
    assert.deepEqual(raw.probes[0].steps.map(step => step.observations.map(row => row.actual)), [[false, false, true, true], ["abc", "0/17"]]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("a card that follows the pointer records real motion in the canonical sample shape", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-live-"));
  let site = null;
  try {
    fs.writeFileSync(path.join(dir, "live.html"), liveHtml());
    site = await fileServer(dir);
    const probe = sweep("card-follows-pointer", 600, 800);
    const result = await capture(dir, document_(`${site.origin}/live.html`, probe));

    assert.equal(result.schema, FIXTURE.capture.schema);
    assert.equal(result.pageOrigin, site.origin);
    const samples = result.probes[0].samples;
    assertCanonicalShape(samples[0], "first sample");
    assertCanonicalShape(samples[samples.length - 1], "last sample");

    // Units: at rest the recorded box is the card's CSS geometry in viewport pixels, which is what
    // the canonical fixture holds; the time origin is the recording start, not the epoch.
    assert.deepEqual(samples[0].box, CANONICAL.box, JSON.stringify(samples[0]));
    assert.ok(samples[0].t < 50, `recording starts near zero, got ${samples[0].t}`);
    assert.ok(samples[samples.length - 1].t > 1000, `recording spans pre + 600ms input + settle, got ${samples[samples.length - 1].t}`);
    // The evaluator reads the settle deadline off the recording, so the endpoint sample has to sit
    // at or past inputEnd + settleWithinMs however the frames fall.
    const lastInput = [...samples].reverse().find((sample) => sample.phase === "input");
    const deadline = lastInput.t + probe.expect.settleWithinMs;
    assert.ok(samples[samples.length - 1].t >= deadline, `recording ends at ${samples[samples.length - 1].t}ms, before the ${deadline}ms settle deadline`);
    assert.deepEqual(gaps(samples).filter((gap) => gap <= 0), [], "sample times must be monotonic");

    // Frames, not polls: a throttled renderer would show gaps of hundreds of milliseconds and make
    // every settle measurement meaningless.
    assert.ok(median(gaps(samples)) < 25, `median frame gap ${median(gaps(samples))}ms looks throttled`);

    // Phases are contiguous and cover the whole recording.
    const phases = samples.map((sample) => sample.phase);
    assert.deepEqual([...new Set(phases)], ["pre", "input", "post"], JSON.stringify([...new Set(phases)]));

    // The pointer sweep really moved the card, and it moved by transform rather than layout.
    const positions = xs(samples);
    const travel = Math.max(...positions) - Math.min(...positions);
    assert.ok(travel > 100, `card travelled ${travel}px, expected the sweep to drag it across the page`);
    const transforms = new Set(samples.map((sample) => sample.transform));
    assert.ok(transforms.size > 5, `only ${transforms.size} distinct transforms recorded`);
    assert.match(samples[samples.length - 1].transform, /^matrix\(/);
    // Genuine intermediate pointer positions: a sweep that teleported to its endpoint would hand
    // the card its whole travel in one go, and the frame deltas would be a large fraction of it.
    const deltas = positions.slice(1).map((x, index) => Math.abs(x - positions[index]));
    assert.ok(deltas.filter((delta) => delta > 0.5).length > 10, `only ${deltas.filter((delta) => delta > 0.5).length} frames of movement; the input is not being driven step by step`);
    assert.ok(Math.max(...deltas) < travel / 10, `one frame moved the card ${Math.max(...deltas)}px of its ${travel}px travel, which is a teleporting pointer, not a sweep`);

    // Every request the page made is its own origin's.
    const requests = result.probes[0].requests;
    assert.ok(requests.includes(`${site.origin}/pixel.png`), JSON.stringify(requests));
    assert.deepEqual(requests.filter((url) => !url.startsWith(`${site.origin}/`)), [], JSON.stringify(requests));
  } finally {
    if (site) await close(site.server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("delayed native pointer delivery keeps intermediate positions and real jumps still fail the smoothness check", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-delayed-"));
  let site = null;
  try {
    const movesFile = path.join(dir, "moves.json"), wrapper = path.join(dir, "puppeteer.cjs");
    const modulePath = PUPPETEER_MODULE ? path.resolve(PUPPETEER_MODULE) : require.resolve("puppeteer-core", { paths: [process.cwd()] });
    // Delay one real native move like a stalled driver/CDP round trip. Recording stays in the
    // browser's rAF; the wrapper neither synthesizes DOM input nor changes captured samples.
    fs.writeFileSync(wrapper, `const fs=require("node:fs"),puppeteer=require(${JSON.stringify(modulePath)});
module.exports={...puppeteer,async launch(options){
  const browser=await puppeteer.launch(options),newPage=browser.newPage.bind(browser),close=browser.close.bind(browser),moves=[];let startupMoves=0;
  browser.newPage=async()=>{const page=await newPage(),move=page.mouse.move.bind(page.mouse);
    // Reproduce Chrome's stationary startup event with real native input after the recorder sees
    // rest frames. Setup bypasses the swept-move log; the actual driver still stalls on move six.
    page.mouse.move=async(x,y,...args)=>{if(!moves.length){
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await move(0,0);
      await page.evaluate(()=>new Promise(requestAnimationFrame));startupMoves++;}
      const startedAt=performance.now();if(moves.length===6)await new Promise(resolve=>setTimeout(resolve,250));
      const result=await move(x,y,...args);moves.push({x,y,startedAt,t:performance.now()});return result;};return page;};
  browser.close=async()=>{fs.writeFileSync(${JSON.stringify(movesFile)},JSON.stringify({moves,startupMoves}));return close();};return browser;
}};`);
    fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><style>${CARD_CSS}</style><div id="card"></div><script>
// Ignore the stationary startup event, as the live spring specimen already does.
addEventListener("mousemove",event=>{if(!event.movementX&&!event.movementY)return;document.querySelector("#card").style.transform="translateX("+(event.clientX-200)+"px)";});
</script>`);
    site = await fileServer(dir);
    const doc = document_(`${site.origin}/index.html`, sweep("delayed-sweep", 600, 800));
    const raw = await captureInteraction(path.join(dir, "interaction.json"), { doc, puppeteerModule: wrapper });
    const { moves, startupMoves } = JSON.parse(fs.readFileSync(movesFile, "utf8"));
    assert.equal(startupMoves, 1, "the stationary native startup input must actually execute");
    assert.ok(Math.max(...moves.slice(1).map((move, index) => move.t - moves[index].t)) >= 250, "the native input driver actually stalled");
    // A 60 Hz step needs a new wait after actual delivery, even after the 250 ms stall.
    // Allow timer rounding to 15 ms; expired absolute deadlines must not burst with no wait.
    const pauses = moves.slice(1).map((move, index) => move.startedAt - moves[index].t);
    assert.ok(Math.min(...pauses) >= 15, `native pointer delivery caught up in a burst: minimum pause ${Math.min(...pauses)}ms`);
    assert.deepEqual([moves[0].x, moves.at(-1).x], [200, 1080]);
    const maxPointerStep = Math.max(...moves.slice(1).map((move, index) => move.x - moves[index].x));
    assert.ok(maxPointerStep <= 25, `a slow native move must not skip intermediate input coordinates: maximum step ${maxPointerStep}px`);
    const samples = raw.probes[0].samples, positions = xs(samples), travel = Math.max(...positions) - Math.min(...positions);
    const largestSampleStep = samples.slice(1).map((sample, index) => ({ delta: Math.abs(sample.box.x - samples[index].box.x), from: samples[index], to: sample }))
      .reduce((largest, step) => step.delta > largest.delta ? step : largest);
    assert.ok(largestSampleStep.delta < travel / 10, `driver delay must not make the responding specimen jump: ${largestSampleStep.delta}px of ${travel}px travel, frame gap ${largestSampleStep.to.t - largestSampleStep.from.t}ms (${largestSampleStep.from.phase}->${largestSampleStep.to.phase}), driver duration ${moves.at(-1).t - moves[0].t}ms`);

    fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><style>${CARD_CSS}</style><div id="card"></div><script>
addEventListener("mousemove",event=>{if(event.clientX>200)document.querySelector("#card").style.transform="translateX(880px)";});
</script>`);
    const jumped = await capture(dir, document_(`${site.origin}/index.html`, sweep("jumping-target", 600, 800)));
    const jumpPositions = xs(jumped.probes[0].samples), jumpTravel = Math.max(...jumpPositions) - Math.min(...jumpPositions);
    assert.ok(jumpTravel > 800, "the real pointer input reached the jumping page");
    const jumpDelta = Math.max(...jumpPositions.slice(1).map((x, index) => Math.abs(x - jumpPositions[index])));
    assert.ok(jumpDelta >= jumpTravel / 10, `an actual target jump must still fail the same smoothness threshold: ${jumpDelta}px of ${jumpTravel}px travel`);
  } finally {
    if (site) await close(site.server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a page that ignores the pointer records a motionless target and its off-origin request", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-dead-"));
  let site = null;
  let external = null;
  try {
    external = await serve((_request, response) => {
      response.writeHead(200, { "content-type": "image/png" });
      response.end(PIXEL);
    });
    fs.writeFileSync(path.join(dir, "dead.html"), deadHtml(external.origin));
    site = await fileServer(dir);
    const doc = document_(`${site.origin}/dead.html`, sweep("card-ignores-pointer", 400, 600), sweep("card-still-ignores-pointer", 200, 300));
    const result = await capture(dir, doc);

    const samples = result.probes[0].samples;
    assertCanonicalShape(samples[0], "first sample");
    assert.ok(samples.length > 20, `expected a full recording, got ${samples.length} samples`);

    // Nothing moves and nothing transforms: exactly the recording a dead-interaction finding rests on.
    const drift = Math.max(...xs(samples)) - Math.min(...xs(samples));
    assert.ok(drift <= 0.5, `an inert page moved the card by ${drift}px`);
    assert.deepEqual([...new Set(samples.map((sample) => sample.transform))], ["none"]);
    assert.deepEqual([...new Set(samples.map((sample) => sample.box.y))], [CANONICAL.box.y]);
    const evaluated = require("../skill/scripts/interaction-core.cjs").evaluateProbeFile(doc, result);
    assert.equal(evaluated.status, "failed");
    assert.ok(evaluated.findings.some(finding => finding.code === "dead-interaction" && finding.severity === "error"));

    // The request list is what the external-request finding reads: it carries the off-origin image,
    // and the reload between probes means the second probe sees its own load, not the first's too.
    const requests = result.probes[0].requests;
    assert.ok(requests.includes(`${external.origin}/remote.png`), JSON.stringify(requests));
    assert.deepEqual(requests.filter((url) => !url.startsWith(`${result.pageOrigin}/`)), [`${external.origin}/remote.png`], JSON.stringify(requests));
    assert.deepEqual(result.probes.map((probe) => probe.requests), [requests, requests], JSON.stringify(result.probes.map((probe) => probe.requests)));
    assert.notStrictEqual(result.probes[1].requests, requests, "each probe must own its request list");
  } finally {
    if (site) await close(site.server);
    if (external) await close(external.server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const LOCAL_BUTTON = '<!doctype html><button id="card" style="position:absolute;left:200px;top:300px;width:320px;height:200px" onclick="this.style.transform=\'translateX(20px)\';location.hash=\'clicked\'">target</button>';
const click = id => ({ id, target: "#card", input: { kind: "click", at: [360, 400] }, expect: { responds: true, settleWithinMs: 100, returnsToRest: false, response: "stepped" } });

const MENU_HTML = `<!doctype html><div id="wrapper"><button id="toggle" aria-expanded="false" onclick="menu.hidden=!menu.hidden;this.setAttribute('aria-expanded',String(!menu.hidden))">Choose</button><div id="menu" hidden><button id="blue" aria-selected="false" onclick="selected.textContent='Blue';this.setAttribute('aria-selected','true')">Blue</button></div><output id="selected">None</output></div><script>
const toggle=document.querySelector('#toggle'),menu=document.querySelector('#menu'),selected=document.querySelector('#selected');
document.addEventListener('keydown',event=>{if(event.key==='ArrowDown'&&!menu.hidden){event.preventDefault();document.querySelector('#blue').focus()}if(event.key==='Escape'){menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus()}});
</script>`;
function menuJourney() {
  return { id: "menu", target: "#wrapper", steps: [
    { id: "initial", timeoutMs: 20, assertions: [{ selector: "#menu", kind: "visible", equals: false }, { selector: "#selected", kind: "text", equals: "None" }] },
    { id: "open", input: { kind: "click", selector: "#toggle" }, timeoutMs: 80, assertions: [{ selector: "#menu", kind: "visible", equals: true }, { selector: "#toggle", kind: "attribute", name: "aria-expanded", equals: "true" }] },
    { id: "focus", input: { kind: "key", key: "ArrowDown" }, timeoutMs: 80, assertions: [{ selector: "#blue", kind: "focused", equals: true }] },
    { id: "choose", input: { kind: "key", key: "Enter" }, timeoutMs: 80, assertions: [{ selector: "#selected", kind: "text", equals: "Blue" }, { selector: "#blue", kind: "attribute", name: "aria-selected", equals: "true" }] },
    { id: "close", input: { kind: "key", key: "Escape" }, timeoutMs: 80, assertions: [{ selector: "#menu", kind: "visible", equals: false }, { selector: "#toggle", kind: "focused", equals: true }, { selector: "#selected", kind: "text", equals: "Blue" }] },
  ] };
}
test("menu journey keeps actual open, selection, close and keyboard focus state on one page", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-menu-"));
  try {
    fs.writeFileSync(path.join(dir, "index.html"), MENU_HTML);
    const doc = document_("index.html", menuJourney()), raw = await capture(dir, doc);
    const result = require("../skill/scripts/interaction-core.cjs").evaluateProbeFile(doc, raw);
    assert.equal(result.status, "passed", JSON.stringify(result.findings));
    assert.equal(raw.probes[0].steps.length, 5);
    assert.equal(Object.hasOwn(raw.probes[0], "samples"), false);
    assert.equal(result.probes[0].steps[4].assertions[2].actual, "Blue");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("menu journey fails broken selection and a transient value that reverses before the window ends", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-menu-failed-"));
  try {
    for (const html of [
      MENU_HTML.replace("selected.textContent='Blue';", "this.style.transform='translateX(20px)';"),
      MENU_HTML.replace("selected.textContent='Blue';", "selected.textContent='Blue';setTimeout(()=>selected.textContent='None',30);"),
    ]) {
      fs.writeFileSync(path.join(dir, "index.html"), html);
      const journey = menuJourney(); journey.steps[3].input = { kind: "click", selector: "#blue" };
      const doc = document_("index.html", journey), raw = await capture(dir, doc);
      const result = require("../skill/scripts/interaction-core.cjs").evaluateProbeFile(doc, raw);
      assert.equal(result.status, "failed");
      assert.equal(result.probes[0].steps[3].assertions[0].actual, "None");
      assert(result.findings.some(finding => finding.stepId === "choose" && finding.code === "state-mismatch"));
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("journey state selectors are unique inside the wrapper and ancestor hiding is observed", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-menu-contained-"));
  try {
    for (const [html, assertion, expectedFound, expectedActual] of [
      [MENU_HTML, { selector: "#absent", kind: "visible", equals: false }, false, null],
      [MENU_HTML + '<output id="outside">Blue</output>', { selector: "#outside", kind: "text", equals: "Blue" }, false, null],
      [MENU_HTML + '<output id="selected">None</output>', { selector: "#selected", kind: "text", equals: "None" }, false, null],
      [MENU_HTML.replace('<div id="wrapper">', '<div id="wrapper" style="opacity:0">'), { selector: "#toggle", kind: "visible", equals: true }, true, false],
    ]) {
      fs.writeFileSync(path.join(dir, "index.html"), html);
      const doc = document_("index.html", { id: "contained", target: "#wrapper", steps: [{ id: "observe", timeoutMs: 1, assertions: [assertion] }] });
      const raw = await capture(dir, doc), observed = raw.probes[0].steps[0].observations[0];
      assert.equal(observed.found, expectedFound); assert.equal(observed.actual, expectedActual);
      assert.ok(raw.probes[0].steps[0].elapsedMs >= 1);
      assert.equal(require("../skill/scripts/interaction-core.cjs").evaluateProbeFile(doc, raw).status, "failed");
    }
    fs.writeFileSync(path.join(dir, "index.html"), MENU_HTML + '<button id="outside">Other menu</button>');
    const doc = document_("index.html", { id: "outside-click", target: "#wrapper", steps: [{ id: "click", input: { kind: "click", selector: "#outside" }, timeoutMs: 20, assertions: [{ selector: "#toggle", kind: "focused", equals: false }] }] });
    await assert.rejects(capture(dir, doc), /click selector .*one element inside/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("journey click redirects retain the canonical local-page guard", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-menu-redirect-"));
  try {
    fs.writeFileSync(path.join(dir, "other.html"), MENU_HTML);
    fs.writeFileSync(path.join(dir, "index.html"), MENU_HTML.replace("menu.hidden=!menu.hidden;", "location.replace('./other.html');menu.hidden=!menu.hidden;"));
    await assert.rejects(capture(dir, document_("index.html", menuJourney())), error => error.code === "INTERACTION_TARGET_MISMATCH");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("journey captures real load requests and preserves the external-request finding", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-menu-network-"));
  let external;
  try {
    external = await serve((_request, response) => { response.writeHead(200, { "content-type": "image/png" }); response.end(PIXEL); });
    fs.writeFileSync(path.join(dir, "index.html"), MENU_HTML + `<img src="${external.origin}/pixel.png">`);
    const doc = document_("index.html", menuJourney()), raw = await capture(dir, doc);
    assert(raw.probes[0].requests.includes(`${external.origin}/pixel.png`));
    const result = require("../skill/scripts/interaction-core.cjs").evaluateProbeFile(doc, raw);
    assert.equal(result.status, "failed"); assert(result.findings.some(finding => finding.code === "external-request"));
  } finally { if (external) await close(external.server); fs.rmSync(dir, { recursive: true, force: true }); }
});

for (const kind of ["JavaScript", "meta refresh"]) {
  test(`local ${kind} redirect cannot measure a different file as the requested page`, { skip }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-redirect-"));
    try {
      fs.writeFileSync(path.join(dir, "other.html"), LOCAL_BUTTON);
      fs.writeFileSync(path.join(dir, "index.html"), kind === "JavaScript"
        ? '<!doctype html><script>location.replace("./other.html")</script>'
        : '<!doctype html><meta http-equiv="refresh" content="0; url=./other.html">');
      await assert.rejects(capture(dir, document_("index.html", click("redirect"))), error => error.code === "INTERACTION_TARGET_MISMATCH" && /other\.html/.test(error.message));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

test("local redirect to a hard-link alias is a different page target despite identical file bytes", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-hardlink-redirect-"));
  try {
    fs.writeFileSync(path.join(dir, "index.html"), LOCAL_BUTTON + '<script>if (location.pathname.toLowerCase().endsWith("/index.html")) location.replace("./other.html")</script>');
    fs.linkSync(path.join(dir, "index.html"), path.join(dir, "other.html"));
    await assert.rejects(capture(dir, document_("index.html", click("hardlink-redirect"))), error => error.code === "INTERACTION_TARGET_MISMATCH" && /other\.html/.test(error.message));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("local capture retains the actual same-file fragment and Windows case spelling", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-fragment-"));
  try {
    const sameFile = process.platform === "win32" ? "INDEX.html" : "index.html";
    fs.writeFileSync(path.join(dir, "index.html"), LOCAL_BUTTON + `<script>if (!location.hash) location.replace(${JSON.stringify(sameFile + "#loaded")})</script>`);
    const result = await capture(dir, document_("index.html", click("fragment"), click("fragment-again")));
    const actual = new URL(result.url);
    assert.equal(actual.hash, "#clicked");
    assert.equal(actual.href, pathToFileURL(path.join(dir, sameFile)).href + "#clicked");
    assert.equal(result.probes.length, 2);
    for (const probe of result.probes) {
      assert.ok(probe.samples.length >= 5);
      assert.ok(probe.samples.some(sample => sample.box.x >= 219.5), "the real click still moved the declared target");
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a local page redirecting to a remote page is rejected while legacy remote redirects remain measurable", { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-remote-redirect-"));
  let site = null;
  try {
    site = await serve((request, response) => {
      if (request.url === "/redirect") {
        response.writeHead(302, { location: "/target" }).end();
        return;
      }
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(LOCAL_BUTTON);
    });
    fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><script>location.replace(${JSON.stringify(site.origin + "/target")})</script>`);
    await assert.rejects(capture(dir, document_("index.html", click("local-to-remote"))), error => error.code === "INTERACTION_TARGET_MISMATCH" && error.message.includes(site.origin));
    const remote = await capture(dir, document_(`${site.origin}/redirect`, click("legacy-remote")));
    assert.equal(remote.url, `${site.origin}/redirect`, "the remote legacy capture URL contract is unchanged");
    assert.ok(remote.probes[0].samples.length >= 5);
    assert.ok(remote.probes[0].samples.some(sample => sample.box.x >= 219.5));
  } finally {
    if (site) await close(site.server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("exploration keeps equal observations with distinct histories and emits replayable journeys", { skip }, async t => {
  const { exploreInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
  const { evaluateProbeFile, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "explore-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "fixture.html");
  fs.writeFileSync(file, '<!doctype html><head><script>let flag=false</script></head><body><button id="a" onclick="flag=true">remember</button><button id="b" onclick="this.textContent=flag?1:0">show</button></body>');
  const options = { depth: 2, budget: 7, puppeteerModule: PUPPETEER_MODULE };
  const run = await exploreInteraction(file, options);
  assert.deepEqual(run.blocked, []);
  assert.equal(run.paths.length, 7);
  assert.equal(run.truncated, true);
  assert.deepEqual(run.differences, [{ first: 2, second: 5 }]);
  const row = run.paths.find(item => item.id === run.differences[0].second);
  assert.deepEqual(row.weak, ["s0"]);
  const doc = validateProbeFile(row.probe);
  const raw = await captureInteraction(path.join(dir, "probe.json"), { doc, puppeteerModule: PUPPETEER_MODULE });
  assert.equal(evaluateProbeFile(doc, raw).status, "passed");
  doc.probes[0].steps[1].assertions[0].equals = "0";
  assert.equal(evaluateProbeFile(doc, raw).status, "failed");
  fs.writeFileSync(file, '<button>ok</button><script src="./other.js"></script>');
  assert.equal((await exploreInteraction(file, options)).blocked.length, 1);
  // The offline restart origin serves only the document, never a sibling request.
  const offline = await exploreInteraction(file, { ...options, restartBudget: 1 });
  assert.equal(offline.blocked.length, 1);
  assert.match(offline.blocked[0].reason, /fixture requested another resource/);
  assert.deepEqual(offline.restarts, []);
});

test("exploration bounds, blocked histories and unsupported controls are explicit", async () => {
  const { walk } = require("../skill/scripts/interaction/explore.cjs");
  for (const options of [{ depth: 0 }, { depth: 7 }, { budget: 301 }, { budget: 2.5 }]) {
    await assert.rejects(walk(null, options), /must be an integer/);
  }
  const result = await walk(async history => {
    if (history.length) throw Error("lost control");
    return { actions: [{ input: { selector: "a" } }, { input: { selector: "b" } }], skipped: ["file"] };
  }, { budget: 2 });
  assert.deepEqual(result.unsupported, ["file"]);
  assert.equal(result.omitted, 1);
  assert.equal(result.blocked[0].reason, "lost control");
  assert.equal(result.truncated, true);
});

test("wide fixtures rotate between histories before expanding siblings", () => {
  const { schedule } = require("../skill/scripts/interaction/explore.cjs");
  const actions = ["a", "b", "c"].map(selector => ({ input: { selector } }));
  const { queue, omitted } = schedule(actions.map(action => ({ history: [action], actions })), 4);
  assert.equal(omitted, 5);
  assert.deepEqual(queue.map(h => h.map(a => a.input.selector).join("")), ["aa", "bb", "cc", "ab"]);
});

test("exploration kernel rejects mixed modes and remote entries before launch", () => {
  const kernel = path.resolve(__dirname, "../skill/scripts/capture-interaction.cjs");
  const { spawnSync } = require("node:child_process");
  for (const [args, error] of [
    [["--explore", "x.html", "--probe", "x.json"], /cannot be combined/],
    [["--explore", "https://example.invalid/"], /local HTML/],
    [["--explore", "x.html", "--budget", "0"], /budget must be/],
    [["--explore", "x.html", "--restart-budget", "31"], /restart budget/],
    [["--explore", "x.html", "--settle-ms", "2001"], /settle/],
  ]) {
    const child = spawnSync(process.execPath, [kernel, ...args], { encoding: "utf8" });
    assert.equal(child.status, 1);
    assert.match(child.stderr, error);
  }
});

test("storage discovery distinguishes nested changes, removals and stable values", () => {
  const { changes } = require("../skill/scripts/interaction/storage.cjs");
  const row = value => [{ store: "localStorage", key: "prefs", value }];
  assert.deepEqual(changes(row("same"), row("same")), []);
  assert.deepEqual(changes(row('{"a/b":{"~flag":1}}'), row('{"a/b":{"~flag":2}}'))[0].fields, ["/a~1b/~0flag"]);
  assert.equal(changes(row("null"), [])[0].change, "delete");
  assert.equal(changes([], row("null"))[0].change, "create");
});

function assertRestartSignal(result, expected) {
  const { signal, keys, reproduced, startupDropped, controls } = result;
  assert.equal(signal, expected, JSON.stringify({
    reproduced, startupDropped,
    storage: keys?.map(({ store, atBoot, afterMount }) => ({ store, atBoot, afterMount })),
    controls: controls?.map(({ status }) => status),
  }));
}

test("cold profiles separate stored data from visible restoration without supplying keys", { skip }, async t => {
  const { exploreInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cold-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "cold.html");
  fs.writeFileSync(file, `<!doctype html><button id="set">base</button>
    <button id="broken">off</button><script>
    const a = document.querySelector('#set'), b = document.querySelector('#broken');
    if (localStorage.getItem('pref')) a.textContent = 'chosen';
    localStorage.getItem('ignored');
    a.onclick = () => {
      a.textContent = 'chosen';
      localStorage.setItem('pref',JSON.stringify({hidden:'do-not-publish'}));
      sessionStorage.setItem('session','transient');
    };
    b.onclick = () => { b.textContent = 'on'; localStorage.setItem('ignored','stale'); };
    </script>`);
  const run = await exploreInteraction(file, { depth: 1, budget: 3, restartBudget: 2, puppeteerModule: PUPPETEER_MODULE });
  assert.deepEqual(run.blocked, []);
  assert.equal(run.restarts.length, 2);
  const [good, broken] = run.restarts;
  assert.equal(good.reproduced, true);
  assertRestartSignal(good, "storage-dependent");
  assertRestartSignal(broken, "control-drift");
  assert.deepEqual(good.controls, [{ selector: "#set", status: "retained" }]);
  assert.equal(good.keys.find(k => k.key === "session").atBoot, false);
  const key = good.keys.find(k => k.key === "pref");
  assert.ok(key.atBoot && key.readOnBoot && key.afterMount);
  assert.deepEqual(key.fields, ["/hidden"]);
  assert.equal(good.withoutWrites.controls[0].status, "reverted");
  assert.equal(good.withoutWrites.keys.find(k => k.key === "pref").atBoot, false);
  assert.equal(broken.keys.length, 1);
  assert.ok(broken.keys[0].atBoot && broken.keys[0].readOnBoot);
  assert.equal(broken.controls[0].status, "reverted");
  assert.ok(run.paths[1].trace[1].events.some(e => e.operation === "setItem" && e.key === "pref"));
  assert.equal(JSON.stringify(run).includes("do-not-publish"), false);
});

test("same UI and action can have different serialized business outcomes", async () => {
  const { walk } = require("../skill/scripts/interaction/explore.cjs");
  const { changes } = require("../skill/scripts/interaction/storage.cjs");
  const actions = ["toggle", "save"].map(label => ({ label, input: { kind: "click", selector: "#" + label } }));
  const report = await walk(async history => {
    const current = history.at(-1)?.label === "save" ? [{
      store: "localStorage", key: "workspace", value: JSON.stringify({ config: { params: JSON.stringify({ active: history[0].label === "toggle" }) } }),
    }] : [];
    const steps = history.map(({ input }, i) => ({ id: "s" + i, input, assertions: [{ kind: "visible", selector: "body", equals: true }] }));
    return { before: 0, after: 0, actions, steps, weak: [], skipped: [], last: { current }, trace: [{ changes: changes([], current) }] };
  }, { url: "test.html", budget: 7, depth: 2 });
  assert.deepEqual(report.differences, []);
  assert.equal(report.writeDifferences.length, 1);
  assert.deepEqual(report.writeDifferences[0].delta[0].fields, ["/config/params/active"]);
  assert.equal(JSON.stringify(report).includes('"active":true'), false);
});

test("restart signals keep missing evidence and session state separate", () => {
  const { classify } = require("../skill/scripts/interaction/storage.cjs");
  assert.equal(classify({ reproduced: false }), "inconclusive");
  assert.equal(classify({ reproduced: true, keys: [{ store: "sessionStorage" }] }), "no-local-delta");
  assert.equal(classify({ reproduced: true, keys: [{ store: "localStorage", atBoot: false }] }), "storage-drift");
  assert.equal(classify({ reproduced: true, keys: [{ store: "localStorage", atBoot: true, afterMount: false }] }), "storage-drift");
});

test("cold replay opens a collapsed preference without repeating its write", { skip }, async t => {
  const { exploreInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nested-pref-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "nested.html");
  fs.writeFileSync(file, `<!doctype html><button id="open">more</button><select hidden id="setting">
    <option value="a">alpha</option><option value="b">beta</option></select>
    <script>
    if (location.origin !== "https://fixture.invalid" || navigator.onLine) throw Error("expected an offline origin");
    const menu = document.querySelector("select");
    document.querySelector("button").onclick = () => {
      menu.hidden = false;
      menu.value = localStorage.getItem("mode") || "a";
    };
    menu.onchange = () => localStorage.setItem("mode", menu.value);
    </script>`);
  const report = await exploreInteraction(file, { depth: 2, budget: 3, restartBudget: 1, puppeteerModule: PUPPETEER_MODULE });
  assert.equal(report.restarts[0].opened, 1);
  assert.equal(report.restartFlushRequested, "--enable-aggressive-domstorage-flushing");
  assert.equal(report.restartFixtureUrl, "https://fixture.invalid/index.html");
  assertRestartSignal(report.restarts[0], "storage-dependent");
  assert.equal(report.restarts[0].controls[0].observedOption, "beta");
  assert.equal(report.restarts[0].withoutWrites.controls[0].observedOption, "alpha");
  assert.equal(report.paths[2].probe.probes[0].steps[1].assertions[0].selector, "#setting option:checked");
});

test("isolated recovery preserves writes across crashes and discards them on reset", async t => {
  const { isolate } = require("../skill/scripts/interaction/isolate.cjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "isolation-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const adapter = path.join(root, "adapter.cjs");
  fs.writeFileSync(path.join(root, "server.cjs"), `
    const fs = require("node:fs");
    const file = process.env.DATA_DIR + "/state";
    if (process.env.DP_PHASE === "seed") fs.writeFileSync(file, "one");
    const server = require("node:http").createServer((req, res) => {
      res.end(JSON.stringify({ saved: fs.existsSync(file), home: process.env.HOME }));
    });
    server.listen(0, "127.0.0.1", () => console.log("DP_READY", server.address().port));
  `);
  fs.writeFileSync(adapter, `
    exports.prepare = ({ root }) => ({ server: { command: process.execPath, args: [root + "/server.cjs"] } });
    exports.check = ({ request }) => request("/");
  `);
  const rows = await isolate(root, adapter);
  assert.deepEqual(rows.map(x => x.state.saved), [true, true, true, false]);
  assert.equal(new Set(rows.map(x => x.pid)).size, 4);
  assert.equal(fs.existsSync(rows[0].state.home), false);
  const impl = require(adapter);
  impl.check = ({ request }) => request("//example.invalid/");
  await assert.rejects(isolate(root, adapter), /external URL/);
  impl.check = () => ({ reachable: true });
  await assert.rejects(isolate(root, adapter), /missing observations/);
  impl.prepare = () => ({ server: { command: process.execPath, args: ["-e", "process.exit(1)"] } });
  await assert.rejects(isolate(root, adapter), /exited before ready/);
  impl.prepare = () => ({ native: () => [] });
  await assert.rejects(isolate(root, adapter), /missing native observations/);
  const result = require("node:child_process").spawnSync(process.execPath,
    [path.resolve(__dirname, "../skill/scripts/capture-interaction.cjs"), "--isolate", root, "--adapter", adapter, "--explore", root]);
  assert.equal(result.status, 1);
  assert.match(String(result.stderr), /alone/);
});

test("product semantics require same-case identity, order and separate actors", () => {
  const { compare, validate } = require("../skill/scripts/interaction/semantic.cjs");
  const rule = { id: "review", basis: "documented", source: "https://example.org/help", section: "reviews",
    claim: "two reviewers approve one document", scope: "team", terms: [["review", "审批"]],
    events: [{ kind: "draft", doc: "$id" }, { kind: "approve", doc: "$id", by: "$a" },
      { kind: "approve", doc: "$id", by: "$b" }], distinct: [["$a", "$b"]] };
  const doc = { entry: "https://example.org/", rules: [rule] };
  validate(doc);
  assert.throws(() => validate({ ...doc, rules: [rule, rule] }), /duplicate/);
  assert.throws(() => validate({ ...doc, rules: [{ ...rule, source: "file:///tmp/x" }] }), /provenance/);
  const index = { rows: [{ rule, tests: [], code: [] }] };
  const draft = { kind: "draft", doc: "x" };
  const first = { kind: "approve", doc: "x", by: "Joe" };
  const second = { ...first, by: "Sam" };
  const run = (...cases) => compare(index, cases.map(events => ({
    file: "review.test.js", passed: 1, checks: ["two reviewers approve one document"],
    traces: [{ check: "two reviewers approve one document", events }],
  }))).rows[0];
  assert.equal(run().status, "unmeasured");
  assert.equal(run([draft, first], [second]).status, "partial");
  assert.equal(run([second, first, draft]).status, "partial");
  assert.equal(run([draft, first, first]).status, "partial");
  assert.equal(run([draft, first, { ...second, doc: "y" }]).status, "partial");
  assert.equal(run([draft, first, { ...second, by: "unknown" }]).status, "partial");
  assert.equal(run([{ ...draft, doc: "z" }, draft, first, first, second]).status, "observed");
  assert.throws(() => compare(index, [{ file: "x", passed: 0, checks: [],
    traces: [{ check: "unrun", events: [draft] }] }]), /passing test/);
});

test("mapping distinguishes name collisions, frozen claims and measured counterexamples", t => {
  const { compare, discover } = require("../skill/scripts/interaction/semantic.cjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "map-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const example = path.resolve(__dirname, "../examples/interaction-isolation");
  for (const name of ["talos.json", "talos.freeze.json"]) fs.copyFileSync(path.join(example, name), path.join(root, name));
  fs.writeFileSync(path.join(root, "watch.ts"), "// account.quote.watch quoteVersion order.place");
  fs.writeFileSync(path.join(root, "trace.test.ts"), "// traceOrder tradeId ledger");
  const file = path.join(root, "talos.json");
  const index = discover(root, file);
  assert.equal(index.conflicts.length, 1);
  assert.equal(index.rows.find(row => row.rule.id === "execute").code[0].matched.length, 1);
  assert.equal(index.rows.at(-1).tests[0].file, "trace.test.ts");
  const report = compare(index, [{ file: "trace.test.ts", checks: ["probe"], passed: 1, traces: [{
    check: "probe", events: [{ kind: "contrast", input: "provider-extension", changed: false }],
  }] }]);
  assert.equal(report.rows.find(row => row.rule.id === "identity").status, "counterexample");
  assert.equal(report.rows.find(row => row.rule.id === "audit").status, "unobserved");
  assert.equal(report.reviewRequired, true);
  fs.appendFileSync(path.join(root, "talos.freeze.json"), " ");
  assert.throws(() => discover(root, file), /frozen/);
});

test("portfolio history remains distinct from repricing and requires the same cutoff for detail", t => {
  const { compare, discover } = require("../skill/scripts/interaction/semantic.cjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"dp-history-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const index = discover(root,path.resolve(__dirname,"../examples/interaction-isolation/talos-pms.json"));
  const snapshot = {book:"A",window:"09-12",at:11,unit:"EUR",correct:true};
  const strategy = {...snapshot,strategy:"one"};
  const first = {...strategy,kind:"trade",trade:12,net:9};
  const second = {...strategy,kind:"trade",trade:13,net:-3};
  function status(overrides) {
    const events = [{...snapshot,kind:"portfolio",net:6}, {...strategy,kind:"strategy",net:6},
      first, {...second,...overrides}];
    const rows = compare(index,[{file:"example.test.ts",checks:["detail"],passed:1,
      traces:[{check:"detail",events}]}]).rows;
    return Object.fromEntries(rows.map(row => [row.rule.id,row.status]));
  }
  const seen = status({});
  assert.equal(seen["trade-detail"],"observed");
  for (const id of ["normalization","mixed-positions","pricing-input"]) assert.equal(seen[id],"unobserved");
  for (const drift of [{book:"B"},{window:"08-12"},{at:12},{unit:"BTC"},{strategy:"two"},{trade:12}])
    assert.equal(status(drift)["trade-detail"],"partial");
  assert.equal(status({correct:false})["trade-detail"],"counterexample");
});

test("either quote can be chosen but provider, request, quote and fill cannot drift", () => {
  const { match } = require("../skill/scripts/interaction/semantic.cjs");
  const rule = require("../examples/interaction-isolation/talos.json").rules.find(x => x.id === "audit");
  const start = [
    { kind: "request", product: "spot", request: "r", multipleProviders: true },
    { kind: "quote", request: "r", provider: "A", quote: "1" },
    { kind: "quote", request: "r", provider: "B", quote: "2" },
    { kind: "compare", request: "r", first: "1", second: "2" },
  ];
  for (const [quote, provider] of [["1", "A"], ["2", "B"]]) {
    const selected = { request: "r", quote, provider };
    const events = [...start, { kind: "execute", ...selected }, { kind: "fill", ...selected, fill: "t" },
      { kind: "audit", ...selected, fill: "t" }];
    assert.equal(match(rule, events).complete, true);
    for (const [step, change] of [[4, { quote: "3" }], [5, { request: "s" }], [6, { fill: "u" }],
      [5, { provider: provider === "A" ? "B" : "A" }], [6, { provider: "C" }]]) {
      assert.equal(match(rule, events.with(step, { ...events[step], ...change })).complete, false);
    }
  }
});

test("generated observers read once, preserve results and expose a real negative control", t => {
  const { instrument } = require("../skill/scripts/interaction/observe.cjs");
  const { spawnSync } = require("node:child_process");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "observer-"));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const source = `import assert from 'node:assert/strict'
    let calls = 0
    function read() { calls++; return { count: 7, token: "hidden", get label() { throw Error("getter"); } } }
    const expect = value => ({ toMatchObject: expected => assert.equal(value.count, expected.count, String(value)) })
    expect(read()).toMatchObject({count:7})
    assert.equal(calls,1)`;
  const start = source.lastIndexOf("read()");
  const site = { start, end: start + 6, line: 5, check: "count", field: "read" };
  const run = mutation => spawnSync(process.execPath, ["--input-type=module", "-e",
    instrument(source, [site], "observed", mutation)], { cwd: work, encoding: "utf8" });
  assert.equal(run(null).status, 0);
  const output = JSON.parse(fs.readFileSync(path.join(work, "observed"), "utf8"));
  assert.deepEqual(output.events, [{ kind: "actual", field: "read.count", value: 7 }]);
  const negative = run(site);
  assert.equal(negative.status, 1);
  assert.match(negative.stderr, /DP_NEGATIVE_CONTROL/);
  assert.throws(() => instrument(source, [], "log"), /no safe observation sites/);
});

test("observed bindings fail closed on stale source and cannot mix unrelated fields", () => {
  const { validate, compare } = require("../skill/scripts/interaction/semantic.cjs");
  const doc = structuredClone(require("../examples/interaction-isolation/analytics.json"));
  const rule = validate(doc).rules.find(x => x.id === "profiles");
  const { file, source, check } = rule.from;
  const index = { rows: [{ rule, tests: [] }] };
  const events = rule.events.slice(0, 2).map((e,i) => ({ ...e, value: i ? "B" : "A" }));
  const suite = { file, generator: { source }, passed: 1, checks: [check], traces: [{ check, events }] };
  const status = () => compare(index, [suite]).rows[0].status;
  assert.equal(status(), "partial");
  events[1].value = "A";
  assert.equal(compare(index, [suite]).rows[0].witness.positions.length, 1);
  events[0].line++;
  assert.equal(status(), "unobserved");
  suite.generator.source = "b".repeat(64);
  assert.throws(status, /stale/);
  delete rule.from;
  assert.throws(() => validate(doc), /raw event/);
});

test("automatic observation requires an explicit trusted profile", async t => {
  const { isolate } = require("../skill/scripts/interaction/isolate.cjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "unreviewed-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, "adapter.cjs");
  fs.writeFileSync(file, 'exports.prepare = () => { throw Error("unexpected execution") }');
  await assert.rejects(isolate(root, file, { index: {} }), /no reviewed/);
  require(file).observe = async () => [{ traces: [{}] }];
  await assert.rejects(isolate(root, file, { index: {} }), /missing validated/);
  const unsupported = { status: "unsupported", reason: "ambiguous replay", counts: { paths: 2, truncated: false } };
  for (const result of [[], { ...unsupported, counts: { paths: -1 } }, { ...unsupported, traces: [{}] }]) {
    require(file).observe = async () => result;
    await assert.rejects(isolate(root, file, { index: {} }), /missing validated/);
  }
  require(file).observe = async () => { throw Error("no supported replay"); };
  await assert.rejects(isolate(root, file, { index: {} }), /observe: no supported replay/);
});

test("interaction help describes the frozen pair and scan-only results explicitly disclaim verification", t => {
  const { spawnSync } = require("node:child_process");
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"dp-leads-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const cli = (...args) => spawnSync(process.execPath,
    [path.resolve(__dirname,"../skill/scripts/capture-interaction.cjs"),...args],{encoding:"utf8"});
  for (const option of ["--help","-h"]) {
    const answer = cli(option);
    assert.equal(answer.status,0);
    assert.equal(answer.stderr,"");
    for (const word of ["Usage:","--observe auto","--complete","RULES.freeze.json","SHA-256","claim strings"])
      assert.ok(answer.stdout.includes(word));
  }
  assert.equal(cli("--help","--isolate",root).status,1);
  const file = path.resolve(__dirname,"../examples/interaction-isolation/white-label.json");
  for (let n=0;n<6;n++) fs.writeFileSync(path.join(root,n+".ts"),
    'throw Error("customer hedge rule symbol must never execute")');
  const result = cli("--map",file,"--isolate",root);
  assert.equal(result.status,0);
  assert.equal(result.stderr,"");
  const report = JSON.parse(result.stdout);
  assert.equal(report.mode,"scan-only");
  assert.equal(report.verified,false);
  assert.match(report.notice,/只是线索，没有验证/);
  const first = report.mapping.rows.find(r=>r.rule.id==="R1");
  assert.equal(first.code.length,5);
  assert.equal(first.status,"unmeasured");
  assert.equal(first.verified,false);
  assert.equal(first.notice,report.notice);
  assert.equal(first.witness,null);
  assert.equal(report.mapping.traces,0);
});

test("Vitest reports distinguish incomplete observations from failures", () => {
  const {checkedSuite} = require("../examples/interaction-isolation/katanaview.cjs");
  const file = "packages/ledger/src/journal-stats.test.ts";
  const name = path.resolve(file);
  const suite = assertionResults => checkedSuite({testResults:[{name,assertionResults}]},process.cwd(),file,false);
  assert.throws(()=>checkedSuite({testResults:[]},process.cwd(),file,false),/missing from test report/);
  assert.throws(()=>suite([]),/no reported checks/);
  assert.throws(()=>suite([{status:"pending"}]),/skipped or pending/);
  assert.throws(()=>suite([{status:"failed"}]),/failing checks/);
  assert.deepEqual(suite([{title:"result",status:"passed"}]),{file,passed:1,checks:["result"]});
});

test("an incomplete mapped suite preserves separate validated witnesses without producing a green result", t => {
  const {spawnSync} = require("node:child_process");
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"dp-partial-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const adapter = path.join(root,"adapter.cjs");
  const map = path.resolve(__dirname,"../examples/interaction-isolation/analytics.json");
  const rules = JSON.parse(fs.readFileSync(map)).rules;
  const missing = rules.find(r=>r.id==="daily").from.file;
  const suites = new Map();
  for (const {from,events} of rules) {
    const {file,source,check} = from;
    if (file===missing) continue;
    if (!suites.has(file)) suites.set(file,{file,passed:0,checks:[],traces:[],generator:{source,negative:{rejected:true}}});
    const row=suites.get(file);
    row.passed++;
    row.checks.push(check);
    row.traces.push({check,events:events.map((e,i)=>({...e,value:typeof e.value==="string" && e.value.startsWith("$") ? i+1 : e.value}))});
  }
  const incomplete = {status:"incomplete",incompleteSuites:[{file:missing,reason:"missing from test report"}],
    isolation:[...suites.values()]};
  const run = data => {
    fs.writeFileSync(adapter,"exports.observe = () => ("+JSON.stringify(data)+")");
    return spawnSync(process.execPath,[path.resolve(__dirname,"../skill/scripts/capture-interaction.cjs"),
      "--isolate",root,"--map",map,"--adapter",adapter,"--observe","auto","--complete","start"],{encoding:"utf8"});
  };
  const child = run(incomplete);
  assert.equal(child.status,1);
  assert.equal(child.stderr,"");
  const report=JSON.parse(child.stdout);
  assert.equal(report.ok,false);
  assert.equal(report.error.code,"EXPLORATION_BLOCKED");
  const {status,incompleteSuites,isolation,mapping,completion}=report.error.details;
  assert.equal(status,"incomplete");
  assert.equal(completion,undefined);
  assert.deepEqual(incompleteSuites,[{...incomplete.incompleteSuites[0],rules:["daily","symbol"]}]);
  assert.equal(isolation.length,2);
  assert.equal(mapping.traces,4);
  for (const row of mapping.rows.filter(r=>r.rule.from.file===missing)) {
    assert.equal(row.status,"unmeasured");
    assert.equal(row.witness,null);
    assert.equal(row.incompleteSuite.file,missing);
  }
  assert.equal(mapping.rows.find(r=>r.rule.id==="parent").status,"observed");
  const duplicate = {...incomplete,incompleteSuites:[{file:isolation[0].file,reason:"missing"}]};
  assert.match(run(duplicate).stderr,/invalid incomplete suite/);
  incomplete.isolation[0].generator.negative.rejected=false;
  assert.match(run(incomplete).stderr,/missing validated observations/);
});

test("blocked observation retains candidates and unmeasured claims without running another profile", t => {
  const { spawnSync } = require("node:child_process");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "no-replay-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const kernel = path.resolve(__dirname, "../skill/scripts/capture-interaction.cjs");
  const adapter = path.resolve(__dirname, "../examples/interaction-isolation/katanaview.cjs");
  const file = path.join(root, "rules.json");
  const rule = { id: "shipping", claim: "delivery scheduled", scope: "one shipment",
    source: "https://example.org/help", section: "Delivery", basis: "documented",
    terms: [["delivery"]], events: [{ kind: "scheduled", id: "$shipment" }] };
  fs.writeFileSync(file, JSON.stringify({ entry: "https://example.org", rules: [rule] }));
  fs.mkdirSync(path.join(root, "e2e/journeys"), { recursive: true });
  for (const name of ["app.ts", "okx.ts", "delivery.spec.ts"])
    fs.writeFileSync(path.join(root, "e2e/journeys", name), 'throw Error("delivery must never execute")');
  fs.writeFileSync(path.join(root, "delivery.ts"), 'throw Error("delivery must never execute")');
  for (const profile of ["auto", "simulate", ""]) {
    const child = spawnSync(process.execPath, [kernel, "--isolate", root, "--map", file,
      "--adapter", adapter, "--observe", "auto"], { encoding: "utf8", env: { ...process.env, DP_KV_UI: profile } });
    assert.equal(child.status, 1);
    assert.equal(child.stderr, "");
    const report = JSON.parse(child.stdout);
    assert.equal(report.schema, "design-pipeline.cli-result.v1");
    assert.equal(report.ok, false);
    assert.equal(report.error.code, "EXPLORATION_BLOCKED");
    const { status, reason, counts, mapping, isolation } = report.error.details;
    assert.equal(status, "unsupported");
    assert.equal(reason, profile ? "no supported replay" : "no matching reviewed tests");
    assert.deepEqual(counts, profile ? { units: 0, specs: 1, paths: 0, truncated: false } : { selected: 0 });
    assert.deepEqual(isolation, []);
    assert.equal(mapping.traces, 0);
    assert.equal(mapping.reviewRequired, true);
    assert.equal(mapping.authority.status, "candidates");
    const [row] = mapping.rows;
    assert.equal(row.code[0].file, "delivery.ts");
    assert.equal(row.tests[0].executed, 0);
    assert.equal(row.status, "unmeasured");
    assert.equal(row.witness, null);
    assert.equal(row.counter, null);
    assert.deepEqual(row.next, rule.events[0]);
    assert.equal(row.binding.uiStatus, "unbound");
  }
});

test("simulation declines an unrelated enum before staging and keeps runner failures separate", async t => {
  const { spawnSync } = require("node:child_process");
  const { supportsOrderFlow } = await import("../examples/interaction-isolation/ui/order-flow.mjs");
  const ticket = (field, value, label = "下单面板") => supportsOrderFlow({route:{label}, port:{field,value}});
  for (const tif of ["post_only","IOC","FOK"]) assert.equal(ticket("tif",tif), true);
  assert.equal(ticket("tif","GTC"),false);
  assert.equal(ticket("tif","IOC","Overview"),false);
  assert.equal(ticket("trigger","IOC"),false);

  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "dp-unrelated-")));
  t.after(() => fs.rmSync(root, { recursive:true, force:true }));
  function write(name, source) {
    fs.mkdirSync(path.dirname(path.join(root,name)), {recursive:true});
    fs.writeFileSync(path.join(root,name),source);
  }
  write("rules.json", JSON.stringify({entry:"https://example.org", rules:[{
    id:"pricing", claim:"choose valuation input", scope:"one portfolio", basis:"documented",
    source:"https://example.org/help", section:"Pricing", terms:[["mark"]], events:[{kind:"priced"}]
  }]}));
  write("src/panels/choice-model.test.ts", 'describe("下单面板",()=>{it("choice",()=>{' +
    'expect(draft({trigger:"mark"})).toEqual({value:1});' +
    'expect(draft({trigger:"last"})).toEqual({value:2})})})');
  write("e2e/journeys/app.ts", "throw Error('must not run')");
  write("e2e/journeys/okx.ts", "throw Error('must not run')");
  write("e2e/journeys/choice.spec.ts", `import {test, openApp} from "./okx"
    import {addPanel} from "./app"
    test("choice", async ({page,rig}) => {
      await openApp(page)
      await addPanel(page, "下单面板")
    })`);
  const cli = mode => spawnSync(process.execPath, [
    path.resolve(__dirname,"../skill/scripts/capture-interaction.cjs"), "--isolate",root,
    "--map",path.join(root,"rules.json"), "--adapter",path.resolve(__dirname,"../examples/interaction-isolation/katanaview.cjs"),
    "--observe","auto","--complete","start"
  ], { encoding:"utf8", env:{...process.env,DP_TRUSTED_TEST_SHA256:"",DP_KV_UI:mode} });
  const blocked = cli("simulate");
  assert.equal(blocked.status,1);
  assert.equal(blocked.stderr,"");
  const {error} = JSON.parse(blocked.stdout);
  assert.equal(error.code,"EXPLORATION_BLOCKED");
  assert.equal(error.details.reason,"unsupported simulated ticket");
  assert.equal(error.details.counts.paths,1);
  assert.equal(error.details.completion.phase,"implement");
  assert.equal(error.details.mapping.rows[0].status,"unmeasured");
  assert.deepEqual(error.details.isolation,[]);
  // Auto is read-only and may stage the same enum. A runner with no report must fail loudly.
  for (const file of ["lingui.config.ts","scripts/message-classes-plugin.ts","scripts/test-html-element.ts"]) write(file,"");
  write("node_modules/vitest/vitest.mjs", 'throw Error("runner failed before report")');
  const failed = cli("auto");
  assert.equal(failed.status,1);
  assert.equal(failed.stdout,"");
  assert.match(failed.stderr,/runner failed before report/);
});

test("authority discovery links only stable store keys, keeps competing origins and filters non-production evidence", t => {
  const { discover } = require("../skill/scripts/interaction/semantic.cjs");
  const { discoverAuthority } = require("../skill/scripts/interaction/authority.cjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "authority-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, code) => fs.writeFileSync(path.join(root, file), code);
  const rule = { id: "basket", terms: [["basket", "购物篮"]], claim: "restore basket", basis: "documented",
    source: "https://example.org/help", section: "Basket", scope: "same user", events: [{ kind: "restore" }] };
  write("rules.json", JSON.stringify({ entry: "https://example.org", rules: [rule],
    conflicts: [{ term: "basket", context: "unrelated", reason: "different concept" }] }));
  write("save.ts", "const KEY = 'basket'\nlocalStorage.setItem(KEY, 'never-emit-this')\nthrow Error('must not run')");
  write("load.ts", "export const basket = localStorage.getItem('basket')");
  write("other.ts", "sessionStorage.setItem('basket', data)");
  write("view.tsx", "import { basket } from './load'\nconst cache = new Map(basket)\nrenderBasket(cache)");
  write("search.ts", "stream.subscribe('购物篮')");
  write("blocked.ts", "unrelated.subscribe('basket')");
  write("comment.ts", "/*\nfetch('basket')\n*/");
  for (const file of ["mock.ts", "basket.test.ts", "fixtures.ts", "fake-data.ts", "demo.ts"])
    write(file, "localStorage.setItem('basket', 'fake')");
  const index = discover(root, path.join(root, "rules.json"));
  const result = discoverAuthority(root, index);
  const [{ candidates, links, conflicts }] = result.rows;
  assert.equal(result.status, "candidates");
  assert.equal(result.reviewRequired, true);
  assert.deepEqual(new Set(candidates.map(c => c.file)), new Set(["save.ts", "load.ts", "other.ts", "view.tsx", "search.ts"]));
  assert.deepEqual(new Set(candidates.map(c => c.role)), new Set(["read", "write", "source", "cache", "projection"]));
  assert.deepEqual(candidates.find(c => c.role === "source").matched, ["购物篮"]);
  const writer = candidates.find(c => c.file === "save.ts");
  assert.equal(writer.line, 2);
  assert.equal(writer.sha256, require("node:crypto").createHash("sha256").update(fs.readFileSync(path.join(root, "save.ts"))).digest("hex"));
  assert.equal(writer.key, "basket");
  const keyed = links.filter(link => link.via === "same-store-key");
  assert.equal(keyed.length, 1);
  assert.equal(candidates[keyed[0].from], writer);
  assert.equal(candidates[keyed[0].to].file, "load.ts");
  assert.ok(links.some(link => link.via === "relative-import" && candidates[link.to].file === "view.tsx"));
  assert.ok(conflicts.some(c => c.kind === "different-stores"));
  assert.ok(!JSON.stringify(result).includes("never-emit-this"));
});

test("authority discovery distinguishes SQL from a projection and never joins unresolved keys", t => {
  const { discoverAuthority } = require("../skill/scripts/interaction/authority.cjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "authority-sql-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, code) => fs.writeFileSync(path.join(root, file), code);
  write("store.sql", "INSERT INTO baskets(id) VALUES (?)\nSELECT id FROM baskets");
  write("a.ts", "const basket = localStorage.getItem(KEY)");
  write("b.ts", "localStorage.setItem(KEY, basket)");
  write("card.ts", "renderBadge(count)");
  for (let n = 0; n < 10; n++) write("view" + n + ".tsx", "renderBadge(count)");
  const index = { conflicts: [], rows: ["basket", "badge"].map(id => ({ code: [], rule: { id, terms: [[id]] } })) };
  const { rows: [basket, badge] } = discoverAuthority(root, index);
  assert.equal(basket.links.length, 1);
  const [{ from, to }] = basket.links;
  assert.equal(basket.candidates[from].signal, "insert");
  assert.equal(basket.candidates[to].signal, "select");
  assert.equal(basket.candidates[to].key, "baskets");
  assert.deepEqual(basket.conflicts.map(c => c.kind), ["unresolved-key"]);
  assert.ok(badge.candidates.every(c => c.role === "projection"));
  assert.equal(badge.candidates.length, 5);
  assert.equal(badge.omitted, 6);
  assert.deepEqual(badge.conflicts.map(c => c.kind), ["no-origin"]);
});

test("authority discovery stops at the semantic conflict limit and reports truncation", t => {
  const { discover, walkSources } = require("../skill/scripts/interaction/semantic.cjs");
  const { discoverAuthority } = require("../skill/scripts/interaction/authority.cjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "authority-bound-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const rule = { id: "count", terms: [["count"]], claim: "read count", basis: "documented",
    source: "https://example.org/help", section: "Quantity", scope: "basket", events: [{ kind: "read" }] };
  const file = path.join(root, "map.json");
  fs.writeFileSync(file, JSON.stringify({ entry: "https://example.org/", rules: [rule],
    conflicts: [{ term: "count", context: "timer", reason: "different quantity" }] }));
  for (let i = 0; i < 51; i++) fs.writeFileSync(path.join(root, "src" + i + ".ts"), "timer.subscribe('count')");
  const index = discover(root, file);
  assert.deepEqual(walkSources(root, () => {}), index.stats);
  assert.equal(index.conflicts.length, 50);
  const result = discoverAuthority(root, index);
  assert.equal(result.stats.truncated, true);
  assert.equal(result.rows[0].candidates.length, 0);
});

// A second domain. Both warehouses can change the observed total. A display
// preference varies independently, without changing that total.
function warehouseContrast() {
  const points = [[2,3,1],[2,7,1],[5,7,1],[5,7,2],[5,3,2]];
  function execute(reverse = false, drop = false, cache = false) {
    let previous;
    return points.map(([east,west,style], index) => {
      const sources = [east, west].map((stock, i) => ({id:["east","west"][i], entity:"sku-4",
        unit:"cases", data:{stock, style:i ? style : 1}}));
      const inStock = east + (drop && index === 1 ? points[0][1] : west);
      const projection = {stock:cache && index === 1 ? previous : inStock};
      previous = inStock;
      return { sources:reverse ? sources.reverse() : sources, model:{inStock}, projection,
        intervention:index === 1 ? drop ? "lostUpdate" : cache ? "staleProjection" : undefined : undefined };
    });
  }
  return {dimensions:{stock:"cases"},samples:execute(), reversed:execute(true),
    faults:{lostUpdate:execute(false,true),staleProjection:execute(false,false,true)}};
}

test("authority binding infers a business reduction, detects dropped input and stale view", () => {
  const { measures, inspect } = require("../skill/scripts/interaction/binding.cjs");
  const rule = {source:"https://warehouse.example/", basis:"documented", section:"Inventory",
    claim:"Total stock across locations", terms:[["inventory","stock"]]};
  const [measure] = measures([{rule}], rule);
  assert.deepEqual(measure, {concept:"stock",operation:"sum"});
  const result = inspect(warehouseContrast(), measure, "cases");
  assert.equal(result.status, "bound");
  assert.deepEqual([result.input,result.model,result.projection], ["stock","inStock","stock"]);
  assert.deepEqual(result.expected,[5,9,12,12,8]);
  assert.deepEqual(result.rejected.lostUpdate,{index:1,expected:9,actual:5});
  assert.deepEqual(result.rejected.staleProjection,{index:1,expected:9,actual:5});
  const conflict = {...rule,claim:"Maximum stock by location"};
  assert.equal(measures([{rule},{rule:conflict}],rule)[0].operation,"ambiguous");
  assert.throws(() => measures([], {measures:[{concept:"stock",operation:"random"}]}),/invalid/);
});

test("authority binding rejects aliases, wrong unit, identity mixing and ineffective controls", () => {
  const { inspect } = require("../skill/scripts/interaction/binding.cjs");
  const inspectStock = c => inspect(c,{concept:"stock",operation:"sum"},"cases");
  const c = warehouseContrast();
  assert.equal(inspect(c,{concept:"stock",operation:"sum"},"boxes").status,"identity-conflict");
  for (const key of ["id","unit","entity"]) {
    const bad = warehouseContrast();
    bad.samples[1].sources[0][key] = key === "id" ? "west" : "other";
    assert.throws(() => inspectStock(bad),/identities/);
  }
  assert.equal(inspectStock({...c,reversed:c.samples}).status,"missing-reversal");
  const wrong = warehouseContrast();
  wrong.faults.staleProjection[2].sources[0].data.stock = 300;
  assert.throws(() => inspectStock(wrong),/unpaired/);
  for (const name of ["staleProjection","lostUpdate"]) {
    const survived = warehouseContrast();
    survived.faults[name] = survived.samples;
    assert.equal(inspectStock(survived).status,"ineffective-control");
  }
  const swapped = warehouseContrast();
  swapped.reversed[2].model.inStock++;
  assert.equal(inspectStock(swapped).status,"unresolved");
  const alias = warehouseContrast();
  for (const frame of [...alias.samples,...alias.reversed]) frame.projection.cachedStock = frame.projection.stock;
  assert.equal(inspectStock(alias).status,"ambiguous");
  const short = warehouseContrast();
  short.faults.lostUpdate.length = 2;
  assert.throws(() => inspectStock(short),/unpaired/);
  const amount = warehouseContrast();
  amount.dimensions.stock = "grams";
  assert.equal(inspectStock(amount).status,"unresolved");
  const placebo = warehouseContrast();
  for (const frame of [...placebo.samples,...placebo.reversed]) for (const s of frame.sources) s.data.style = 1;
  assert.equal(inspectStock(placebo).status,"unresolved");
});

test("visible scalar binding requires a single restored entity and rejects stale UI, mirrors and aliases", () => {
  const { compareVisible } = require("../skill/scripts/interaction/binding.cjs");
  const frames = warehouseContrast().samples.map(({sources,model},i) => ({
    sources, id:"dashboard", epoch:Number(i>=2), cells:[41,model.inStock],
  }));
  const extra = structuredClone(frames.at(-1));
  extra.sources[0].data.stock++;
  extra.cells[1]++;
  frames.push(extra);
  const verify = data => compareVisible(data, {concept:"stock", operation:"sum"});
  assert.equal(verify(frames).cell,1);
  assert.equal(verify(frames).status,"observed");
  const stale = structuredClone(frames);
  stale[2].cells = stale[1].cells;
  assert.equal(verify(stale).status,"unresolved");
  assert.equal(verify(frames.map(f => ({...f,cells:[...f.cells,f.cells[1]]}))).status,"ambiguous");
  assert.equal(verify(frames.map(f => ({...f,cells:[f.sources[0].data.stock]}))).status,"unresolved");
  const wrong = structuredClone(frames);
  wrong[2].id = "another";
  assert.equal(verify(wrong).status,"incomplete");
  const changed = structuredClone(frames);
  changed[2].sources.pop();
  assert.equal(verify(changed).status,"identity-conflict");
});

test("automatic binding requires an executed peer, live origin and current digest without promoting the rule", () => {
  const { bind } = require("../skill/scripts/interaction/binding.cjs");
  const hash = input => require("node:crypto").createHash("sha256").update(input).digest("hex");
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"authority-bind-"));
  try {
    fs.writeFileSync(path.join(root,"stock.test.js"),"suite");
    fs.writeFileSync(path.join(root,"stock.js"),"subscribe");
    const rule = {id:"inventory", source:"https://warehouse.example/", basis:"documented",
      section:"Inventory", claim:"Total stock across locations", terms:[["inventory","stock"]]};
    const file = "stock.test.js", source = hash("suite");
    const row = { rule, status:"unobserved", tests:[{file,sha256:source,missing:[]}] };
    const site = {file:"stock.js",line:1,role:"source",sha256:hash("subscribe")};
    const mapping = { rows:[row], unit:"cases", authority:{rows:[{id:rule.id,candidates:[site]}]} };
    const suite = { file, generator:{source,negative:{rejected:true}}, traces:[{ check:"native" }],
      contrast:{...warehouseContrast(),profile:hash("port"),origins:["stock.js:1"]} };
    const result = () => bind(root,mapping,[suite]).rows[0].binding;
    assert.equal(result().status,"bound");
    assert.equal(result().uiStatus,"unmeasured");
    assert.equal(row.status,"unobserved");
    site.line = 3;
    assert.equal(result().status,"origin-unresolved");
    site.line = 1;
    row.tests[0].missing = ["stock"];
    assert.equal(result().status,"unmeasured");
    row.tests[0].missing = [];
    rule.from = {file,source,check:"other"};
    assert.equal(result().status,"unmeasured");
    delete rule.from;
    fs.writeFileSync(path.join(root,"stock.js"),"changed");
    assert.throws(result,/stale authority/);
    fs.writeFileSync(path.join(root,file),"changed");
    assert.throws(result,/stale or unvalidated/);
  } finally {
    fs.rmSync(root,{recursive:true,force:true});
  }
});

test("preference discovery intersects edit, restart and undo without exporting storage values", () => {
  const { retainedFields } = require("../skill/scripts/interaction/storage.cjs");
  const snapshot = (view, clock) => [{store:"localStorage",key:"archive",
    value:JSON.stringify({preferences:[{"a/b":view}], clock, token:view})}];
  const a = snapshot("list",1), b = snapshot("timeline",2), c = snapshot("timeline",3), d = snapshot("list",4);
  assert.deepEqual(retainedFields(a,b,c,d), {incomplete:false,
    found:[{store:"localStorage",key:"archive",field:"/preferences/0/a~1b"}]});
  assert.deepEqual(retainedFields(a,b,d,d).found, []);
  assert.deepEqual(retainedFields(a,b,c,c).found, []);
});

test("reviewed suite routing keeps pinned cases narrow and refuses keyword-only UI activation", () => {
  const {selectReviewed} = require("../examples/interaction-isolation/katanaview.cjs");
  const analytics = require("../examples/interaction-isolation/analytics.json");
  const file = "src/panels/kit/market/aggregate-book.test.ts";
  const reviewed = analytics.rules.map(rule => ({rule,tests:[{file,missing:[]}]}));
  const selected = selectReviewed(__dirname,{rows:reviewed});
  assert.equal(selected.files.length,3);
  assert.equal(selected.contrast,false);
  assert.ok(!selected.files.includes(file));
  const rule = require("../examples/interaction-isolation/quotes.json").rules[0];
  const loose = {rule,tests:[{file,missing:["book"]}]};
  assert.deepEqual(selectReviewed(__dirname,{rows:[loose]}),{files:[],contrast:false});
  const complete = {rule,tests:[{file,missing:[]}]};
  assert.deepEqual(selectReviewed(__dirname,{rows:[complete]}),{files:[file],contrast:true});
  assert.throws(() => selectReviewed(__dirname,{rows:[{rule:{from:{file:"unknown"}}}]}),/outside reviewed/);
});

test("input ports pair only reviewed literals in the same case, call, argument and field", () => {
  const ts = require("typescript");
  const { ports } = require("../skill/scripts/interaction/ports.cjs");
  const source = `test("dispatch", () => {
    const a = sample({ units:2, hidden:{token:1}, other:{units:8} })
    const b = sample({ units:11, hidden:{token:2} })
    const expected = sample({ units:500 })
    other({ units:7 })
    sample({}, { units:80 })
    expect(a).toEqual(expected)
    expect(b).toEqual(sample({units:101}))
    page.evaluate({units:6})
    page.evaluate({units:9})
    for (const i of [1]) sample({ units:100 })
    setTimeout(() => sample({ units:105 }))
  })
  test("receipt", () => { sample({units:13}) })`;
  const values = ports(ts, source, ["units", "token"]);
  assert.deepEqual(values.map(p => [p.call, p.field, p.line, p.value, p.siblingLine, p.replacement]), [
    ["sample", "units", 2, 2, 3, 11], ["sample", "units", 3, 11, 2, 2],
  ]);
  assert.deepEqual(ports(ts, source, ["units;run()"]), []);
  const stages = `it("availability", () => {
    const rows = [stage({units:2, code:"idle"}), stage({units:8, code:"in_transit"})]
    expect(rows).toHaveLength(2)
  })`;
  const hits = ports(ts, stages, ["units", "In transit"]);
  assert.deepEqual(hits.map(p => [p.matchedBy,p.value,p.replacement]), [
    ["value","in_transit","idle"], ["field",2,8], ["field",8,2],
  ]);
  assert.deepEqual(ports(ts, stages, ["transit"]), []);
});

test("a sibling input changes an actual at a failing original assertion and recovers across domains", t => {
  const ts = require("typescript");
  const { spawnSync } = require("node:child_process");
  const { intervene } = require("../skill/scripts/interaction/ports.cjs");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "ports-"));
  t.after(() => fs.rmSync(work, { recursive:true, force:true }));
  const file = "suite.mjs", name = path.join(work, file);
  const harness = `import assert from 'node:assert/strict'
    const expect = value => ({toBe: expected => assert.equal(value,expected)})
    function it(check, fn) {
      try { fn(); console.log(JSON.stringify({check})) }
      catch (e) { process.exitCode = 1; console.log(JSON.stringify({check,message:e.message})) }
    }
    it("unrelated", () => { expect(Math.floor(2)).toBe(2) })
  `;
  function run(selected, negative = false) {
    assert.deepEqual(selected, [file]);
    const p = spawnSync(process.execPath, [file], { cwd:work, encoding:"utf8" });
    assert.equal(p.status, Number(negative), p.stderr);
    const rows = p.stdout.trim().split("\n").map(line => JSON.parse(line));
    if (negative) return rows.filter(x => x.message).map(x => ({ ...x, file }));
    return [{file, passed:rows.length, checks:rows.map(x => x.check)}];
  }
  function sample(source, term, runner = run, start) {
    fs.writeFileSync(name, harness + source);
    const result = intervene({ ts, work, file, terms:[term], run:runner, start });
    assert.equal(fs.readFileSync(name, "utf8"), harness + source);
    assert.deepEqual(fs.readdirSync(work), [file]);
    return result;
  }
  const shipment = `it("shipping", () => {
    const weigh = items => items.reduce((sum,x) => sum + Number(x.mass),0)
    const kg = weigh([{mass:"2"}, {mass:"11"}])
    expect(kg).toBe(13)
  })`;
  const weather = `it("weather", () => {
    const read = degrees => degrees
    const a = read(-4)
    const b = read(10)
    const mean = (a + b) / 2
    expect(mean).toBe(3)
  })`;
  for (const [body, term, field, before, after] of [
    [shipment,"mass","kg",13,22], [weather,"degrees","mean",3,10],
  ]) {
    const result = sample(body, term);
    assert.equal(result.status, "sensitive", JSON.stringify(result));
    assert.equal(result.restored, true);
    assert.equal(result.negative.rejected, true);
    assert.deepEqual(result.changes, [{ line:result.negative.line, field, before, after }]);
  }
  assert.equal(sample(shipment, "missing", () => assert.fail("unsupported suite ran")).status, "unsupported");
  const start = (harness + shipment).indexOf('"11"');
  const second = sample(shipment, "mass", run, start);
  assert.equal(second.status, "sensitive");
  assert.equal(second.port.start, start);
  assert.equal(second.changes[0].after, 4);
  let calls = 0;
  const stale = sample(shipment, "mass", () => { calls++; }, start + 1);
  assert.equal(stale.status, "unsupported");
  assert.equal(calls, 0);
  const noEffect = shipment.replace("expect(kg)", "expect(Math.min(kg,13))");
  assert.equal(sample(noEffect, "mass").status, "inconclusive");
  const unrelated = shipment.replace("expect(kg).toBe(13)", "expect(Math.min(kg,13)).toBe(13); if (kg > 20) assert.fail('later')");
  assert.equal(sample(unrelated, "mass").status, "inconclusive");
  const duplicate = sample(weather, "degrees", (files, neg) => {
    const rows = run(files, neg);
    return neg ? [...rows, ...rows] : rows;
  });
  assert.equal(duplicate.status, "inconclusive");
  const drift = sample(shipment, "mass", (files, neg) => {
    if (!fs.readFileSync(name, "utf8").includes("__dpActual")) throw Error("restored runner failed");
    return run(files, neg);
  });
  assert.equal(drift.status, "inconclusive");
  assert.equal(drift.restored, false);
});

test("a second product yields a unique reversible enum and an imported navigation prefix", t => {
  const ts = require("typescript");
  const { discoverReplay, verifySources, optionPair, linkProbes } = require("../skill/scripts/interaction/replay.cjs");
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "dp-path-")));
  t.after(() => fs.rmSync(root, {recursive:true,force:true}));
  const unit = 'describe("Shipping: schedule",()=>{it("slot",()=>{' +
    'expect(prepare({mode:"standard"})).toEqual({speed:1});' +
    'expect(prepare({mode:"next_day"})).toEqual({speed:2})})})';
  const spec = `import {test,home,open as navigate,select} from "./kit"
    test("another task", async ({page, demo})=>{
      const dangerous = () => process.exit()
      await home(page)
      await navigate(page)
      await select(page, "Shipping")
      await dangerous()
    })`;
  const policy = { modules:{"kit.ts":{open:0,select:1}}, fixture:"kit.ts", boot:"home",key:"demo",
    unit:f=>f.endsWith(".test.ts"), spec:f=>f.endsWith(".spec.ts") };
  const index = {rows:[{rule:{terms:[["next day"]]}}]};
  const scan = () => discoverReplay(ts, root, index, policy);
  const file = path.join(root, "one.spec.ts");
  fs.writeFileSync(path.join(root,"kit.ts"), "throw new Error('do not import at discovery')");
  fs.writeFileSync(path.join(root,"shipping.test.ts"), unit);
  fs.writeFileSync(file, spec);
  const found = scan();
  verifySources(root, found);
  assert.deepEqual(found.route.steps.map(s=>[s.name,s.args]), [["open",[]],["select",["Shipping"]]]);
  assert.equal(found.port.field, "mode");
  assert.equal(found.port.replacement, "standard");
  const options = ["Standard", "Express (next-day)"];
  assert.deepEqual(optionPair(options,found.port), [...options].reverse());
  assert.equal(optionPair([...options,"next day"],found.port),null);
  assert.equal(optionPair(["Standard","Not next day"],found.port),null);
  assert.equal(optionPair(["Standard"],found.port),null);
  const {file:unitFile, source, route, port} = found;
  const observation = {line:port.line, field:"prepare.mode", value:port.value};
  const sample = {file:unitFile, generator:{source}, traces:[{check:port.check, events:[observation]}],
    replay:{route, intervention:{
      status:"sensitive", restored:true, file:unitFile, source, port,
      changes:[{line:port.line, field:observation.field, before:port.value, after:port.replacement}],
      negative:{line:port.line, check:port.check, rejected:true}},
      result:{status:"reversible", observed:["Standard",options[1],"Standard",options[1]], control:"Priority",
        recovery:"control-unavailable",completed:route.steps.map(x=>x.line)}}};
  const report = {rows:[{...index.rows[0],status:"unobserved"},{rule:{terms:[["refund"]]}}]};
  linkProbes(root, report, [sample]);
  assert.equal(report.rows[0].status,"unobserved");
  assert.equal(report.rows[0].probes[0].cold,"control-unavailable");
  assert.equal(report.rows[1].probes,undefined);
  for (const corrupt of [
    r => { r.intervention.restored = false; }, r => { r.intervention.negative.line++; },
    r => { r.result.observed[2] = options[1]; }, r => { r.result.recovery = "retained"; },
    r => { r.result.completed.pop(); },
  ]) {
    const bad = structuredClone(sample);
    corrupt(bad.replay);
    assert.throws(()=>linkProbes(root,report,[bad]), /unconfirmed/);
  }
  for (const invalid of [spec.replace("./kit","./decoy"), spec.replace("await navigate","await dangerous(); await navigate"),
    spec.replace('"Shipping"', "dynamic()"),spec.replace("await navigate","if (active) await navigate"),
    spec.replace("demo","other"),spec.replace("await navigate","await page.evaluate(payload);await navigate")]) {
    fs.writeFileSync(file, invalid);
    assert.equal(scan().status, "unsupported");
    assert.throws(() => verifySources(root,found),/changed replay source/);
  }
  fs.writeFileSync(file, spec);
  fs.writeFileSync(path.join(root,"two.spec.ts"), spec.replace("await navigate(page)",""));
  assert.equal(scan().reason,"ambiguous replay");
  fs.writeFileSync(path.join(root,"two.spec.ts"),spec);
  assert.equal(scan().status,"candidate");
  fs.appendFileSync(path.join(root,"kit.ts"),"\n");
  assert.throws(() => verifySources(root,found),/changed replay source/);
  const next = scan();
  fs.appendFileSync(path.join(root,"shipping.test.ts"),"\n");
  assert.throws(() => verifySources(root,next),/changed replay source/);
});

test("operation evidence links every receipt independently across a restart and negative controls", () => {
  const { correlate } = require("../skill/scripts/interaction/outcome.cjs");
  const intent = {owner:"supplier",entity:"item",operation:"dispatch",qty:"0.30"};
  const sent = [{...intent, id:"parcel", qty:"0.3"}];
  const receipts = ["0.1","0.2"].map((qty, i) => ({id:"parcel",receipt:"part-" + i,qty,role:"carrier"}));
  const saved = () => receipts.map(row => ({...row,owner:"supplier",entity:"item"})).reverse();
  const sample = {intent, sent, receipts, ledger:saved(), cold:saved(), restored:saved(),
    duplicate:saved(), ui:structuredClone(receipts), empty:[], foreign:[], resent:[],
    expectedRole:"carrier",store:[1,2].map(pid => ({pid,fileId:"original",integrity:["ok"]}))};
  const original = structuredClone(sample);
  const proof = correlate(sample);
  assert.equal(proof.status,"observed");
  assert.equal(proof.receipts,2);
  assert.equal(proof.negative.length,7);
  assert.deepEqual(sample,original);

  for (const corrupt of [
    x => { x.sent[0].operation = "cancel"; }, x => { x.sent[0].qty = "0.30000000000000000001"; },
    x => { x.sent.push(x.sent[0]); }, x => { x.receipts[1].role = "seller"; },
    x => { x.expectedRole = "agent"; }, x => { x.receipts[1].id = "another"; },
    x => { x.ledger[0].owner = "other"; }, x => { x.cold[0].entity = "other"; },
    x => { x.cold[0].qty = "0.1"; x.cold[1].qty = "0.2"; },
    x => { x.restored[0].receipt = x.restored[1].receipt; },
    x => { x.restored = []; }, x => { x.ui[0].receipt = "unrelated"; },
    x => { x.duplicate.push(x.duplicate[0]); }, x => { x.empty = saved(); },
    x => { x.resent = x.sent; }, x => { x.foreign = saved(); },
    x => { x.store[1].fileId = "replacement"; }, x => { x.store[1].pid = 1; },
    x => { x.store[0].integrity = ["failed"]; },
  ]) {
    const copy = structuredClone(sample);
    corrupt(copy);
    assert.equal(correlate(copy).status,"counterexample",String(corrupt));
  }
  const hidden = correlate({...sample,ui:receipts.map(({receipt}) => ({receipt}))});
  assert.equal(hidden.status,"partial");
  assert.equal(hidden.native,"observed");
  assert.equal(hidden.ui,"partial");
  assert.equal(correlate({...sample,foreign:undefined}).controls,"partial");
  for (const missing of Object.keys(sample).filter(name => name !== "expectedRole"))
    assert.equal(correlate({...sample,[missing]:undefined}).status,"partial",missing);
  assert.equal(correlate({}).status,"unmeasured");
  assert.equal(correlate({...sample,receipts:[],ledger:[],cold:[],ui:[],duplicate:[],restored:[]}).status,"partial");
  assert.equal(correlate({...sample,receipts:[{...receipts[0],role:"unknown"},receipts[1]]}).native,"partial");
});


test("the local venue judges bid and ask independently of last trades and request flags", async () => {
  const {atBook, inspectOrder} = await import("../examples/interaction-isolation/ui/market-rig.mjs");
  const quote = {instId:"A-B-SWAP",bid:99,bidSize:4,ask:101,askSize:2,last:200};
  const request = {instId:quote.instId,clOrdId:"C",ordType:"limit",side:"buy",sz:"3",px:"101"};
  assert.deepEqual(atBook(request,quote), {available:2,marketability:"partial"});
  assert.deepEqual(atBook({...request,px:"100"}, {...quote,last:80}), {available:0,marketability:"none"});
  assert.deepEqual(atBook({...request,side:"sell",px:"99"},quote), {available:3,marketability:"full"});
  assert.deepEqual(atBook({...request,side:"sell",px:"100"},quote), {available:0,marketability:"none"});
  assert.throws(() => atBook(request,{...quote,bid:101}), /unscoped/);
  const order = {...request,ordId:"V",cTime:"10",state:"filled",accFillSz:"3"};
  const fill = {ordId:"V",tradeId:"T1",clOrdId:"C",instId:request.instId,side:"buy",
    ts:"11",fillSz:"3",fillPx:"200",execType:"T"};
  const check = fills => inspectOrder({request,order,quote,fills,arrivals:[]});
  assert.deepEqual(check([fill]).issues,["price outside public depth","insufficient public depth"]);
  assert.equal(check([fill]).roles[0].expected,"T");
  assert.throws(()=>check([{...fill,ordId:"decoy"}]),/invalid or repeated/);
  assert.throws(()=>check([fill,fill]),/invalid or repeated/);
  assert.throws(()=>check([]),/quantity/);
  assert.throws(()=>check([{...fill,ts:"9"}]),/invalid or repeated/);
});

test("simulated later liquidity requires a native pending order, detects default T and a flipped role", async () => {
  const {createMarketRig} = await import("../examples/interaction-isolation/ui/market-rig.mjs");
  await assert.rejects(createMarketRig({url:"https://example.invalid"},()=>assert.fail()),/local demo/);
  for (const nativeDefault of [false,true]) {
    const history = [], executions = [], writes = [];
    const venue = {
      url:"http://127.0.0.1:3000",wsUrl:"ws://127.0.0.1:3000",
      subscriptions:[],requests:[],dropSockets(channel){
        assert.equal(channel,"orders");
        this.account.counts.loginOk++;
        this.subscriptions.push({op:"subscribe",channel});
        this.requests.push({path:"/api/v5/trade/fills",method:"GET",query:{limit:"100"}});
      },
      account:{environment:"demo",counts:{loginOk:1},writes:()=>writes,allFills:()=>executions,
        fill(ordId,input) {
          assert.equal(Object.hasOwn(input,"execType"),false);
          const {tradeId,px,sz}=input, execType=nativeDefault ? "T" : "M";
          const row = history.find(o=>o.ordId===ordId);
          Object.assign(row,{state:"filled",accFillSz:sz});
          executions.push({...row,tradeId,fillPx:px,fillSz:sz,ts:"101",execType});
        }},
      setBook(){},updateBook(){},bookSeq:()=>123,push(){},
    };
    const load = async () => ({createOkxPrivateRest:() => ({
      pendingOrders:()=>history.filter(o=>o.state==="live"),
      recentOrders:()=>history.filter(o=>o.state==="filled"),
      fills:()=>executions,
    })});
    const rig = await createMarketRig(venue,load,"A-B-SWAP");
    try {
      rig.set({bid:99,bidSize:3,ask:101,askSize:2,last:100});
      await assert.rejects(rig.hit("V"),/confirmed resting/);
      const body = {instId:"A-B-SWAP",side:"sell",ordType:"limit",clOrdId:"C",px:"101",sz:"1"};
      history.push({...body,state:"live",ordId:"V",accFillSz:"0",cTime:"100"});
      writes.push({path:"/api/v5/trade/order",body});
      rig.set({bid:101,bidSize:2,ask:102,askSize:2,last:100});
      await assert.rejects(rig.hit("V"),/confirmed resting/);
      rig.set({bid:99,bidSize:3,ask:101,askSize:2,last:100});
      for (const counterparty of [
        {side:"sell",px:110,size:10}, {side:"buy",px:80,size:10}, {side:"buy",px:110,size:2},
      ]) await assert.rejects(rig.hit("V",{counterparty}),/opposing liquidity/);
      const fill = await rig.hit("V");
      const result = await rig.evidence();
      assert.equal(fill.execType,nativeDefault ? "T" : "M");
      assert.equal(result.checks[0].roles[0].expected,"M");
      assert.deepEqual(result.checks[0].issues,nativeDefault ? ["liquidity role"] : []);
      assert.deepEqual(result.negative,nativeDefault ? [] : [{tradeId:fill.tradeId,rejected:true}]);
      await assert.rejects(rig.hit("V"),/confirmed resting/);
      await assert.rejects(rig.replayFill("stray"),/unique fill/);
      const read = rig.replayFill(fill.tradeId);
      await assert.rejects(rig.fills(),/contaminate/);
      assert.deepEqual(await read, {mode:"reconnect-rest",tradeId:fill.tradeId,loginDelta:1,
        subscriptions:1,reads:1,writes:1,count:1});
      assert.equal(executions.length,1);
      venue.dropSockets = () => { executions.push({...fill}); };
      await assert.rejects(rig.replayFill(fill.tradeId),/venue changed/);
    } finally {rig.close()}
  }
});

test("synthetic journey guards default to read-only and forward only matched evidence", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"dp-mock-rig-"));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const loader = path.join(root,"packages/service/src/dev/ts-resolve.mjs");
  fs.mkdirSync(path.dirname(loader),{recursive:true});
  fs.writeFileSync(loader,"export {};");
  // Keep the fixture's registered TS loader out of the test worker.
  async function verify(moduleURL, root) {
    const assert = require("node:assert/strict");
    const {startJourneyRig, JOURNEY_HELPERS} = await import(moduleURL);
    const fake = {url:"http://127.0.0.1:12345", wsUrl:"ws://127.0.0.1:12345",
      account:{setConfig(c){this.config=c},intercept(){},writes(){return []}}};
    const load = file => file.endsWith("/fake-okx.ts") ? {startFakeOkx:()=>fake}
      : file.endsWith("/trading.ts") ? {TRADING_OPS:{"order.place":{kind:"request"},"ledger.watch":{kind:"stream"}}}
      : Object.fromEntries(Object.keys(JOURNEY_HELPERS[file] || {}).map(k=>[k,()=>{}]));
    const opened=[], observed=[], replies=[], sent=[];
    const experiment = {attach(){},allow:f=>f.op==="order.place" && f.id==="one",
      observe:f=>opened.push(f.id),receive:(f,op)=>observed.push([f.id,op])};
    for (const mode of [undefined,experiment]) {
      const rig=await startJourneyRig(root,load,mode);
      assert.equal(fake.account.config.perm,mode ? "read_only,trade" : "read_only");
      let client, server;
      rig.route({onMessage:f=>client=f,send:m=>replies.push(m),close(){},
        connectToServer:()=>({onMessage:f=>server=f,send:m=>sent.push(JSON.parse(m).id)})});
      const open=(id,op)=>client(JSON.stringify({type:"open",id,op,params:{}}));
      open("one","order.place");
      if (mode) {
        open("two","order.place");
        open("ledger","ledger.watch");
        open("other","other.watch");
        for (const id of ["one","two","ledger","other"]) server(JSON.stringify({type:"data",id}));
        client(JSON.stringify({type:"close",id:"ledger"}));
        server(JSON.stringify({type:"data",id:"ledger"}));
      }
      assert.equal(rig.evidence().blocked,1);
    }
    assert.deepEqual(sent,["one","ledger","other","ledger"]);
    assert.deepEqual(opened,["one","ledger"]);
    assert.deepEqual(observed,[["one","order.place"],["ledger","ledger.watch"]]);
    assert.equal(replies.length,5);
  }
  const src = path.join(__dirname,"../examples/interaction-isolation/ui/journey-helpers.mjs");
  require("node:child_process").execFileSync(process.execPath,
    ["--input-type=commonjs","-e","("+verify.toString()+")(...process.argv.slice(1)).catch(e=>{console.error(e);process.exitCode=1})",
      pathToFileURL(src).href,root],{timeout:15000});
});

test("a form probe finds literal inputs without running the source, and rejects ambiguous paths", t => {
  const {formInputs,verifySources} = require("../skill/scripts/interaction/replay.cjs");
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"dp-input-")));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const raw = `throw new Error("never load")
    test("Packing",async () => {
      async function pack(width, height, area) {
        await form.getByLabel("Width").fill(width)
        await form.getByLabel("Height", {exact:true}).fill(height)
        await form.submit()
      }
      await pack("5","2","10")
      await pack(dynamic,"2","unknown")
    })`;
  const name=path.join(root,"pack.spec.ts");
  fs.writeFileSync(name,raw);
  const scan = ()=>formInputs(require("typescript"), root, {route:{label:"Packing"}},
    {spec:file=>file.endsWith(".spec.ts"),params:["width","height","area"]});
  const form = scan();
  assert.deepEqual(form.labels.map(r=>[r.variable,r.label]),[["width","Width"],["height","Height"]]);
  assert.deepEqual(form.samples.map(x=>x.values),[["5","2","10"]]);
  const selection = {...form,status:"candidate",route:{...form,helpers:[form]}};
  verifySources(root,selection);
  fs.writeFileSync(name,raw.replace("form.getByLabel","another.getByLabel"));
  assert.throws(scan,/competing form/);
  assert.throws(()=>verifySources(root,selection),/changed replay source/);
  fs.writeFileSync(name,raw);
  fs.writeFileSync(path.join(root,"other.spec.ts"),raw);
  assert.throws(scan,/competing form/);
});

test("native trade downloads preserve IDs, reject ambiguous fields and require visible counts", async () => {
  const {parseJournal}=await import("../examples/interaction-isolation/ui/journal-read.mjs");
  const csv='\uFEFF# katana-ledger v1 trades\norder_id,exec_id,qty,liquidity,instrument,note\no-A,999999999999999999,0.02,maker,ETH,"a,\nb"\n';
  assert.deepEqual(parseJournal(csv,1),
    [{localOrderId:"o-A",receipt:"999999999999999999",qty:"0.02",role:"maker",entity:"ETH"}]);
  for (const bad of [csv.replace(",maker,",",,"),csv.replace("order_id","exec_id"),
    csv.replace("v1","v2"),csv.replace("maker","unknown"),csv.replace("o-A,",",")])
    assert.throws(()=>parseJournal(bad,1));
  assert.throws(()=>parseJournal(csv,2));
  assert.throws(()=>parseJournal(csv,0));
});

test("the local profile rejects unreviewed input units, stale UI rows and default writes", async () => {
  const {matrix,createOrderFlow,historyMatches}=await import("../examples/interaction-isolation/ui/order-flow.mjs");
  const form={samples:[{line:4,values:["59500","2","0.02"]}],
    labels:[{variable:"price",label:"价格"},{variable:"quantity",label:"数量"}]};
  const selection={port:{field:"tif",value:"post_only"},route:{label:"下单面板"}};
  const profile=createOrderFlow(selection,form);
  assert.equal(profile.allow({op:"order.place",type:"open",params:{}}),false);
  assert.equal(profile.allow({op:"account.paper.open",params:{input:{name:"练习",market:"crypto"}}}),false);
  assert.throws(()=>createOrderFlow(selection,{...form,samples:[{values:["1","2","2"]}]}),/unreviewed/);
  assert.throws(()=>createOrderFlow({...selection,port:{field:"external"}},form),/unsupported/);
  for (const side of ["buy","sell"]) {
    const tests=matrix().filter(t=>t.side===side);
    assert.equal(tests.length,6);
    for (const control of tests.filter(t=>t.control))
      assert.ok(tests.some(t=>!t.control && t.price===control.price && t.quote?.last===control.quote.last));
  }
  const live={orders:[{state:"filled",side:"buy",price:"59995",qty:"0.02"}],trades:[{side:"buy",price:"59995"}]};
  const view={orders:["已成交\n手动\nOKX 模拟盘\n模拟\nBTCUSDT.P\n买入限价\nT\n59,995.0 / —\n59,995.0\n0.02\n—"],
    trades:["BTCUSDT.P\n买\n59,995.0\n—"]};
  assert.equal(historyMatches(view,live),true);
  assert.equal(historyMatches({...view,trades:[]},live),false);
  assert.equal(historyMatches({...view,orders:[view.orders[0].replace("已成交","挂单")]},live),false);
  assert.equal(historyMatches({...view,trades:[view.trades[0].replace("买","卖")]},live),false);
});

test("navigation follows imported steps and literal branches without guessing or executing a spec", t => {
  const ts = require("typescript");
  const { discoverReplay } = require("../skill/scripts/interaction/replay.cjs");
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "dp-step-")));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  fs.writeFileSync(path.join(root,"kit.ts"), "throw new Error('not executable')");
  fs.writeFileSync(path.join(root,"shipping.test.ts"), 'describe("Shipping: schedule",()=>{it("slot",()=>{' +
    'expect(prepare({mode:"standard"})).toEqual({speed:1});' +
    'expect(prepare({mode:"next_day"})).toEqual({speed:2})})})');
  function scan(body) {
    fs.writeFileSync(path.join(root,"shipping.spec.ts"), `import {test as run,home,open,select} from "./kit"
      run("delivery", async ({page,demo}) => {
        await home(page)
        ${body}
        await select(page, "Shipping")
      })`);
    return discoverReplay(ts,root,{rows:[{rule:{terms:[["next day"]]}}]}, {
      modules:{"kit.ts":{open:0,select:1}},fixture:"kit.ts",boot:"home",key:"demo",
      unit:f=>f.endsWith(".test.ts"),spec:f=>f.endsWith(".spec.ts"),
    });
  }
  const step = 'await run.step("go",async()=>{if(false) process.exit(); else await open(page)})';
  const found = scan('const ready=true; if(ready) {' + step + '}');
  assert.deepEqual(found.route.steps.map(s=>[s.name,s.line]),[["open",4],["select",5]]);
  for (const [body,reason] of [
    ['if (demo.enabled) await open(page)',/dynamic/],
    [step.replace("false","unknown()"),/dynamic/],
    [step.replace("async()=>","async(page)=>"),/unsupported navigation step/],
    [step.replace("await open(page)", "await open(page); const open=()=>{}"),/shadowed/],
    [step.replace("await open(page)", "const {page}=demo; await open(page)"),/shadowed/],
    ['const run=()=>{}; '+step,/shadowed/],
    ['if(false){var open=demo}',/unscoped/],
    [step.replace("open(page)", "other(page)"),/unknown navigation helper/],
    [step.replace("run.step","foreign.step"),/unknown navigation helper/],
    [step.replace("open(page)","open(page, demo)"),/unsupported navigation arguments/],
    ['await open(page);'.repeat(8),/step limit/],
  ]) {
    const result=scan(body);
    assert.equal(result.status,"unsupported");
    assert.match(result.reason,reason);
  }
});

test("one local sample can support a weaker contrast and refute a stronger one", () => {
  const {localContrast}=require("../skill/scripts/interaction/outcome.cjs");
  const rule = {events:[{kind:"dispatch",id:"$id",priority:true},{kind:"result",id:"$id",charged:false}],opposite:"charged"};
  const one = [{kind:"dispatch",id:"A",priority:true},{kind:"result",id:"A",charged:false,rejected:false}];
  const sample={status:"observed",observations:[one]};
  assert.deepEqual(localContrast(rule,sample).support,["A"]);
  assert.equal(localContrast(rule,sample).status,"observed");
  assert.equal(localContrast(rule,{...sample,status:"partial"}).status,"partial");
  assert.equal(localContrast(rule,{...sample,observations:[[],[one[1]]]}).status,"unobserved");
  assert.equal(localContrast(rule,{...sample,observations:[[one[0]],[one[1]]]}).status,"partial");
  const strong={events:[rule.events[0],{kind:"result",id:"$id",rejected:true}],opposite:"rejected"};
  assert.equal(localContrast(strong,sample).status,"counterexample");
  const bad=[{...one[0],id:"B"},{...one[1],id:"B",charged:true}];
  const mixed=localContrast(rule,{...sample,observations:[one,bad]});
  assert.equal(mixed.status,"counterexample");
  assert.deepEqual(mixed.against,["B"]);
  assert.equal(localContrast({...rule,from:{}},sample).status,"unmeasured");
});

test("read the actual pre-restart control after probes and refuse ambiguous widgets", async () => {
  const {exercise}=require("../skill/scripts/interaction/replay.cjs");
  const selection={route:{label:"Delivery",steps:[]},port:{value:"fast",replacement:"slow"}};
  let current="standard", count=1, writes=0, stopped, restore=true;
  const box={waitFor(){}, count:()=>count, first:()=>box,nth:()=>box,
    getAttribute:name=>name==="aria-label" ? "Speed" : "false",isEnabled:()=>true,
    click(){},innerText:()=>current};
  const region={waitFor(){},getByRole:()=>box};
  const list={waitFor(){},getByRole:(_role,args)=>({
    allInnerTexts:()=>["standard","fast","slow"],click(){if (restore) current=args.name;},
  })};
  const page={keyboard:{press(){}},setDefaultTimeout(){},getByRole:role=>role==="region" ? region : list};
  const session={page,restart(){stopped=current;current="standard";return {page}}};
  const probes={before(){writes++;current="standard"},after(){}};
  const result=await exercise(session,selection,[],probes);
  assert.deepEqual([result.afterProbe,result.beforeRestart,stopped,result.recovery],
    ["standard","fast","fast","changed"]);
  count=2;
  assert.equal((await exercise(session,selection,[],probes)).stoppedAt,"locate");
  assert.equal(writes,1);
  count=1;
  await assert.rejects(exercise(session,selection,[],{...probes,before(){current="standard";restore=false}}),
    /cannot verify non-default/);
});

function deliveryFixture(t) {
  const { createHash } = require("node:crypto");
  const { discover } = require("../skill/scripts/interaction/semantic.cjs");
  const { nativeJourney } = require("../skill/scripts/interaction/native.cjs");
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "native delivery-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const map = path.join(root, "rules.json");
  const testFile = "training/parcels/acceptance.test.mjs";
  const rule = { id:"ship", claim:"schedule before dispatch", scope:"one shipment",
    source:"https://example.org/help", section:"Shipping", basis:"documented",
    terms:[["delivery"],["parcel"]], events:[{kind:"schedule", id:"$parcel"}, {kind:"dispatch", id:"$parcel"}] };
  fs.writeFileSync(map, JSON.stringify({entry:"https://example.org",rules:[rule]}));
  fs.mkdirSync(path.dirname(path.join(root,testFile)), { recursive:true });
  fs.writeFileSync(path.join(root,"delivery.mjs"), 'export const dispatch = id => ({kind:"dispatch",id});');
  const code = `
    import { dispatch } from "../../delivery.mjs";
    import fs from "node:fs";
    if (process.env.DP_TRUSTED_TEST_SHA256 || process.env.DP_PRIVATE_TEST ||
        process.env.KV_CHROMIUM !== "local-browser" || !fs.existsSync("delivery.mjs")) throw Error();
    fs.writeFileSync(process.env.HOME + "/private", "one run", {flag:"wx"});
    const check = "parcel delivery";
    const control = process.env.DP_NEGATIVE_CONTROL === "1";
    const events = [{kind:"schedule", id:17},dispatch(control ? 42 : 17)];
    if (events[0].id !== events[1].id) {
      console.log(JSON.stringify({check, reason:"wrong parcel", rejected:true}));
      process.exitCode = 1;
    } else {
      const report = {checks:[{check,events}], recovery:{restored:true,checks:[check]},
        controls:[{name:"wrong address",rejected:true}], ui:{observed:true,checks:[check]}};
      console.log(JSON.stringify(report));
    }`;
  function write(source = code) {
    fs.writeFileSync(path.join(root,testFile),source);
    return createHash("sha256").update(source).digest("hex");
  }
  function run(pin, index = discover(root,map), eligible = name => name === testFile) {
    return nativeJourney({root, work:root, index, pin, eligible,
      env:{PATH:process.env.PATH,KV_CHROMIUM:"local-browser",DP_PRIVATE_TEST:"never forward"}});
  }
  return {root,map,testFile,code,write,run};
}

test("native journey requires one reviewed match in simulation and preserves semantic evidence", t => {
  const { spawnSync } = require("node:child_process");
  const {root,map,testFile,write,code} = deliveryFixture(t);
  const pin = write();
  const cli = (sha, profile = "simulate") => {
    const child = spawnSync(process.execPath, [path.resolve(__dirname,"../skill/scripts/capture-interaction.cjs"),
      "--isolate",root,"--map",map,"--adapter",path.resolve(__dirname,"../examples/interaction-isolation/katanaview.cjs"),
      "--observe","auto"], {encoding:"utf8", env:{...process.env,DP_KV_UI:profile,
        DP_TRUSTED_TEST_SHA256:sha, KV_CHROMIUM:"local-browser", DP_PRIVATE_TEST:"private"}});
    assert.equal(child.stderr,"");
    const result = JSON.parse(child.stdout);
    assert.equal(child.status,result.ok ? 0 : 1);
    if (!result.ok) {
      assert.equal(result.error.code,"EXPLORATION_BLOCKED");
      assert.deepEqual(result.error.details.isolation,[]);
    }
    return result;
  };
  for (const sha of ["", "0".repeat(64), pin + ",bad"])
    assert.match(cli(sha).error.details.reason,/reviewed SHA-256/);
  assert.equal(cli(pin,"auto").error.details.reason,"missing helper source");
  const {isolation:[suite], mapping} = cli(pin);
  assert.equal(suite.file,testFile);
  assert.equal(suite.generator.source,pin);
  assert.deepEqual(suite.generator.negative,{check:"parcel delivery",reason:"wrong parcel",rejected:true});
  assert.deepEqual(suite.replay.checks,suite.traces);
  assert.equal(mapping.rows[0].status,"observed");
  assert.equal(mapping.rows[0].tests[0].executed,1);
  assert.deepEqual(mapping.rows[0].witness.positions,[0,1]);
  assert.equal(mapping.rows[0].binding.uiStatus,"unbound");
  fs.mkdirSync(path.join(root,"training/other"));
  fs.writeFileSync(path.join(root,"training/other/acceptance.test.mjs"),code + "\n// competing test");
  assert.equal(cli(pin).error.details.reason,"ambiguous native tests");
});

test("native journey confirms an eligible full match outside the ranked five without trusting a saved index", t => {
  const { discover } = require("../skill/scripts/interaction/semantic.cjs");
  const {root,map,testFile,write,run,code} = deliveryFixture(t);
  const eligible = name => /^training\/\w+\/acceptance\.test\.mjs$/.test(name);
  for (let i=0; i<7; i++) fs.writeFileSync(path.join(root,i + ".test.js"),
    'delivery(); parcel(); throw Error("outside reviewed layout")');
  const early = discover(root,map);
  const pin = write();
  const index = discover(root,map);
  const [row] = index.rows;
  assert.equal(row.tests.length,5);
  assert.ok(row.tests.every(hit => !hit.missing.length && hit.file !== testFile));
  assert.ok(!JSON.stringify(index).includes(testFile));
  const [suite] = run(pin,index,eligible);
  assert.equal(suite.file,testFile);
  assert.equal(suite.generator.source,pin);
  assert.equal(suite.generator.negative.rejected,true);
  assert.equal(run(pin,index,() => false).reason,"no matching native test");
  assert.match(run("0".repeat(64),index,eligible).reason,/reviewed SHA-256/);
  for (const untrusted of [early,structuredClone(index)]) {
    untrusted.rows[0].tests.push({file:testFile,missing:[],sha256:pin});
    assert.equal(run(pin,untrusted,eligible).reason,"unconfirmed native test source");
  }
  const other = deliveryFixture(t);
  assert.equal(other.write(),pin);
  assert.equal(other.run(pin,index,eligible).reason,"unconfirmed native test source");
  const replacement = write(code + '\nthrow Error("source changed")');
  assert.equal(run(replacement,index,eligible).reason,"unconfirmed native test source");
  write();
  const competing = path.join(root,"training/other/acceptance.test.mjs");
  fs.mkdirSync(path.dirname(competing));
  fs.writeFileSync(competing,code);
  const ambiguous = discover(root,map);
  assert.equal(run(pin,index,eligible).reason,"ambiguous native tests");
  assert.equal(run(pin,ambiguous,eligible).reason,"ambiguous native tests");
  fs.unlinkSync(competing);
  assert.equal(run(pin,ambiguous,eligible).reason,"unconfirmed native test source");
  const oversized = path.join(root,"oversized.test.js");
  fs.writeFileSync(oversized,Buffer.alloc(1000001));
  const incomplete = discover(root,map);
  assert.equal(run(pin,index,eligible).reason,"incomplete native test scan");
  fs.unlinkSync(oversized);
  assert.equal(run(pin,incomplete,eligible).reason,"unconfirmed native test source");
  const doc = JSON.parse(fs.readFileSync(map));
  doc.conflicts = [{term:"parcel",context:"delivery",reason:"unrelated use"}];
  fs.writeFileSync(map,JSON.stringify(doc));
  assert.equal(run(pin,discover(root,map),eligible).reason,"unconfirmed native test source");
});

test("native journey rejects failed controls, extraneous output and forged panel bypasses", t => {
  const {linkProbes} = require("../skill/scripts/interaction/replay.cjs");
  const {root,write,run,code} = deliveryFixture(t);
  for (const [needle, substitute, reason] of [
    ["exitCode = 1","exitCode = 0",/did not reject/],
    ["wrong parcel","",/unconfirmed native control/],
    ["{check, reason",'{check:"unrelated", reason',/unconfirmed native control/],
    ["console.log(JSON.stringify(report))","console.log('extra'); console.log(JSON.stringify(report))",/multiple native/],
    ["observed:true","observed:true,apiKey:'private'",/invalid native observation/],
    ["controls:[","extra:123,controls:[",/invalid native observation/],
    ["wrong address\",rejected:true","wrong address\",rejected:false",/invalid native observation/],
  ]) assert.throws(() => run(write(code.replace(needle,substitute))),reason);
  const [suite] = run(write());
  assert.doesNotThrow(() => linkProbes(root,{},[suite]));
  assert.throws(() => linkProbes(root,{},[structuredClone(suite)]));
  suite.replay.controls = [];
  assert.throws(() => linkProbes(root,{},[suite]));
});

test("native journey never executes stale or map-supplied paths", t => {
  const { discover } = require("../skill/scripts/interaction/semantic.cjs");
  const {root,map,write,run,code,testFile} = deliveryFixture(t);
  const pin = write();
  const index = discover(root,map);
  const replacement = write(code + '\nthrow Error("do not run changed source")');
  assert.equal(run(replacement,index).reason,"unconfirmed native test source");
  write();
  fs.renameSync(path.join(root,testFile),path.join(root,"unreviewed.test.mjs"));
  index.rows[0].rule.from = {file:"unreviewed.test.mjs",check:"parcel delivery",source:pin};
  assert.equal(run(pin,index).reason,"no matching native test");
  assert.equal(run(undefined,index),null);
});
