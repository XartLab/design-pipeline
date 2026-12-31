"use strict";

// How the audit capture spends its page loads: no extra load for a page with a single view, and
// audit probes of a local file recorded side by side without touching each other.

const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { SCHEMA, evaluateProbeFile, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");
const { captureInteraction } = require("../skill/scripts/interaction-capture-core.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");

const repoRoot = path.resolve(__dirname, "..");
function browserTools() {
  try {
    resolvePuppeteer(repoRoot, process.env.DESIGN_PIPELINE_PUPPETEER_MODULE);
    const puppeteerModule = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE ? path.resolve(process.env.DESIGN_PIPELINE_PUPPETEER_MODULE) : require.resolve("puppeteer-core", { paths: [repoRoot] });
    return { chrome: resolveBrowser(), puppeteerModule, skip: false };
  } catch (error) {
    if (error.code !== "TOOL_MISSING") throw error;
    return { skip: `no browser for the audit capture (${error.message})` };
  }
}
const tools = browserTools();

const probe = (id, extra = {}) => ({ id, kind: "audit", viewports: [{ width: 1280, height: 800 }], thresholds: { fonts: ["sans-serif"] }, ...extra });
const html = (body, script = "") => `<!doctype html><html lang="en"><head><title>Loads</title></head><body style="margin:24px;background:#fff;color:#111;font:16px/1.5 sans-serif">${body}<script>${script}</script></body></html>`;

function capture(t, page, probes) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "interaction-apart-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "index.html"), page);
  const doc = { schema: SCHEMA, id: "apart", url: "index.html", probes };
  return captureInteraction(path.join(dir, "interaction.json"), { doc: validateProbeFile(doc), chrome: tools.chrome, puppeteerModule: tools.puppeteerModule })
    .then((recorded) => ({ recorded, evaluated: evaluateProbeFile(doc, recorded, { project: dir }) }));
}
const loads = (requests) => requests.filter((url) => url.endsWith("/index.html")).length;

test("a page with one view is loaded twice; a tab or a scroll region gets the view pass a load of its own", { skip: tools.skip }, async (t) => {
  const tabs = '<div role="tablist"><button role="tab" id="t" aria-selected="true" aria-controls="p">One</button></div><div role="tabpanel" id="p">Panel</div>';
  const region = `<div style="height:120px;overflow-y:auto">${"<p>Row</p>".repeat(30)}</div>`;
  for (const [name, body, expected] of [["plain", "<h1>Plain</h1><button>Go</button>", 2], ["tabs", tabs, 3], ["region", region, 3]]) {
    const { recorded } = await capture(t, html(body), [probe("page")]);
    const [viewport] = recorded.probes[0].viewports;
    assert.equal(loads(viewport.requests), expected, name);
    assert.ok(viewport.views.stops.length >= 1, `${name}: the view is measured either way`);
  }
});

test("audit probes of a local file keep their order, their own requests and their own storage", { skip: tools.skip }, async (t) => {
  // The page counts its loads in storage: a probe that shared a browser would see the others' loads.
  const page = html('<h1>Count</h1><p id="n"></p>', 'const n=Number(localStorage.getItem("n")||0)+1;localStorage.setItem("n",n);document.getElementById("n").textContent="load "+n;fetch("data:,").then(()=>{});new Image().src="load-"+n+".png"');
  const ids = ["a", "b", "c", "d", "e"];
  const { recorded, evaluated } = await capture(t, page, ids.map((id) => probe(id)));
  assert.deepEqual(recorded.probes.map((row) => row.id), ids);
  for (const row of recorded.probes) {
    assert.equal(loads(row.requests), 2, row.id);
    assert.deepEqual(row.requests.filter((url) => url.endsWith(".png")).map((url) => path.posix.basename(url)), ["load-1.png", "load-2.png"], row.id);
  }
  assert.deepEqual(recorded.requests, recorded.probes.flatMap((row) => row.requests));
  const plain = evaluated.probes.map(({ id, ...row }) => JSON.stringify(row).replaceAll(`"${id}"`, '"id"').replaceAll(`probe ${id}`, "probe id"));
  assert.equal(new Set(plain).size, 1, "identical probes get identical verdicts");
});

test("of several failing probes the earliest one is reported", { skip: tools.skip }, async (t) => {
  await assert.rejects(capture(t, html("<h1>Away</h1>", 'location.replace("about:blank#gone")'), [probe("first"), probe("second"), probe("third")]), /probe "first"/);
});
