"use strict";

// Screen components in the template bank (kind "component"): every component found on disk is
// rendered at its defaults, in every state, at each numeric parameter's ends and at three aspect
// ratios, and must pass the static check, repeat byte for byte and carry no motion markup.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const bank = require("../skill/tools/template-bank/bank.cjs");

const CLI = path.join(__dirname, "..", "skill", "scripts", "designer-pipeline.cjs");
const PACKAGE_RESOURCES = path.join(__dirname, "..", "skill", "references", "package-resources.json");
const PARTS_ROOT = path.join(__dirname, "..", "skill", "tools", "template-bank", "parts");
const PILOTS = ["hud.ef-locator-rings", "texture.ef-chart-ground", "texture.ef-contour-field", "texture.ef-halftone-band", "type.ef-geometric-title", "type.ef-segment-counter", "type.eva-condensed-caps", "type.eva-segment-readout"];
const SEEDED = ["texture.ef-chart-ground", "texture.ef-contour-field", "texture.ef-halftone-band"];
const MOTION = /<(animate|animateTransform|animateMotion|animateColor|set|script)\b|@keyframes|\banimation\s*:|\btransition\s*:/;

const components = () => bank.templateIds().filter((id) => bank.isComponent(bank.loadManifest(id)));

function tempRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "template-components-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function cli(root, ...args) {
  const child = spawnSync(process.execPath, [CLI, ...args, "--root", root, "--json"], { encoding: "utf8", windowsHide: true, maxBuffer: 64 << 20 });
  let payload = null;
  try { payload = JSON.parse(child.stdout); } catch { payload = null; }
  return { status: child.status, payload };
}

function passes(id, options, label) {
  const { svg } = bank.render(id, options);
  const report = bank.check(svg);
  assert.equal(report.status, "passed", `${id} ${label}: ${JSON.stringify(report.findings, null, 1)}`);
  assert.doesNotMatch(svg, MOTION, `${id} ${label} carries no motion markup`);
  return svg;
}

// Three sizes across the declared aspect range, each at or above minSize.
function aspectSizes(manifest) {
  const [lo, hi] = manifest.aspectRange;
  const [minW, minH] = manifest.minSize.split("x").map(Number);
  const s = Math.max(minW, minH, 360);
  return [lo, 1, hi].filter((a) => a >= lo && a <= hi).map((a) => (a >= 1 ? `${Math.floor(s * a)}x${s}` : `${s}x${Math.floor(s / a)}`));
}

test("components are discovered from their folders and carry the component keys", () => {
  const ids = components();
  for (const id of PILOTS) assert.ok(ids.includes(id), `${id} is a component`);
  const required = new Set(JSON.parse(fs.readFileSync(PACKAGE_RESOURCES, "utf8")).required);
  for (const id of ids) {
    const manifest = bank.loadManifest(id);
    assert.ok(["measured", "estimated"].includes(manifest.provenance.confidence), `${id} states its confidence`);
    assert.ok(Object.keys(manifest.parts).length, `${id} maps its parts`);
    for (const [part, value] of Object.entries(manifest.parts)) assert.ok(bank.partTarget(manifest, value), `${id} part ${part} -> ${value} resolves`);
    for (const file of ["manifest.json", "layout.cjs", "template.svg", "spec.md"]) {
      assert.ok(fs.existsSync(path.join(bank.TEMPLATES_ROOT, id, file)), `${id}/${file} exists`);
      assert.ok(required.has(`tools/template-bank/templates/${id}/${file}`), `${id}/${file} is a package resource`);
    }
    assert.equal(fs.readFileSync(path.join(bank.TEMPLATES_ROOT, id, "template.svg"), "utf8"), bank.render(id).svg, `${id}/template.svg is stale; rewrite it from bank.render("${id}").svg`);
  }
  for (const file of fs.readdirSync(PARTS_ROOT)) assert.ok(required.has(`tools/template-bank/parts/${file}`), `parts/${file} is a package resource`);
});

test("every component passes the check at its defaults, in every state, at every listed size and across its aspect range", () => {
  for (const id of components()) {
    const manifest = bank.loadManifest(id);
    const svg = passes(id, {}, "default");
    if (!Object.values(manifest.slots).some((slot) => slot.kind !== "image" && slot.default)) assert.match(svg, /^<svg [^>]*data-no-text="1"/, `${id} declares that it draws no text`);
    for (const state of Object.keys(manifest.states || {})) passes(id, { state }, `state ${state}`);
    for (const size of manifest.sizes) passes(id, { size }, `size ${size}`);
    if (manifest.aspect === "free") for (const size of aspectSizes(manifest)) passes(id, { size }, `size ${size}`);
  }
});

test("a component's text slot is drawn only when the caller sets it, and then the render measures it", () => {
  for (const id of components()) {
    const manifest = bank.loadManifest(id);
    for (const [name, slot] of Object.entries(manifest.slots).filter(([, s]) => s.kind === "text" && !s.default)) {
      assert.doesNotMatch(bank.render(id).svg, new RegExp(`data-slot="${name}"`), `${id} leaves ${name} out by default`);
      const copy = "CALLER COPY 01".slice(0, slot.maxChars);
      for (const state of [undefined, ...Object.keys(manifest.states || {})]) {
        const svg = passes(id, { state, set: { [name]: copy } }, `${name} set${state ? ` in ${state}` : ""}`);
        assert.match(svg, new RegExp(`data-slot="${name}" data-kind="text"`), `${id} draws ${name}`);
        assert.doesNotMatch(svg, /^<svg [^>]*data-no-text/, `${id} with ${name} set draws text`);
        assert.ok(bank.check(svg).measured.some((m) => m.slot === name), `${id} measures ${name}`);
      }
    }
  }
});

test("every numeric parameter renders at its minimum and its maximum", () => {
  for (const id of components()) {
    const manifest = bank.loadManifest(id);
    for (const [name, spec] of Object.entries(manifest.params)) {
      if (["boolean", "enum"].includes(spec.type)) continue;
      for (const value of [spec.min, spec.max]) passes(id, { params: { [name]: String(value) } }, `${name}=${value}`);
    }
  }
});

test("renders repeat byte for byte and a seed changes a seeded component", () => {
  for (const id of components()) {
    assert.equal(bank.render(id, { seed: 3 }).svg, bank.render(id, { seed: 3 }).svg, `${id} repeats`);
    for (const state of Object.keys(bank.loadManifest(id).states || {})) assert.equal(bank.render(id, { state }).svg, bank.render(id, { state }).svg, `${id} ${state} repeats`);
  }
  for (const id of SEEDED) assert.notEqual(bank.render(id, { seed: 1 }).svg, bank.render(id, { seed: 2 }).svg, `${id} varies with the seed`);
});

test("a state is a preset and an explicit --param wins over it", () => {
  for (const id of components()) {
    const manifest = bank.loadManifest(id);
    for (const [state, preset] of Object.entries(manifest.states || {})) {
      const rendered = bank.render(id, { state });
      assert.equal(rendered.state, state);
      for (const [key, value] of Object.entries(preset)) {
        if (key.startsWith("palette.")) assert.equal(rendered.palette[key.slice(8)], String(value).toUpperCase(), `${id} ${state} ${key}`);
        else assert.equal(String(rendered.params[key]), String(value), `${id} ${state} ${key}`);
      }
      const [name, spec] = Object.entries(manifest.params).find(([, s]) => !["boolean", "enum"].includes(s.type));
      const pinned = bank.render(id, { state, params: { [name]: String(spec.min) } });
      assert.equal(pinned.params[name], spec.min, `${id} --param ${name} wins over state ${state}`);
    }
  }
});

test("out-of-range values, unknown states and unknown enum values are usage errors with a fix", (t) => {
  const root = tempRoot(t);
  for (const id of components()) {
    const manifest = bank.loadManifest(id);
    const [num, numSpec] = Object.entries(manifest.params).find(([, s]) => !["boolean", "enum"].includes(s.type));
    const [choice] = Object.entries(manifest.params).find(([, s]) => s.type === "enum") || [];
    const cases = [
      ["--param", `${num}=${numSpec.max + 1}`],
      ["--param", `${num}=${numSpec.min - 1}`],
      ["--state", "no-such-state"],
      ["--size", "100x100"],
      ...(choice ? [["--param", `${choice}=no-such-value`]] : []),
    ];
    for (const extra of cases) {
      const { status, payload } = cli(root, "template", "render", id, ...extra, "-o", "a.svg");
      assert.equal(status, 1, `${id} ${extra.join(" ")} -> ${status} ${JSON.stringify(payload)}`);
      assert.equal(payload.error.code, "OPTION_VALUE_INVALID", `${id} ${extra.join(" ")}`);
      assert.match(payload.error.message, /Fix: /, `${id} ${extra.join(" ")} says how to fix it`);
    }
  }
  assert.ok(!fs.existsSync(path.join(root, "a.svg")), "no output on a usage error");
});

test("template list --kind component shows kind, parts and states; layouts stay counted apart", (t) => {
  const root = tempRoot(t);
  const listed = cli(root, "template", "list", "--kind", "component");
  assert.equal(listed.status, 0, JSON.stringify(listed.payload));
  assert.deepEqual(listed.payload.templates.map((item) => item.id), components());
  for (const item of listed.payload.templates) {
    assert.equal(item.kind, "component");
    assert.ok(Object.keys(item.parts).length && Array.isArray(item.states), item.id);
  }
  const layouts = cli(root, "template", "list", "--kind", "layout");
  assert.ok(layouts.payload.templates.every((item) => item.kind === "layout" && !item.parts));
  assert.equal(layouts.payload.templates.length + listed.payload.templates.length, bank.templateIds().length);
  const pack = layouts.payload.styles.find((s) => s.id === "arknights-endfield");
  assert.equal(pack.components, components().filter((id) => bank.loadManifest(id).style === "arknights-endfield").length);
  const wrong = cli(root, "template", "list", "--kind", "widget");
  assert.equal(wrong.status, 1);
  assert.equal(wrong.payload.error.code, "OPTION_VALUE_INVALID");
  assert.match(wrong.payload.error.message, /use one of layout, component/);
  const rendered = cli(root, "template", "render", PILOTS[0], "--state", Object.keys(bank.loadManifest(PILOTS[0]).states)[0], "-o", "s.svg");
  assert.equal(rendered.status, 0, JSON.stringify(rendered.payload));
  assert.equal(rendered.payload.state, Object.keys(bank.loadManifest(PILOTS[0]).states)[0]);
});

test("component manifest keys are checked at load", () => {
  const base = bank.loadManifest("texture.ef-contour-field");
  const broken = (edit) => { const m = structuredClone(base); edit(m); return () => bank.validateComponentKeys(m); };
  const cases = [
    [(m) => { m.kind = "widget"; }, /kind must be "component"/],
    [(m) => { delete m.provenance.confidence; }, /states provenance\.confidence/],
    [(m) => { m.provenance.confidence = "guessed"; }, /measured or estimated/],
    [(m) => { m.parts = {}; }, /maps every measured part/],
    [(m) => { m.parts.halo = "halo_size"; }, /parts\.halo is "halo_size", which is no parameter or slot.*"art-slot" or "fixed:<reason>"/],
    [(m) => { m.parts.halo = "fixed:"; }, /parts\.halo/],
    [(m) => { m.parts["scan lines and colour fringing"] = "fixed:camera artefacts of the film grade, not drawn"; }, /leaves the look of the filmed screen undrawn.*parts\/finish\.cjs/],
    [(m) => { m.parts["soft edge"] = "fixed:the blur of the video is not drawn"; }, /leaves the look of the filmed screen undrawn/],
    [(m) => { m.states = { Bad: { levels: 4 } }; }, /lowercase name/],
    [(m) => { m.states = { odd: { nope: 1 } }; }, /state odd sets nope, which is no parameter/],
    [(m) => { m.states = { odd: { levels: 9999 } }; }, /state odd: --param levels must be/],
    [(m) => { m.states = { odd: { "palette.nope": "#000000" } }; }, /palette\.nope must name a palette role/],
    [(m) => { delete m.aspectRange; }, /needs aspectRange/],
    [(m) => { delete m.minSize; }, /needs minSize/],
    [(m) => { m.sizes = [...m.sizes, "4000x500"]; }, /size 4000x500 is outside aspectRange/],
    [(m) => { m.aspect = "16:9"; }, /aspectRange and minSize belong to aspect "free"/],
  ];
  for (const [edit, message] of cases) assert.throws(broken(edit), message);
  assert.doesNotThrow(broken(() => {}));
  // A fixed part that only shares letters with a look word is not the look.
  assert.doesNotThrow(broken((m) => { m.parts["industrial marks"] = "fixed:belong to the caller's art"; }));
});

test("a layout id defined in two files is an error that names both", () => {
  const layout = () => {};
  assert.throws(() => bank.collectLayouts([
    { file: "tools/template-bank/layouts.cjs", layouts: { "texture.x": layout } },
    { file: "tools/template-bank/templates/texture.x/layout.cjs", layouts: { "texture.x": layout } },
  ]), /layout texture\.x is defined twice, in tools\/template-bank\/layouts\.cjs and in tools\/template-bank\/templates\/texture\.x\/layout\.cjs\. Fix: keep one of them/);
  assert.throws(() => bank.collectLayouts([{ file: "a.cjs", layouts: { "texture.y": 3 } }]), /a\.cjs: the layout for texture\.y is not a function/);
});

test("motion markup fails the check as unsupported-geometry with a parameter fix", () => {
  const clean = bank.render(PILOTS[0]).svg;
  const cases = {
    animate: clean.replace("</svg>\n", "<rect width=\"5\" height=\"5\" fill=\"#000\"><animate attributeName=\"x\" from=\"0\" to=\"9\" dur=\"1s\"/></rect></svg>\n"),
    set: clean.replace("</svg>\n", "<set attributeName=\"opacity\" to=\"0\"/></svg>\n"),
    script: clean.replace("</svg>\n", "<script>void 0</script></svg>\n"),
    keyframes: clean.replace("</svg>\n", "<style>@keyframes spin { to { opacity: 0 } }</style></svg>\n"),
    animation: clean.replace("</svg>\n", "<rect width=\"5\" height=\"5\" fill=\"#000\" style=\"animation: spin 1s\"/></svg>\n"),
    transition: clean.replace("</svg>\n", "<style>rect { transition: opacity 1s }</style></svg>\n"),
  };
  for (const [name, svg] of Object.entries(cases)) {
    assert.notEqual(svg, clean, `${name} edit applied`);
    const report = bank.check(svg);
    const finding = report.findings.find((f) => f.rule === "unsupported-geometry");
    assert.equal(report.status, "failed", name);
    assert.ok(finding && /Expose what moves as a parameter instead/.test(finding.fix), `${name}: ${JSON.stringify(report.findings)}`);
  }
});

test("the locator's light and lens are parameters: 0 leaves the flat, unlit drawing", () => {
  const id = "hud.ef-locator-rings";
  const part = (svg, name) => [...svg.matchAll(new RegExp(`<[a-z]+ [^>]*data-part="${name}"[^>]*>`, "g"))].map((m) => m[0]);
  const lit = bank.render(id, { state: "flat" }).svg;
  assert.equal(part(lit, "light-shade").length, 1, "one shade over the ground");
  assert.equal(part(lit, "light-pool").length, 1, "one pool, around the rings");
  assert.ok(lit.indexOf('data-part="light-shade"') < lit.indexOf('data-part="rings"'), "the rings are drawn over the shade, unshaded");
  const dark = bank.render(id, { state: "flat", params: { light: "0" } }).svg;
  assert.equal(part(dark, "light-shade").length + part(dark, "light-pool").length, 0, "light 0 draws no shade and no pool");
  const half = bank.render(id, { state: "flat", params: { light: "0.5" } }).svg;
  assert.match(part(half, "light-shade")[0], /opacity="0\.225"/, "light scales the shade: (1 - ambient 0.55) x 0.5");
  assert.equal(part(bank.render(id, { state: "bare" }).svg, "light-shade").length, 0, "the bare overlay shades nothing");
  // the rings are concentric on one plane: through the lens every whole ring is centred on one vertical line
  const centre = (tag) => { const pts = [...tag.match(/ d="([^"]+)"/)[1].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]); const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
  const spread = (svg) => { const rings = part(svg, "ring").filter((tag) => /Z"/.test(tag)).map(centre); const xs = rings.map((c) => c[0]); return Math.max(...xs) - Math.min(...xs); };
  assert.ok(part(bank.render(id, { state: "tilted" }).svg, "ring").filter((tag) => /Z"/.test(tag)).length >= 3, "tilted draws the outer, range and inner rings whole");
  assert.ok(spread(bank.render(id, { state: "tilted" }).svg) < 1, `tilted: ring centres part sideways by ${spread(bank.render(id, { state: "tilted" }).svg).toFixed(2)}px`);
  // lens: where the camera looks a ring keeps its width, its near half grows and its far half shrinks,
  // so its box sits below the mark; without a lens the box is centred on the mark
  const boxY = (svg) => centre(part(svg, "ring").filter((tag) => /Z"/.test(tag))[0])[1];
  const mark = 0.32 * 1080;
  const none = boxY(bank.render(id, { state: "tilted", params: { range: "0", fov: "0" } }).svg);
  const lens = boxY(bank.render(id, { state: "tilted", params: { range: "0" } }).svg);
  assert.ok(Math.abs(none - mark) < 1, `no lens: the outer ring is centred on the mark (${none.toFixed(1)})`);
  assert.ok(lens - mark > 4, `lens: the outer ring's box sits ${(lens - mark).toFixed(1)}px below the mark`);
  // nothing is drawn behind the lens, so no coordinate runs away
  const wide = bank.render(id, { state: "tilted", params: { fov: "100", tilt: "75", spoke_length: "8" } }).svg;
  const far = Math.max(...part(wide, "(?:spokes|floor|ring)").flatMap((tag) => [...tag.match(/ d="([^"]+)"/)[1].matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Math.max(Math.abs(Number(m[1])), Math.abs(Number(m[2]))))));
  assert.ok(far < 20 * 1920, `points behind the lens are cut off (largest coordinate ${far.toFixed(0)})`);
});

test("the camera's line of sight through a screen point comes back to that point", () => {
  const camera = require(path.join(PARTS_ROOT, "..", "camera.cjs"));
  const box = [0, 0, 1920, 1080];
  for (const view of [{ tilt: 47, fov: 20 }, { tilt: 60, fov: 70 }, { tilt: 35, fov: 0 }, { tilt: 0, fov: 0 }, { tilt: 54, fov: 55, cx: 700, cy: 400 }]) {
    const P = camera.projector({ cx: 960, cy: 540, ...view, box });
    for (const [x, y] of [[960, 540], [100, 1000], [1800, 300], [640, 700]]) {
      const { origin, dir } = P.ray(x, y);
      for (const t of [0.5, 1, 1.7]) {
        // a point on the ray in front of the camera: take t as a share of the way to the ground plane
        const ground = dir[2] < -1e-9 ? -origin[2] / dir[2] : 1000;
        const p = [0, 1, 2].map((k) => origin[k] + dir[k] * ground * t);
        const s = P.point(p);
        assert.ok(s, JSON.stringify(view));
        assert.ok(Math.hypot(s[0] - x, s[1] - y) < 1e-6, `${JSON.stringify(view)} (${x}, ${y}) came back as ${s}`);
      }
    }
  }
});

test("the halftone band lies on its terrain: lit ground, level lines, dots that follow the relief", () => {
  const id = "texture.ef-halftone-band";
  const relief = bank.render(id, { state: "relief" }).svg;
  assert.equal((relief.match(/<image /g) || []).length, 1, "one shading raster");
  assert.match(relief, /<mask id="terrain-[^"]+"[^>]*><image href="data:image\/png;base64,/);
  assert.match(relief, /data-part="terrain-shadow"/);
  assert.match(relief, /data-part="strata"/);
  assert.match(relief, /<feImage href="data:image\/svg\+xml;base64,/, "the depth of field is part of the finish");
  const dots = (svg) => (/data-part="halftone"/.test(svg) ? (/ d="([^"]+)"[^>]*data-part="halftone"/.exec(svg)[1].match(/M/g) || []).length : 0);
  const straight = bank.render(id, { state: "relief", params: { follow: "0" } }).svg;
  assert.ok(dots(relief) > 100, "the band is drawn");
  assert.ok(dots(straight) > dots(relief) + 20, `follow thins the band where the ground rises: ${dots(relief)} against ${dots(straight)} dots`);
  assert.notEqual(bank.render(id, { state: "relief", seed: 1 }).svg, bank.render(id, { state: "relief", seed: 2 }).svg, "another seed is another terrain");
  // sharp all over: no weight picture in the filter
  assert.doesNotMatch(bank.render(id, { state: "relief", params: { focus: "0" } }).svg, /<feImage/);
  // the flat state is the printed band alone: no ground, no raster, no lines, no filter
  const flat = bank.render(id, { state: "flat" }).svg;
  assert.doesNotMatch(flat, /<image |data-part="strata"|data-part="terrain|<filter/);
  assert.ok(dots(flat) > 100);
  // flat on the screen every dot is a square: four corners, equal sides
  const first = / d="M([^Z]+)Z/.exec(flat)[1].split("L").map((pair) => pair.split(" ").map(Number));
  assert.equal(first.length, 4);
  const sides = first.map((p, k) => Math.hypot(p[0] - first[(k + 1) % 4][0], p[1] - first[(k + 1) % 4][1]));
  assert.ok(Math.max(...sides) - Math.min(...sides) < 0.3, `sides ${sides}`);
});

test("a terrain surface hides what stands behind a ridge and stores its shading bytes as they are", () => {
  const camera = require(path.join(PARTS_ROOT, "..", "camera.cjs"));
  const terrain = require(path.join(PARTS_ROOT, "terrain.cjs"));
  const zlib = require("node:zlib");
  const box = [0, 0, 960, 540];
  const P = camera.projector({ cx: 480, cy: 270, tilt: 60, fov: 40, box });
  const level = terrain.surface(P, box, { relief: 0 });
  const steep = terrain.surface(P, box, { relief: 0.5, seed: 3 });
  let seen = 0; let hidden = 0; let high = 0;
  for (let v = -400; v <= 300; v += 20) for (let u = -500; u <= 500; u += 20) {
    const s = P.point([u, v, 0]);
    if (!s || s[0] < 0 || s[0] > 960 || s[1] < 0 || s[1] > 540) continue; // the land is sampled where the camera looks
    assert.equal(level.visible(u, v), true);
    if (steep.height(u, v) > 0.3) high += 1;
    if (steep.visible(u, v)) seen += 1; else hidden += 1;
  }
  assert.ok(high > 50, "the land rises");
  assert.ok(hidden > 20 && seen > 100, `${hidden} points behind a ridge, ${seen} in sight`);
  // the raster: a greyscale PNG whose pixel bytes are stored, not compressed
  const pixels = Uint8Array.from({ length: 12 }, (_, k) => k * 20);
  const png = terrain.grayPng(4, 3, pixels);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 4);
  assert.equal(png.readUInt32BE(20), 3);
  assert.deepEqual([png[24], png[25]], [8, 0], "8 bits, greyscale");
  const idat = png.subarray(41, 41 + png.readUInt32BE(33));
  assert.equal(png.subarray(37, 41).toString("latin1"), "IDAT");
  const raw = zlib.inflateSync(idat);
  assert.equal(raw.length, (4 + 1) * 3);
  for (let y = 0; y < 3; y += 1) assert.deepEqual([...raw.subarray(y * 5 + 1, y * 5 + 5)], [...pixels.subarray(y * 4, y * 4 + 4)]);
  assert.equal(idat[2] & 6, 0, "a stored block");
});

test("a part rejects options outside its ranges with a fix", () => {
  for (const file of fs.readdirSync(PARTS_ROOT)) {
    const part = require(path.join(PARTS_ROOT, file));
    assert.ok(part.params && typeof part.draw === "function", `parts/${file} exports params and draw(d, box, opts)`);
    const [name, spec] = Object.entries(part.params).find(([, s]) => typeof s.max === "number");
    assert.throws(() => part.draw(new bank.Doc(bank.loadManifest(PILOTS[0]), 400, 400, {}, { line: "#000000" }, {}), [0, 0, 400, 400], { [name]: spec.max + 1 }), /Fix: keep the component parameter that feeds it inside its range/, `parts/${file}`);
  }
});

// ---- lettering faces: open fonts set as outlines, seven-segment bars ---------------------------
const faces = require("../skill/tools/template-bank/faces.cjs");
const fontOutline = require("../skill/tools/template-bank/font-outline.cjs");
const segments = require("../skill/tools/template-bank/segments.cjs");
const TYPE_IDS = ["type.ef-geometric-title", "type.ef-segment-counter", "type.eva-condensed-caps", "type.eva-segment-readout"];
const FONTS_ROOT = path.join(__dirname, "..", "skill", "tools", "template-bank", "fonts");

test("every font file of a face sits beside its licence, and every slot names a face that exists", () => {
  for (const family of fs.readdirSync(FONTS_ROOT)) {
    const files = fs.readdirSync(path.join(FONTS_ROOT, family));
    assert.ok(files.some((file) => /\.(woff|ttf)$/.test(file)), `${family} has a font file`);
    assert.ok(files.includes("OFL.txt"), `${family} carries its OFL.txt`);
  }
  for (const id of bank.templateIds()) {
    for (const [name, slot] of Object.entries(bank.loadManifest(id).slots)) if (slot.face) assert.ok(faces.exists(slot.face) && slot.kind === "lettering", `${id} slot ${name} face ${slot.face}`);
  }
  for (const id of TYPE_IDS) assert.ok(Object.values(bank.loadManifest(id).slots).some((slot) => slot.face), `${id} sets its line from a face`);
});

test("the outline reader sets an open font at the cap height asked for and the face reports what it cannot draw", () => {
  const font = fontOutline.load(path.join(FONTS_ROOT, "inter", "inter-latin-800-normal.woff"));
  assert.equal(fontOutline.glyph(font, font.map.get(72)).yMax, font.cap, "H stands exactly on the cap height");
  const a = fontOutline.text(font, "Region", { cap: 100 });
  assert.equal(a.d, fontOutline.text(font, "Region", { cap: 100 }).d);
  assert.ok(Math.abs(fontOutline.text(font, "Region", { cap: 100, scaleX: 2 }).ink - 2 * a.ink) < 0.2, "the stretch scales the ink width");
  assert.ok(Math.abs(fontOutline.text(font, "Region", { cap: 100, track: 0.1 }).ink - (a.ink + 50)) < 0.2, "tracking adds after every glyph but the last");
  assert.deepEqual(faces.missing("inter-extrabold", "Café 01 → 中"), ["→", "中"]);
  assert.deepEqual(faces.missing("seven-segment", "12:08 A"), ["A"]);
  const line = faces.set("oswald-regular", "UNIT-02", 960, 100, 300, { fill: "#FFFFFF", anchor: "middle", track: -0.067, fit: 1500 });
  assert.ok(Math.abs(line.visibleWidth - 1500) < 1, `fit fills ${line.visibleWidth}`);
  assert.ok(Math.abs(line.left + line.visibleWidth / 2 - 960) < 1, "middle anchors the ink");
});

test("the segment bars draw every digit from the right bars and refuse other characters", () => {
  const bars = (svg) => (svg.match(/Z/g) || []).length;
  for (const [text, lit] of [["8", 7], ["1", 2], ["7", 3], [":", 2]]) assert.equal(bars(segments.set(text, { height: 100 }).lit), lit, `${text} has ${lit} lit bars`);
  assert.equal(bars(segments.set("1", { height: 100 }).lit) + bars(segments.set("1", { height: 100 }).off), 7);
  assert.throws(() => segments.set("A", { height: 100 }), /no seven-segment glyph for "A"/);
});

test("copy a face cannot draw is left out of the drawing and reported with the characters the face has", () => {
  for (const [id, copy] of [["type.ef-geometric-title", "Title →"], ["type.eva-segment-readout", "12A"]]) {
    const { svg } = bank.render(id, { set: { line: copy } });
    const report = bank.check(svg);
    assert.equal(report.status, "failed", id);
    const finding = report.findings.find((f) => f.rule === "lettering-fallback");
    assert.ok(finding, `${id} reports lettering-fallback: ${JSON.stringify(report.findings)}`);
    assert.match(finding.fix, /Use only /);
  }
});

test("the title's treatments appear only when asked for, and the counter's slats cut its height into bands", () => {
  assert.doesNotMatch(bank.render("type.ef-geometric-title", { state: "plain" }).svg, /data-part="slab"|class="lettering-shadow"/);
  assert.match(bank.render("type.ef-geometric-title", { state: "slab" }).svg, /data-part="slab"/);
  assert.match(bank.render("type.ef-geometric-title", { state: "sticker" }).svg, /class="lettering-shadow"/);
  const bands = (svg) => (svg.match(/<clipPath id="slats-[^"]*">(.*?)<\/clipPath>/s)?.[1].match(/<rect/g) || []).length;
  assert.equal(bands(bank.render("type.ef-segment-counter", { state: "slatted" }).svg), 13);
  assert.equal(bands(bank.render("type.ef-segment-counter", { state: "bare" }).svg), 0);
  assert.equal(bands(bank.render("type.ef-segment-counter", { params: { slats: "20" } }).svg), 20);
});

test("the readout states carry the measured colours and the card fills the width when asked", () => {
  const lcd = bank.render("type.eva-segment-readout", { state: "lcd" }).svg;
  assert.match(lcd, /fill="#CCCCC9" data-role="lcd"/);
  assert.match(lcd, /fill="#0B0B0B"/);
  assert.match(bank.render("type.eva-segment-readout", { state: "emissive" }).svg, /fill="#54F870"/);
  const wide = bank.render("type.eva-condensed-caps", { params: { fit: "0.9", cap: "0.3" }, size: "1920x1080" });
  const group = wide.svg.match(/data-face="oswald-regular"[^>]*>.*?<\/g>/s)[0];
  assert.match(group, /scaleX=/);
  assert.equal(bank.check(wide.svg).status, "passed");
});

test("a face on a slot is checked at load: lettering slots only, and a registered face", () => {
  const base = bank.loadManifest("type.eva-condensed-caps");
  const broken = (edit) => { const m = structuredClone(base); edit(m); return () => bank.validateSlotFaces(m); };
  assert.doesNotThrow(broken(() => {}));
  assert.throws(broken((m) => { m.slots.line.face = "comic-sans"; }), /names face "comic-sans".*one of inter-extrabold, oswald-regular, seven-segment/);
  assert.throws(broken((m) => { m.slots.line.kind = "text"; }), /face belongs to lettering slots/);
});
