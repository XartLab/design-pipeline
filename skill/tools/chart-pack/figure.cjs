"use strict";

// A chart as a figure: the spec contract, the looks, the markup and the one control. It needs no Node
// API, so chart-pack.cjs uses it to write a page and `kit` ships it, with draw.cjs, to other projects.

const { CHARTS, draw } = require("./draw.cjs");
const { WORDS, esc } = require("./marks.cjs");
const { nodesOf } = require("./shapes.cjs");

const SANS = '"Inter", "Helvetica Neue", "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
const SERIF = '"EB Garamond", "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif';
const DEEP = ["#4f8a5b", "#bf5f7c", "#3f7fbf", "#a8741a", "#7468b3", "#7b766a"];
const LIGHT = ["#7fcf9a", "#f39ab3", "#7fb8f0", "#e8b860", "#b3a6f0", "#a9b1ba"];
// under: what the marks sit on. mark, pale and faint: the fills of data. accent: the one thing picked.
// weave: what a filled shape is made of (marks.cjs). hues: for members that differ in kind, not in size;
// many: every member gets its own. paper: the ground has a texture. rough: edges are cut, not ruled.
const THEMES = {
  // Coloured paper on oat board: each shape a cut sheet with a hand-printed grid, darker where two overlap.
  cutout: { ground: "#ded5c4", under: "#ded5c4", ink: "#141413", soft: "#4c4942", mark: "#2f80cf", pale: "#e39ab0", faint: "#b3a78f", track: "#cbc1ae", hair: "#c5bba7", accent: "#e2573b", accentText: "#882611", head: SANS, title: 28, lead: 52, weave: "grid", hues: ["#46a35c", "#2f80cf", "#e39ab0", "#e2a744", "#8379bd", "#8b867a"], many: true, paper: true, rough: true },
  // An essay: ivory paper, a serif headline, pen hatching, one clay mark.
  paper: { ground: "#faf9f5", under: "#faf9f5", ink: "#141413", soft: "#5e5d57", mark: "#141413", pale: "#8d8a7e", faint: "#b9b6aa", track: "#efece2", hair: "#e3e0d5", accent: "#d97757", accentText: "#994425", head: SERIF, title: 28, lead: 52, weave: "hatch", hues: DEEP, paper: true, rough: true },
  // A report: a beige board with an inset panel, deep and light green, navy for the picked row.
  report: { ground: "#edece3", under: "#fbfaf6", ink: "#1b1b18", soft: "#5c5b53", mark: "#2f7f69", pale: "#9ad2bd", faint: "#c3ccc3", track: "#efeee5", hair: "#e2e0d5", accent: "#40348a", accentText: "#40348a", head: SANS, title: 24, lead: 44, hues: DEEP },
  // A journal figure: white ground, thin dark axes, sans throughout, one blue.
  journal: { ground: "#ffffff", under: "#ffffff", ink: "#111111", soft: "#555555", mark: "#111111", pale: "#9db9d3", faint: "#b4b4b4", track: "#f3f4f5", hair: "#e6e6e6", accent: "#2166ac", accentText: "#2166ac", head: SANS, title: 20, lead: 36, hues: DEEP },
  // A console: near-black card, marks woven from small lit cells, ice blue with amber for the picked one.
  night: { ground: "#090b0e", under: "#12161b", ink: "#eef2f6", soft: "#9aa5b1", mark: "#9ed0f5", pale: "#5b8fb8", faint: "#3a5064", track: "#1a2027", hair: "#252d36", accent: "#ffb657", accentText: "#ffc069", head: SANS, title: 16, lead: 40, weave: "cells", hues: LIGHT, dark: true },
  // A poster: one deep blue, ivory threads, a vermilion mark, type large enough to read across a room.
  poster: { ground: "#14246e", under: "#14246e", ink: "#f7f2e6", soft: "#bcc5ee", mark: "#f7f2e6", pale: "#97a5e6", faint: "#6273c9", track: "#1e3080", hair: "#30429a", accent: "#ff7c4f", accentText: "#ff9f7d", head: SANS, title: 36, lead: 76, weave: "threads", hues: LIGHT, dark: true },
};

const LIMITS = { days: [3, 400], rungs: [2, 20], hundred: [2, 6], pairs: [1, 14], picks: [2, 14], evidence: [8, 5000], interval: [1, 20], spread: [1, 8], multiples: [2, 12], funnel: [2, 8], bridge: [2, 12], calendar: [14, 371], forecast: [4, 36], dial: [2, 6], links: [2, 120], matrix: [2, 20], clock: [3, 60], paths: [2, 5], tokens: [4, 240] };
const NEEDS = { days: ["y"], rungs: ["value"], hundred: ["value"], pairs: ["a", "b"], picks: ["value"], evidence: ["value"], interval: ["value", "low", "high"], spread: [], multiples: [], funnel: ["value"], bridge: ["value"], calendar: ["y"], forecast: ["y"], dial: ["value"], links: ["value"], matrix: [], clock: ["value"], paths: [], tokens: ["value"] };
const LENGTHS = ["rungs", "hundred", "pairs", "picks", "funnel", "calendar", "dial", "links", "clock", "tokens"]; // a length or a share, never below zero
const HANDOFF = ["weakest", "gaveUp", "unsure"];
const KEYS = ["type", "theme", "lang", "title", "unit", "source", "sample", "data", "times", "series", "reference", "goal", "at", "handoff"];

const named = (value) => typeof value === "string" && value.trim() !== "";
const finite = (value) => typeof value === "number" && Number.isFinite(value);

const dated = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(`${x}T00:00:00Z`).toISOString().startsWith(x);
const monthOf = (x) => Number(x.slice(0, 4)) * 12 + Number(x.slice(5, 7));

// Every problem at once, each saying what to write instead.
function problems(spec) {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) return ["the spec must be a JSON object"];
  const out = [];
  const { type } = spec;
  const unknown = Object.keys(spec).filter((key) => !KEYS.includes(key));
  if (unknown.length) out.push(`unknown keys: ${unknown.join(", ")}; use ${KEYS.join(", ")}`);
  if (!Object.hasOwn(CHARTS, type ?? "")) return [...out, `type must be one of ${Object.keys(CHARTS).join(", ")}`];
  if (spec.theme !== undefined && !Object.hasOwn(THEMES, spec.theme)) out.push(`theme must be one of ${Object.keys(THEMES).join(", ")}`);
  if (spec.lang !== undefined && !Object.hasOwn(WORDS, spec.lang)) out.push(`lang must be one of ${Object.keys(WORDS).join(", ")}`);
  if (!named(spec.title)) out.push("title must be the question the chart answers");
  if (!named(spec.source) && spec.sample !== true) out.push("source must say where the numbers come from, or sample must be true for invented ones");
  if (spec.unit !== undefined && typeof spec.unit !== "string") out.push("unit must be text");
  for (const key of ["at", "reference", "goal"]) if (spec[key] !== undefined && !finite(spec[key])) out.push(`${key} must be a number`);
  if (spec.handoff !== undefined && (typeof spec.handoff !== "object" || spec.handoff === null || Object.keys(spec.handoff).some((key) => !HANDOFF.includes(key)))) out.push(`handoff may hold ${HANDOFF.join(", ")}`);
  if (type === "pairs" && !(Array.isArray(spec.series) && spec.series.length === 2 && spec.series.every(named))) out.push("series must name what a and b are, for example [\"after\", \"before\"]");
  const timed = ["multiples", "picks", "matrix"].includes(type);
  if (timed && !(Array.isArray(spec.times) && spec.times.length >= 2 && spec.times.every(named))) out.push("times must name at least two points in time");
  const [least, most] = LIMITS[type];
  if (!Array.isArray(spec.data) || spec.data.length < least || spec.data.length > most) return [...out, `data must list ${least} to ${most} items for ${type}${["hundred", "dial"].includes(type) ? "; group the small ones and name the group" : ""}`];
  const names = new Set();
  const label = { days: "x", calendar: "x", forecast: "x", evidence: "text", tokens: "text", links: "from" }[type] || "name";
  for (const [index, item] of spec.data.entries()) {
    const at = `data[${index}]`;
    const say = (text) => out.push(`${at}${text}`);
    if (!named(item?.[label])) { say(` needs ${label}`); continue; }
    if (!["evidence", "tokens", "links"].includes(type) && names.has(item[label])) say(` repeats ${item[label]}`);
    names.add(item[label]);
    const numbers = NEEDS[type].filter((key) => !finite(item[key]));
    for (const key of numbers) say(`.${key} must be a number; leave the item out when it is missing`);
    if (type === "links" && !(named(item.to) && item.to !== item.from)) say(" needs to, a different member than from");
    if (type === "paths" && !(Array.isArray(item.steps) && item.steps.length >= 2 && item.steps.length <= 6 && item.steps.every(named) && item.steps.length === spec.data[0]?.steps?.length)) say(".steps must name 2 to 6 steps, as many as in every other path");
    if (type === "calendar" && !(dated(item.x) && (!index || !named(spec.data[index - 1]?.x) || item.x > spec.data[index - 1].x))) say(".x must be a date such as 2026-04-01, in order");
    if (type === "forecast" && !(/^\d{4}-(0[1-9]|1[0-2])$/.test(item.x) && (!index || !named(spec.data[index - 1]?.x) || monthOf(item.x) === monthOf(spec.data[index - 1].x) + 1) && !(item.y <= 0))) say(" must be a month such as 2026-04, each one after the last, with y above 0");
    if (type === "funnel" && index && item.value > spec.data[index - 1]?.value) say(".value is larger than the step before; a funnel only narrows");
    if (["spread", "multiples", "picks", "matrix"].includes(type)) {
      if (!Array.isArray(item.values) || !item.values.length || !item.values.every((value) => finite(value) || (type === "matrix" && value === null)) || item.values.every((value) => value === null)) { say(`.values must list numbers${type === "matrix" ? ", or null where there is none yet" : ""}`); continue; }
      if (timed && Array.isArray(spec.times) && item.values.length !== spec.times.length) say(".values needs one number for each of times");
    }
    if (numbers.length) continue;
    if (LENGTHS.includes(type)) for (const key of NEEDS[type]) if (item[key] < 0) say(`.${key} is negative; a length or a share cannot be`);
    if (type === "interval" && !(item.low <= item.value && item.value <= item.high)) say(" must have low <= value <= high");
    if (type === "days" && (item.low !== undefined || item.high !== undefined) && !(finite(item.low) && finite(item.high) && item.low <= item.y && item.y <= item.high)) say(" needs numbers with low <= y <= high, or neither low nor high");
  }
  if (out.length) return out;
  if (type === "forecast" && !(spec.goal > spec.data.at(-1).y)) out.push("goal must be a number above the last month");
  if (type === "funnel" && spec.data.slice(0, -1).some((item) => item.value === 0)) out.push("only the last step of a funnel can be 0");
  if (type === "links" && nodesOf(spec.data).length > 18) out.push("links draws at most 18 members; group the small ones");
  if (type === "calendar" && Date.parse(spec.data.at(-1).x) - Date.parse(spec.data[0].x) > 371 * 86400000) out.push("calendar covers at most a year");
  if (LENGTHS.includes(type) && !spec.data.some((item) => NEEDS[type].some((key) => item[key] > 0))) out.push("every value is 0, so there is nothing to draw");
  if (type === "spread" && spec.data.reduce((total, item) => total + item.values.length, 0) > 1500) out.push("spread draws one dot per record, at most 1500; draw a sample and say so in source");
  return out;
}

// Paper: a fine grain, a slow unevenness and a few specks, as one tile that repeats without a seam.
const PAPER = (() => {
  const layers = [["g", ".8", 3, ".42 0 0 0 -.15"], ["m", ".0065", 2, ".15 0 0 0 -.062"], ["s", ".42", 1, "4 0 0 0 -2.95"]];
  const filters = layers.map(([id, frequency, octaves, alpha], n) => `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="${octaves}" seed="${n + 3}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .25 0 0 0 0 .17 ${alpha}"/></filter>`);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="460" height="460">${filters.join("")}${layers.map(([id]) => `<rect width="460" height="460" filter="url(#${id})"${id === "s" ? ' opacity=".28"' : ""}/>`).join("")}</svg>`)}`;
})();

const ground = (theme) => `${THEMES[theme].ground}${THEMES[theme].paper ? ` url("${PAPER}")` : ""}`;

function css(theme) {
  const t = THEMES[theme];
  const on = `.chart-pack.${theme}`;
  const shape = `
.cp-host { container-type: inline-size; }
.chart-pack, .chart-pack * { box-sizing: border-box; }
.chart-pack { position: relative; isolation: isolate; width: 100%; min-width: 0; max-width: 1040px; margin: 0 auto; padding: clamp(24px, 5cqi, 56px) clamp(16px, 4cqi, 48px); color: var(--cp-ink); font: 13px/1.5 ${SANS}; text-align: start; font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; }
.chart-pack .cp-title { margin: 0; font: 600 var(--cp-title)/1.25 var(--cp-head); letter-spacing: -0.01em; text-wrap: balance; }
.chart-pack .cp-answer { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 16px; margin: 12px 0 24px; min-height: calc(var(--cp-lead) * 1.2); }
.chart-pack .cp-answer b { font: 500 var(--cp-lead)/1.1 var(--cp-head); font-variant-numeric: lining-nums tabular-nums; letter-spacing: -0.03em; white-space: nowrap; }
.chart-pack .cp-answer small { font-size: 20px; letter-spacing: 0; }
.chart-pack .cp-answer span { font-size: 16px; color: var(--cp-soft); text-wrap: pretty; }
.chart-pack .cp-plot { touch-action: pan-y; cursor: ew-resize; user-select: none; -webkit-user-select: none; }
.chart-pack .cp-plot.cp-rows { cursor: pointer; }
.chart-pack svg { display: block; max-width: 100%; isolation: isolate; }
.chart-pack svg text { font-size: 13px; fill: var(--cp-soft); }

.chart-pack svg .big { font: 600 20px var(--cp-head); }
.chart-pack svg text.strong { fill: var(--cp-ink); } .chart-pack svg text.accent-text { fill: var(--cp-accent-text); } .chart-pack svg .bold { font-weight: 600; }
.chart-pack .ink { fill: var(--cp-mark); } .chart-pack .pale { fill: var(--cp-pale); } .chart-pack .faint { fill: var(--cp-faint); } .chart-pack .track { fill: var(--cp-track); } .chart-pack .shade0 { fill: var(--cp-faint); } .chart-pack .shade1 { fill: var(--cp-pale); }
.chart-pack .hollow { fill: var(--cp-under); stroke: var(--cp-mark); stroke-width: 1.5; } .chart-pack .accent { fill: var(--cp-accent); }
.chart-pack .hair { stroke: var(--cp-hair); shape-rendering: crispEdges; } .chart-pack .dash { stroke: var(--cp-faint); stroke-dasharray: 1.5 3.5; } .chart-pack .stem { stroke: var(--cp-mark); stroke-width: 1.5; } .chart-pack .stem.thin { stroke-width: 1; }
.chart-pack .thread { fill: none; stroke: var(--cp-soft); stroke-width: 1; stroke-linejoin: round; } .chart-pack .thread.lead { stroke: var(--cp-mark); stroke-width: 2; } .chart-pack .thread.quiet { stroke: var(--cp-faint); stroke-opacity: 0.7; } .chart-pack .thread.guess { stroke: var(--cp-accent); stroke-width: 2; stroke-dasharray: 6 5; }
.chart-pack .spoke { stroke: var(--cp-mark); } .chart-pack .spoke.pale, .chart-pack .spoke.shade1 { stroke: var(--cp-pale); } .chart-pack .spoke.shade0 { stroke: var(--cp-faint); } .chart-pack .spoke.accent { stroke: var(--cp-accent); } .chart-pack .spoke.cells { stroke-dasharray: 6 2.5; } .chart-pack .spoke.grid { stroke-dasharray: 11 1; }
.chart-pack .bond { fill: none; stroke: var(--cp-faint); stroke-opacity: 0.45; stroke-linecap: round; } .chart-pack .bond.on { stroke: var(--cp-mark); stroke-opacity: 0.9; }
.chart-pack .orbit { fill: none; stroke: var(--cp-hair); } .chart-pack .ring { fill: none; stroke: var(--cp-accent); stroke-width: 2; }
.chart-pack .cursor { stroke: var(--cp-accent); stroke-width: 1.5; } .chart-pack .cursor.thin { stroke-width: 1; stroke-opacity: 0.5; }
.chart-pack .window { fill: none; stroke: var(--cp-accent); stroke-width: 1.5; stroke-dasharray: 3 3; } .chart-pack .window.quiet { stroke: var(--cp-pale); stroke-width: 1; }
.chart-pack .route { fill: none; stroke-width: 2; stroke-linejoin: round; } .chart-pack .tag { --tone: var(--cp-soft); box-sizing: border-box; display: grid; place-items: center; width: 100%; height: 100%; border: 1.5px solid var(--tone); border-radius: 6px; background: color-mix(in srgb, var(--tone) 14%, var(--cp-under)); color: var(--cp-ink); font-size: 13px; line-height: 17px; text-align: center; white-space: nowrap; } .chart-pack .tag.dim { border-color: color-mix(in srgb, var(--tone) 40%, var(--cp-under)); background: color-mix(in srgb, var(--tone) 6%, var(--cp-under)); color: var(--cp-soft); } .chart-pack .tag.word { border: 0; border-radius: 3px; background: color-mix(in srgb, var(--cp-track) 60%, var(--cp-under)); color: var(--cp-soft); font-size: 16px; } .chart-pack .tag.word.on { background: color-mix(in srgb, var(--cp-accent) var(--share), var(--cp-under)); color: var(--cp-ink); } .chart-pack .off { opacity: 0.3; } .chart-pack .lead-line { stroke: var(--cp-soft); stroke-opacity: 0.6; } .chart-pack .press { fill: none; stroke: #141413; }
${t.hues.map((hue, n) => `.chart-pack .h${n} { stroke: var(--cp-c${n}); } .chart-pack .tag.h${n} { --tone: var(--cp-c${n}); } .chart-pack .a${n} { fill: var(--cp-c${n}); } .chart-pack .cp-defs .c${n} { fill: var(--cp-c${n}); }`).join("\n")}
.chart-pack .cp-panel { position: relative; min-width: 0; }
.chart-pack .cp-control { margin: 8px 0 0; }
.chart-pack input[type="range"] { appearance: none; display: block; width: 100%; height: 32px; margin: 0; background: linear-gradient(var(--cp-faint), var(--cp-faint)) center / 100% 1px no-repeat; cursor: ew-resize; }
.chart-pack input[type="range"]::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px; background: var(--cp-accent); border: 3px solid var(--cp-under); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--cp-accent); }
.chart-pack input[type="range"]::-moz-range-thumb { box-sizing: border-box; width: 16px; height: 16px; background: var(--cp-accent); border: 3px solid var(--cp-under); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--cp-accent); }
.chart-pack .cp-plot.cp-rows + .cp-control { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
.chart-pack .cp-plot.cp-rows:has(+ .cp-control input:focus-visible), .chart-pack :focus-visible { outline: 2px solid var(--cp-accent-text); outline-offset: 4px; }
.chart-pack .cp-facts { display: grid; grid-template-columns: repeat(3, 1fr); margin: 24px 0 0; border-top: 1px solid var(--cp-hair); }
.chart-pack .cp-facts div { padding: 12px 12px 0 0; } .chart-pack .cp-facts div + div { padding-inline-start: 16px; border-inline-start: 1px solid var(--cp-hair); } .chart-pack .cp-facts dt { color: var(--cp-soft); } .chart-pack .cp-facts dd { margin: 0; font-size: 16px; font-weight: 600; }
.chart-pack .cp-key { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 24px; margin: 32px 0 0; padding-top: 16px; border-top: 1px solid var(--cp-hair); color: var(--cp-soft); }
.chart-pack .cp-key dd { margin: 0; min-width: 0; text-wrap: pretty; }
.chart-pack summary { width: max-content; min-height: 24px; margin-top: -2px; cursor: pointer; list-style: none; text-decoration: underline; text-decoration-color: var(--cp-faint); text-underline-offset: 3px; } .chart-pack summary::-webkit-details-marker { display: none; }
.chart-pack .cp-data { overflow-x: auto; } .chart-pack table { border-collapse: collapse; margin-top: 8px; } .chart-pack th, .chart-pack td { padding: 4px 16px 4px 0; text-align: start; font-weight: 400; border-bottom: 1px solid var(--cp-hair); } .chart-pack thead th { font-weight: 600; } .chart-pack .n { text-align: end; }
@container (min-width: 800px) {
  .chart-pack.cp-side .cp-body { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); column-gap: 48px; align-items: center; }
  .chart-pack.cp-side .cp-answer { display: block; margin: 24px 0 0; } .chart-pack.cp-side .cp-answer span { display: block; margin-top: 12px; }
}`;
  const names = ["ground", "under", "ink", "soft", "mark", "pale", "faint", "track", "hair", "accent", "head"];
  const weave = t.weave ? [...["ink", "pale", "faint"], ...(t.many ? t.hues.map((hue, n) => `c${n}`) : []), "accent"].map((tone) => `${on} .bar.${tone} { fill: url("#cp-${theme}-${tone}"); }`).join("\n") : "";
  // Cut paper: uneven edges, and where two sheets overlap the colours multiply.
  const many = t.many ? `${t.hues.map((hue, n) => `${on} .tick.c${n} { fill: var(--cp-c${n}); } ${on} .spoke.c${n} { stroke: var(--cp-c${n}); }`).join("\n")}\n${on} .bar, ${on} .rung, ${on} .spoke, ${on} .tick { mix-blend-mode: multiply; } ${on} .bar.solo { mix-blend-mode: normal; }\n${on} .track { fill-opacity: 0.55; }` : "";
  const rough = t.rough ? `${on} .bar:not(.flat), ${on} .rung, ${on} .thread.lead { filter: url("#cp-${theme}-rough"); }` : "";
  return `${shape}
${on} { ${names.map((name) => `--cp-${name}: ${t[name]};`).join(" ")} --cp-accent-text: ${t.accentText}; --cp-title: ${t.title}px; --cp-lead: ${t.lead}px; ${t.hues.map((hue, n) => `--cp-c${n}: ${hue};`).join(" ")} }
${on} { background: ${ground(theme)}; }
${t.under === t.ground ? "" : `${on} .cp-panel { padding: 24px clamp(12px, 3cqi, 32px); background: var(--cp-under); border: 1px solid var(--cp-hair); border-radius: 8px; }`}
${weave}
${many}
${rough}
`;
}

function table(spec) {
  const words = WORDS[spec.lang];
  const ranged = spec.type === "days" && spec.data.some((item) => item.low !== undefined);
  const columns = {
    days: [[words.when, "x"], [words.value, "y"], ...(ranged ? [[words.low, "low"], [words.high, "high"]] : [])],
    calendar: [[words.when, "x"], [words.value, "y"]], forecast: [[words.when, "x"], [words.value, "y"]], links: [[words.name, "from"], [words.other, "to"], [words.value, "value"]],
    interval: [[words.name, "name"], [words.value, "value"], [words.low, "low"], [words.high, "high"]],
    pairs: [[words.name, "name"], ...(spec.series || []).map((name, at) => [name, at ? "b" : "a"])],
    paths: [[words.name, "name"]],
    tokens: [[words.name, "text"], [words.value, "value"]],
    evidence: [[words.name, "text"], [words.value, "value"]],
  }[spec.type] || [[words.name, "name"], ...(spec.data[0].value === undefined ? [] : [[words.value, "value"]])];
  const listed = spec.type === "paths" ? spec.data[0].steps.map((step, n) => String(n + 1)) : spec.type === "spread" ? [words.value] : ["multiples", "picks", "matrix"].includes(spec.type) ? spec.times : [];
  const names = [...columns.map(([name]) => name), ...listed];
  const rows = spec.data.map((item) => [...columns.map(([, key]) => item[key] ?? ""), ...(spec.type === "spread" ? [item.values.join(", ")] : listed.length ? item.values || item.steps : [])]);
  const numeric = names.map((name, n) => (spec.type === "spread" && n > 0) || rows.some((row) => typeof row[n] === "number"));
  const end = (n) => (numeric[n] ? ' class="n"' : "");
  const head = names.map((name, n) => `<th scope="col"${end(n)}>${esc(name)}</th>`).join("");
  const body = rows.map(([first, ...rest]) => `<tr><th scope="row">${esc(first)}</th>${rest.map((value, n) => `<td${end(n + 1)}>${esc(value ?? "")}</td>`).join("")}</tr>`);
  return `<table><thead><tr>${head}</tr></thead><tbody>${body.join("")}</tbody></table>`;
}

// The spec with its defaults, or an error that lists every problem. handoff is for the owner, not the reader.
function prepare(raw, id = "chart") {
  const found = problems(raw);
  if (found.length) throw Object.assign(new Error(found.join("\n")), { problems: found });
  const { handoff, ...given } = raw;
  const spec = { theme: "paper", lang: "zh", unit: "", reference: 0, ...given, id };
  const { weave, rough, many, hues } = THEMES[spec.theme];
  return { ...spec, weave, rough, hues: many ? hues.length : 0 };
}

const classOf = (spec) => `chart-pack ${spec.theme}${draw(spec).side ? " cp-side" : ""}`;
const factsOf = (facts) => facts.map(([name, value]) => `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join("");

// The inside of the figure, drawn once at a width; attach() draws it again at the real one.
function markup(spec, width = 900) {
  const words = WORDS[spec.lang];
  const first = draw(spec, { width });
  const { min, max, step, value, text, rows } = first.control;
  const unit = first.answer.unit ? `<small> ${esc(first.answer.unit.trim())}</small>` : "";
  const origin = [spec.sample ? words.sample : "", spec.source].filter(Boolean);
  const hint = ["pairs", "picks", "forecast", "tokens"].includes(spec.type) ? [] : [rows ? words.touch : words.drag];
  return `<div class="cp-body"><div><h1 class="cp-title">${esc(spec.title)}</h1>
<p class="cp-answer"><b>${esc(first.answer.value)}${unit}</b><span>${esc(first.answer.text)}</span></p></div>
<div class="cp-panel"><div class="cp-plot${rows ? " cp-rows" : ""}">${first.svg}</div>
<div class="cp-control"><input type="range" aria-label="${esc(words.control[spec.type])}" min="${min}" max="${max}" step="${step}" value="${value}" aria-valuetext="${esc(text)}"></div>${first.facts ? `<dl class="cp-facts">${factsOf(first.facts)}</dl>` : ""}</div></div>
<figcaption><dl class="cp-key"><dt>${esc(words.read)}</dt><dd>${esc([...first.key, ...hint].join(words.stop))}</dd><dt>${esc(words.source)}</dt><dd>${esc(origin.join(words.stop))}</dd><dt>${esc(words.data)}</dt><dd><details><summary>${esc(words.table(spec.data.length))}</summary><div class="cp-data">${table(spec)}</div></details></dd></dl></figcaption>`;
}

// A jump (a click, a key) moves the marks from where they were; a drag already moves with the hand.
const MOVES = ["x", "y", "width", "height", "cx", "cy", "r", "x1", "x2", "y1", "y2", "d", "fill-opacity", "stroke-width"];
const NUMBER = /-?\d+(?:\.\d+)?/g;
const snapshot = (plot) => [...plot.querySelectorAll("svg *")].map((el) => [el.tagName, Object.fromEntries(MOVES.map((name) => [name, el.getAttribute(name)]))]);
function glide(plot, before) {
  const now = [...plot.querySelectorAll("svg *")];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || now.length !== before.length || now.some((el, index) => el.tagName !== before[index][0])) return;
  const moves = now.flatMap((el, index) => MOVES.flatMap((name) => {
    const [from, to] = [before[index][1][name], el.getAttribute(name)];
    if (from === to || from === null || to === null) return [];
    const [a, b] = [from.match(NUMBER) || [], to.match(NUMBER) || []];
    return a.length === b.length ? [{ el, name, to, a: a.map(Number), b: b.map(Number) }] : [];
  }));
  const start = performance.now();
  const tick = (time) => {
    if (!plot.contains(now[0])) return;
    const share = Math.min(1, Math.max(0, (time - start) / 220));
    const eased = 1 - (1 - share) ** 3;
    for (const { el, name, to, a, b } of moves) { let n = -1; el.setAttribute(name, share === 1 ? to : to.replace(NUMBER, () => { n += 1; return (a[n] + (b[n] - a[n]) * eased).toFixed(2); })); }
    if (share < 1) requestAnimationFrame(tick);
  };
  tick(start);
}

// The slider is the one control: a drag or a click on the drawing only sets its value, so the keyboard,
// a screen reader and the pointer reach the same states. Returns a function that detaches the figure.
function attach(figure, spec) {
  const [plot, slider, value, said] = [".cp-plot", "input", ".cp-answer b", ".cp-answer span"].map((selector) => figure.querySelector(selector));
  let shown;
  let frame = 0;
  let dragging = false;
  let moved = false; // until then the chart stands where its author put it, between two steps or not
  const facts = figure.querySelector(".cp-facts");
  const paint = () => {
    frame = 0;
    if (!plot.clientWidth) return;
    const before = dragging || shown?.width !== Math.max(280, plot.clientWidth) ? null : snapshot(plot);
    shown = draw(spec, { width: plot.clientWidth, at: moved ? Number(slider.value) : undefined });
    plot.innerHTML = shown.svg;
    if (before) glide(plot, before);
    if (facts) facts.innerHTML = factsOf(shown.facts);
    value.firstChild.data = shown.answer.value;
    said.textContent = shown.answer.text;
    slider.setAttribute("aria-valuetext", shown.control.text);
    if (shown.control.rows) return;
    // The handle hangs from the line in the drawing: the track covers the scale, half a handle wider.
    slider.style.marginInlineStart = `${shown.control.left - 8}px`;
    slider.style.width = `${shown.control.right - shown.control.left + 16}px`;
  };
  const ask = () => { frame ||= requestAnimationFrame(paint); };
  const move = () => { moved = true; ask(); };
  const point = (event) => { const box = plot.getBoundingClientRect(); slider.value = shown.control.from(event.clientX - box.left, event.clientY - box.top); move(); };
  slider.addEventListener("input", move);
  // In a list, down is the next row; a slider's own down is one less.
  slider.addEventListener("keydown", (event) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!by || !shown.control.rows) return;
    event.preventDefault();
    slider.value = Number(slider.value) + by;
    move();
  });
  plot.addEventListener("pointerdown", (event) => { if (event.button === 0 && shown) { plot.setPointerCapture(event.pointerId); slider.focus({ preventScroll: true, focusVisible: false }); point(event); } });
  plot.addEventListener("pointermove", (event) => { if (plot.hasPointerCapture(event.pointerId)) { dragging = true; point(event); } });
  plot.addEventListener("lostpointercapture", () => { dragging = false; });
  const sizes = new ResizeObserver(ask);
  sizes.observe(plot);
  paint();
  return () => { sizes.disconnect(); cancelAnimationFrame(frame); };
}

let count = 0;
// For a page that is not written by chart-pack.cjs: puts a chart into an element and returns its remover.
function mount(element, raw) {
  const spec = prepare(raw, `chart-pack-${count += 1}`);
  const style = document.createElement("style");
  style.textContent = css(spec.theme);
  const figure = document.createElement("figure");
  figure.className = classOf(spec);
  figure.innerHTML = markup(spec, element.clientWidth || 900);
  const host = document.createElement("div");
  host.className = "cp-host";
  host.append(figure);
  element.replaceChildren(style, host);
  const detach = attach(figure, spec);
  return () => { detach(); element.replaceChildren(); };
}

module.exports = { HANDOFF, LIMITS, THEMES, attach, classOf, css, ground, markup, mount, prepare, problems };
