"use strict";

// `reference refine` (OpenSpec change reference-refine-rounds): one round of comparing a render with its
// reference still, using the same model-free pixel measures `reference canvas --image` and the template
// bank use (reference-measure.cjs). A round lists each property's delta, the tolerance, and where the
// render lacks a reference colour; rounds are recorded beside the output and the loop stops when every
// delta is inside its tolerance, after two rounds without improvement, or at the round limit.
// The tolerances below are starting values, not yet calibrated against a reference set; a result inside
// them is conformance with the measured reference, never visual acceptance.

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { fail } = require("./contract-utils.cjs");

const SCOPE = "reference refine";
const ROUNDS_SCHEMA = "design-pipeline.reference-refine-rounds.v1";
const FILE = "rounds.json";
const DEFAULT_MAX_ROUNDS = 8;
const STALL_ROUNDS = 2;
const PALETTE_MIN_SHARE = 0.05;

// Per-property tolerance on the absolute difference of a reference-measure feature.
const FEATURE_TOLERANCE = {
  ground_L: 0.05, ground_C: 0.03, accent_share: 0.05, neutral_share: 0.1,
  hue_spread: 20, weight_off: 0.1, lr_symmetry: 0.1, quiet_share: 0.1,
};
// OKLab distance x 100 between a reference palette colour and the nearest render colour.
const PALETTE_TOLERANCE = 8;

const HINTS = {
  ground_L: (d) => `the ground is ${d > 0 ? "lighter" : "darker"} than the reference: ${d > 0 ? "lower" : "raise"} the background lightness`,
  ground_C: (d) => `the ground is ${d > 0 ? "more" : "less"} saturated than the reference`,
  accent_share: (d) => `${d > 0 ? "too much" : "too little"} strongly saturated area`,
  neutral_share: (d) => `${d > 0 ? "too much" : "too little"} neutral area`,
  hue_spread: (d) => `the hues are ${d > 0 ? "more" : "less"} spread than the reference`,
  weight_off: (d) => `the visual weight sits ${d > 0 ? "farther from" : "nearer to"} the centre than in the reference`,
  lr_symmetry: (d) => `the layout is ${d > 0 ? "more" : "less"} left-right symmetric than the reference`,
  quiet_share: (d) => `${d > 0 ? "more" : "less"} empty space than the reference`,
};

const slugify = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "reference";
const round = (value, places = 3) => Math.round(value * 10 ** places) / 10 ** places;

const lab = ({ L, C, hue }) => [L, C * Math.cos((hue * Math.PI) / 180), C * Math.sin((hue * Math.PI) / 180)];
const distance = (a, b) => 100 * Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

/** The deltas of one render against its reference, from two reference-measure.measurePixels results. */
function compareMeasures(reference, render) {
  const deltas = [];
  for (const [property, tolerance] of Object.entries(FEATURE_TOLERANCE)) {
    const want = reference.features?.[property];
    const got = render.features?.[property];
    if (typeof want !== "number" || typeof got !== "number") continue;
    const delta = round(got - want);
    deltas.push({ property, reference: want, render: got, delta, tolerance, within: Math.abs(delta) <= tolerance, hint: HINTS[property](delta) });
  }
  for (const colour of reference.palette || []) {
    if (colour.share < PALETTE_MIN_SHARE) continue;
    let nearest = null;
    for (const candidate of render.palette || []) {
      const d = distance(colour, candidate);
      if (!nearest || d < nearest.d) nearest = { d, hex: candidate.hex };
    }
    const delta = nearest ? round(nearest.d, 1) : null;
    deltas.push({
      property: `palette ${colour.hex}`, reference: colour.hex, render: nearest ? nearest.hex : null, delta, tolerance: PALETTE_TOLERANCE,
      within: delta !== null && delta <= PALETTE_TOLERANCE,
      hint: `the render has no colour within ${PALETTE_TOLERANCE} of ${colour.hex} (${Math.round(colour.share * 100)}% of the reference); nearest is ${nearest ? nearest.hex : "none"}`,
    });
  }
  return deltas;
}

/** How far outside tolerance a round is: the sum of each failing delta's excess over its tolerance. */
const excess = (deltas) => round(deltas.reduce((sum, item) => sum + (item.within ? 0 : (item.delta === null ? 1 : Math.abs(item.delta) / item.tolerance - 1)), 0));

const sha = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

function readRecord(dir) {
  const file = path.join(dir, FILE);
  if (!fs.existsSync(file)) return null;
  try {
    const record = JSON.parse(fs.readFileSync(file, "utf8"));
    if (record.schema === ROUNDS_SCHEMA && Array.isArray(record.rounds)) return record;
  } catch { /* fall through */ }
  fail(SCOPE, `${FILE} in the output directory is not a refine record. Fix: choose a new --output, or remove the file`, { code: "OUTPUT_INVALID" });
  return null;
}

/** The stop decision for the rounds recorded so far. */
function decide(rounds, maxRounds) {
  const last = rounds.at(-1);
  if (last.outside === 0) return { status: "converged", reason: "every delta is within its tolerance" };
  if (rounds.length >= maxRounds) return { status: "round-limit", reason: `${maxRounds} rounds recorded` };
  if (rounds.length > STALL_ROUNDS) {
    const recent = rounds.slice(-(STALL_ROUNDS + 1));
    if (recent.slice(1).every((item, i) => item.excess >= recent[i].excess)) return { status: "stalled", reason: `no improvement in the last ${STALL_ROUNDS} rounds` };
  }
  return { status: "continue", reason: `${last.outside} delta${last.outside === 1 ? "" : "s"} outside tolerance` };
}

/**
 * Record one round. `reference` and `render` are file paths (hashed) with their measurements. When the
 * reference file changed since the last round, the earlier rounds are kept but marked stale and the
 * count restarts from this round.
 */
function recordRound({ dir, referenceFile, renderFile, reference, render, maxRounds = DEFAULT_MAX_ROUNDS }) {
  if (!Number.isInteger(maxRounds) || maxRounds < 1 || maxRounds > 50) fail(SCOPE, "--max-rounds must be an integer from 1 to 50", { code: "OPTION_INVALID" });
  const referenceSha = sha(referenceFile);
  const previous = readRecord(dir);
  const stale = previous && previous.referenceSha256 !== referenceSha
    ? [...(previous.stale || []), ...previous.rounds.map((item) => ({ ...item, stale: true }))]
    : previous?.stale || [];
  const kept = previous && previous.referenceSha256 === referenceSha ? previous.rounds : [];
  const deltas = compareMeasures(reference, render);
  if (!deltas.length) fail(SCOPE, "the two stills share no measurable property. Fix: pass readable png, jpg or webp stills", { code: "REFERENCE_UNREADABLE" });
  const entry = { round: kept.length + 1, renderSha256: sha(renderFile), outside: deltas.filter((item) => !item.within).length, excess: excess(deltas), deltas };
  const rounds = [...kept, entry];
  const decision = decide(rounds, maxRounds);
  const record = { schema: ROUNDS_SCHEMA, referenceSha256: referenceSha, maxRounds, rounds, stale, decision };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, FILE), `${JSON.stringify(record, null, 2)}\n`);
  return { entry, decision, staleRounds: stale.length, restarted: Boolean(previous && !kept.length && previous.rounds.length), record };
}

module.exports = { slugify, DEFAULT_MAX_ROUNDS, FEATURE_TOLERANCE, FILE, PALETTE_TOLERANCE, ROUNDS_SCHEMA, compareMeasures, decide, excess, recordRound };
