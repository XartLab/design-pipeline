"use strict";

// Faces of a lettering slot besides the code-drawn glyph set of lettering.cjs. A slot names its face
// in the manifest (`face`), so the glyphs a string needs are known when the slot is declared and the
// check can tell the user which characters the face cannot draw.
//
//   inter-extrabold, oswald-regular   open fonts (SIL OFL 1.1, tools/template-bank/fonts/<family>/ with the
//                              licence beside the file), set as outlines: no <text>, no font needed
//                              where the SVG is shown, the same bytes on every machine
//   seven-segment              digits, colon, point, minus and underscore drawn from bars
//
// set(face, text, x, y, h, options) follows lettering.setText: (x, y) is the top of the cap box (the
// digit box for segments) and the run is placed by its ink. It returns { svg, width, visibleWidth,
// left, behind }; `behind` is markup for layers that sit under the glyphs inside the slot group
// (keyline, unlit segments), drawn as class "lettering-shadow" so the contrast check skips them.

const path = require("node:path");
const font = require("./font-outline.cjs");
const segments = require("./segments.cjs");

const FONTS = path.join(__dirname, "fonts");

const FACES = {
  "inter-extrabold": { kind: "outline", file: "inter/inter-latin-800-normal.woff", label: "Inter ExtraBold, SIL OFL 1.1" },
  "oswald-regular": { kind: "outline", file: "oswald/oswald-latin-400-normal.woff", label: "Oswald Regular, SIL OFL 1.1" },
  "seven-segment": { kind: "segments", label: "seven-segment bars, drawn in code" },
};

const loaded = new Map();
const open = (face) => {
  if (!loaded.has(face)) loaded.set(face, font.load(path.join(FONTS, FACES[face].file)));
  return loaded.get(face);
};

const ids = () => Object.keys(FACES);
const exists = (face) => Object.hasOwn(FACES, face);

// Characters the face cannot draw in `text` (spaces are always fine).
function missing(face, text) {
  const chars = [...new Set([...String(text)].filter((ch) => ch !== " "))];
  if (FACES[face].kind === "outline") return font.missing(open(face), chars.join(""));
  return chars.filter((ch) => !segments.CHARACTERS.includes(ch));
}

// A short description of what the face draws, for the fix text of a finding.
function glyphs(face) {
  return FACES[face].kind === "outline" ? "printable ASCII letters, digits and punctuation" : segments.CHARACTERS.split("").join(" ");
}

const f1 = (v) => Number(v).toFixed(1);
const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function setOutline(face, text, x, y, h, o) {
  const f = open(face);
  const base = { cap: h, y: y + h, track: o.track ?? 0, slant: o.slant ?? 0, anchor: o.anchor || "start", x };
  let scaleX = o.scaleX ?? 1;
  if (o.fit > 0) {
    // the ink width is linear in the stretch once the tracking is fixed
    const w1 = font.text(f, text, { ...base, scaleX: 1 }).ink;
    const w2 = font.text(f, text, { ...base, scaleX: 2 }).ink;
    scaleX = (o.fit - (2 * w1 - w2)) / (w2 - w1);
    if (!(scaleX > 0.05 && scaleX < 6)) throw font.invalid(`the line cannot be stretched to ${Math.round(o.fit)} px: the stretch would be ${scaleX.toFixed(2)}. Fix: raise the tracking, lower fit or use fewer characters`);
  }
  const r = font.text(f, text, { ...base, scaleX });
  const meta = `face=${face} track=${base.track} scaleX=${Number(scaleX.toFixed(4))} slant=${base.slant}`;
  const behind = o.stroke && o.stroke.width > 0
    ? `<g class="lettering-shadow" fill="${esc(o.stroke.fill)}" stroke="${esc(o.stroke.fill)}" stroke-width="${f1(2 * o.stroke.width)}" stroke-linejoin="round"><path d="${r.d}"/></g>`
    : "";
  return { svg: `<g class="lettering" fill="${esc(o.fill)}" data-text="${esc(text)}" data-lettering="${meta}"><path d="${r.d}" fill-rule="nonzero"/></g>`, width: r.width, visibleWidth: r.ink, left: r.inkLeft, behind, scaleX };
}

function setSegments(text, x, y, h, o) {
  const keys = ["width", "stem", "bar", "gap", "slant", "space", "dot"];
  const given = Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  const r = segments.set(text, { x, y: y + h, height: h, anchor: o.anchor || "start", ...given });
  const meta = `face=seven-segment ${Object.keys(given).sort().map((k) => `${k}=${given[k]}`).join(" ")}`.trim();
  const behind = o.ghost > 0 && r.off
    ? `<g class="lettering-shadow" fill="${esc(o.fill)}" fill-opacity="${Number(o.ghost).toFixed(2)}"><path d="${r.off}"/></g>`
    : "";
  return { svg: `<g class="lettering" fill="${esc(o.fill)}" data-text="${esc(text)}" data-lettering="${meta}">${r.lit ? `<path d="${r.lit}"/>` : ""}</g>`, width: r.width, visibleWidth: r.width, left: o.anchor === "middle" ? x - r.width / 2 : o.anchor === "end" ? x - r.width : x, behind, scaleX: 1 };
}

function set(face, text, x, y, h, options = {}) {
  if (!exists(face)) throw font.invalid(`unknown lettering face ${JSON.stringify(face)}. Fix: use one of ${ids().join(", ")}`);
  return FACES[face].kind === "outline" ? setOutline(face, String(text), x, y, h, options) : setSegments(String(text), x, y, h, options);
}

module.exports = { FACES, ids, exists, missing, glyphs, set };
