#!/usr/bin/env node
"use strict";

// From one JSON description to a page with a chart the reader can drag, and the audit probe that checks
// it; or a kit that draws the same charts in another project. Guide: references/chart-pack.md.

const fs = require("node:fs");
const path = require("node:path");
const { SCHEMA: PROBE_SCHEMA } = require("../../scripts/interaction-core.cjs");
const { HANDOFF, THEMES, classOf, css, ground, markup, prepare } = require("./figure.cjs");
const { CHARTS } = require("./draw.cjs");
const { esc } = require("./marks.cjs");

const GUIDE = path.join(__dirname, "..", "..", "references", "chart-pack.md");
const source = (name) => fs.readFileSync(path.join(__dirname, name), "utf8").replace(/^"use strict";\n/, "");
const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");

// The drawing modules as one script without a module loader; the value is figure.cjs's exports.
function browserSource() {
  const parts = ["marks.cjs", "shapes.cjs", "draw.cjs", "figure.cjs"].map((name) => `((module) => {\n${source(name)}\nparts["./${name}"] = module.exports;\n})({ exports: {} });`);
  return `(() => {\n"use strict";\nconst parts = {};\nconst require = (name) => parts[name];\n${parts.join("\n")}\nreturn parts["./figure.cjs"];\n})()`;
}

// The bundled fonts (OFL) go into the page, so it looks the same on every machine.
const FONTS = [["Inter", "Inter-var.woff", "100 900"], ["EB Garamond", "EBGaramond-400.woff", "400 500"]].map(([family, file, weight]) => ({ family, weight, file: path.join(__dirname, "..", "art-motion", "fonts", file) }));
const fontsOf = (...themes) => FONTS.filter(({ family }) => family === "Inter" || themes.some((theme) => THEMES[theme].head.includes(family)));
const fontFace = (fonts) => fonts.map(({ family, weight, file }) => `@font-face { font-family: "${family}"; font-weight: ${weight}; font-display: block; src: url("data:font/woff;base64,${fs.readFileSync(file).toString("base64")}") format("woff"); }`).join("\n");

function page(raw) {
  const spec = prepare(raw);
  return `<!doctype html>
<html lang="${spec.lang === "zh" ? "zh-CN" : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(spec.title)}</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="${THEMES[spec.theme].accent}" d="M1 9h4v6H1zM6 5h4v10H6zM11 1h4v14h-4z"/></svg>`)}">
<style>${fontFace(fontsOf(spec.theme))}
${css(spec.theme)}
:root { color-scheme: ${THEMES[spec.theme].dark ? "dark" : "light"}; } ${ground(spec.theme, "html")} html { position: relative; min-height: 100%; } body { margin: 0; } main > .chart-pack.${spec.theme} { background: none; } main > .chart-pack::before { display: none; }
</style>
</head>
<body>
<main class="cp-host">
<figure id="chart" class="${classOf(spec)}">
${markup(spec)}
</figure>
</main>
<script>
${browserSource().replaceAll("</script", "<\\/script")}.attach(document.getElementById("chart"), ${json(spec)});
</script>
</body>
</html>
`;
}

// What `verify interaction` checks on the page: every bar against its number, and the hues of the shares.
function probe(spec, url, fonts) {
  const bars = (axis, selector = "#chart .cp-plot") => [{ selector, marks: "[data-value]", encoding: "length", axis, value: "data-value" }];
  const charts = { rungs: bars("x"), pairs: bars("x"), picks: bars("x"), evidence: bars("y"), hundred: [{ selector: "#chart .cp-plot", marks: "[data-series]", encoding: "position", category: "data-series" }] }[spec.type];
  return {
    schema: PROBE_SCHEMA, id: `chart-${spec.type}`, url,
    probes: [{ id: "chart", kind: "audit", viewports: [{ width: 1280, height: 900 }, { width: 390, height: 844 }], thresholds: { fonts }, ...(charts ? { declare: { charts } } : {}) }],
  };
}

function write(file, text) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, text);
}

function render(spec, out) {
  if (!/\.html?$/i.test(out)) throw new Error("--out must be an .html file");
  const html = page(spec);
  const probeFile = `${out.replace(/\.html?$/i, "")}.probe.json`;
  const fonts = [...new Set([...css(spec.theme || "paper").matchAll(/"([A-Z][A-Za-z0-9 ]+)"/g)].map((match) => match[1]))];
  write(out, html);
  write(probeFile, `${JSON.stringify(probe(spec, path.basename(out), fonts), null, 2)}\n`);
  const said = Object.fromEntries(HANDOFF.filter((key) => String(spec.handoff?.[key] ?? "").trim()).map((key) => [key, spec.handoff[key]]));
  const missing = HANDOFF.filter((key) => !said[key]);
  return {
    status: "rendered", type: spec.type, theme: spec.theme || "paper", html: out, probe: probeFile, handoff: said, ...(missing.length ? { missing } : {}),
    next: `Run \`designer-pipeline verify interaction --probe ${probeFile}\`, look at the page at both widths and drag it. ${missing.length ? `Then find what is weakest, what you gave up for the lead and what you are unsure of, and write them into the spec's handoff (missing: ${missing.join(", ")})` : "Then give the owner the page with its three handoff lines"}.`,
  };
}

// Every chart on one page, drawn from the examples, to choose a shape and a look by using them.
function gallery(out) {
  if (!/\.html?$/i.test(out)) throw new Error("--out must be an .html file");
  const dir = path.join(__dirname, "examples");
  const specs = Object.keys(CHARTS).map((type) => JSON.parse(fs.readFileSync(path.join(dir, `${type}.json`), "utf8")));
  write(out, `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>图表包</title>
<style>
${fontFace(FONTS)}
body { margin: 0; background: #d9d8d1; color: #1b1b18; font: 14px/1.5 "Inter", "Helvetica Neue", Arial, "Noto Sans SC", "PingFang SC", sans-serif; }
header { position: sticky; top: 0; z-index: 1; display: flex; gap: 16px; align-items: center; justify-content: space-between; padding: 12px 24px; background: #d9d8d1; }
header b { font-size: 16px; }
select { font: inherit; padding: 6px 8px; border: 1px solid #8b8a82; border-radius: 4px; background: #fbfaf6; color: inherit; }
main { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 620px), 1fr)); gap: 16px; padding: 0 16px 32px; }
section { min-width: 0; display: grid; } section > .cp-host { display: grid; } section .chart-pack { max-width: none; border-radius: 8px; } section .chart-pack .cp-title { font-size: min(var(--cp-title), 28px); }
</style>
</head>
<body>
<header><b>${specs.length} 种图</b><label>风格 <select><option value="">各自的</option>${Object.keys(THEMES).map((theme) => `<option>${theme}</option>`).join("")}</select></label></header>
<main></main>
<script>
const pack = ${browserSource().replaceAll("</script", "<\\/script")};
const specs = ${json(specs)};
const main = document.querySelector("main");
const places = specs.map(() => main.appendChild(document.createElement("section")));
let remove = [];
const show = (theme) => { remove.forEach((undo) => undo()); remove = specs.map((spec, index) => pack.mount(places[index], theme ? { ...spec, theme } : spec)); };
document.querySelector("select").addEventListener("change", (event) => show(event.target.value));
show("");
</script>
</body>
</html>
`);
  return { status: "written", html: out, charts: specs.length, looks: Object.keys(THEMES) };
}

// Three files for a project that does not have this skill, such as one worked on in another AI tool.
function kit(out) {
  const script = path.join(out, "chart-pack.js");
  const guide = path.join(out, "CHART-PACK.md");
  write(script, `// Generated by design-pipeline: chart-pack.cjs kit. Do not edit; generate it again.\n// Use: import { mount } from "./chart-pack.js"; const remove = mount(element, spec);\nconst pack = ${browserSource()};\nexport const mount = pack.mount;\nexport const problems = pack.problems;\nexport default pack.mount;\n`);
  write(guide, fs.readFileSync(GUIDE, "utf8"));
  const fonts = FONTS.map(({ file }) => { const to = path.join(out, path.basename(file)); fs.copyFileSync(file, to); return to; });
  return { status: "written", files: [script, guide, ...fonts], next: "Copy the files into the project and tell its agent to read CHART-PACK.md before drawing a chart" };
}

function main(args) {
  const option = (name) => { const at = args.indexOf(name); return at < 0 ? undefined : args[at + 1]; };
  const [command] = args;
  if (command === "render" && option("--spec") && option("--out")) return render(JSON.parse(fs.readFileSync(option("--spec"), "utf8")), option("--out"));
  if (command === "gallery" && option("--out")) return gallery(option("--out"));
  if (command === "kit" && option("--out")) return kit(option("--out"));
  throw new Error("Usage: chart-pack.cjs render --spec <chart.json> --out <chart.html>\n       chart-pack.cjs gallery --out <all.html>\n       chart-pack.cjs kit --out <dir>");
}

if (require.main === module) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { gallery, kit, page, probe, render };
