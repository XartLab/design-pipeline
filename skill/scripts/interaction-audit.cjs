"use strict";

/*
 * Audit probes for `verify interaction`: measure the rendered page against the UI craft rules that
 * computed style and geometry can decide (typography, contrast, overflow, clipping, targets,
 * spacing, alignment and nested radii) at each declared viewport.
 *
 * `auditPage` runs inside the page through puppeteer's page.evaluate, which serializes it with
 * toString: it stays one self-contained function that refers to nothing outside its own body. The
 * rest of this module is plain Node: the probe contract, option normalization and the summary
 * that turns per-viewport measurements into statuses, coverage and findings.
 *
 * The visibility model, geometry primitives and page-design rules are adapted from lintapple
 * (https://github.com/gholtzap/lintapple), revision 90ddc736af6f2712903d53dd9a463445e109f586,
 * src/visibility.js and src/audit.js, used under the MIT License:
 *
 *   MIT License
 *
 *   Copyright (c) 2026 Gavin Holtzapple
 *
 *   Permission is hereby granted, free of charge, to any person obtaining a copy
 *   of this software and associated documentation files (the "Software"), to deal
 *   in the Software without restriction, including without limitation the rights
 *   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 *   copies of the Software, and to permit persons to whom the Software is
 *   furnished to do so, subject to the following conditions:
 *
 *   The above copyright notice and this permission notice shall be included in all
 *   copies or substantial portions of the Software.
 *
 *   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 *   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 *   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 *   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 *   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 *   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 *   SOFTWARE.
 *
 * Adaptations: selectors declared in the probe replace the data-ui-* markers; the copy rule and
 * every axe-backed rule are not ported; text contrast is WCAG 2 math over a resolved solid
 * background and anything else is indeterminate; control-size became a target floor that exempts
 * inline text links; tabular numbers are measured digit advance widths; failed or missing font
 * files also fail the family check; aria-hidden text, clipped screen-reader text and off-screen
 * content are not measured as visible text.
 *
 * The reading, reduced-motion and state checks (line length, line height, heading levels, reduced
 * motion, state contrast) are this project's own code. Their rules follow Nutlope/hallmark
 * sloplint-render.mjs (MIT), pbakaus/impeccable rules line-length, tight-leading and skipped-heading
 * (Apache-2.0) and plugin87/ux-ui-agent-skills verify_reduced_motion.mjs and verify_states.mjs (MIT);
 * no source text is copied. openspec/changes/interaction-reading-motion-states/design.md has the
 * credits and the decisions.
 *
 * The motion-properties check is this project's own code too. Its rules are the measurable ones of
 * ibelick/skills baseline-ui and fixing-motion-performance (MIT) and of Vercel's Web Interface
 * Guidelines (MIT); no source text is copied. openspec/changes/motion-performance-audit/design.md
 * has the decisions.
 */

const { fileURLToPath } = require("node:url");
const { fail, isObject, nonEmpty, resolveInside } = require("./contract-utils.cjs");
const { summarizeStress, validateStress } = require("./interaction-stress.cjs");
const { summarizeLayoutShift, validateLayoutShift } = require("./interaction-layout-shift.cjs");

const SCOPE = "interaction probe";

const AUDIT_CODES = Object.freeze([
  "audit.font-family",
  "audit.font-loading",
  "audit.font-size",
  "audit.tabular-numbers",
  "audit.numeric-alignment",
  "audit.text-contrast",
  "audit.root-background",
  "audit.horizontal-overflow",
  "audit.viewport-bounds",
  "audit.content-clipping",
  "audit.content-overflow",
  "audit.target-size",
  "audit.control-gap",
  "audit.control-inset",
  "audit.layout-gap",
  "audit.layout-alignment",
  "audit.nested-radius",
  "audit.line-length",
  "audit.line-height",
  "audit.heading-levels",
  "audit.reduced-motion",
  "audit.state-contrast",
  "audit.motion-properties",
  "audit.state-room",
  "audit.feedback-entry",
  "audit.overlay-room",
  "audit.scale-adherence",
  "audit.primary-count",
  "audit.neutral-gray",
  "audit.text-wrap",
  "audit.last-line",
  "audit.touch-hover",
  "audit.transition-continuity",
  "audit.metamorphic",
  "audit.page-metadata",
  "audit.share-card",
  "audit.dead-zone",
  "audit.boundary-contrast",
  "audit.focus-obscured",
  "audit.label-proximity",
  "audit.cursor",
  "audit.even-inset",
]);

// An optional check measures only what the probe declares. Without its declaration it reports
// `not-declared`: listed in the coverage with a hint, never a finding, never passed, never failing.
// `audit.tabular-numbers` also measures numeric table cells the page has without a declaration.
const DECLARATIONS = Object.freeze({
  "audit.tabular-numbers": "declare.numbers",
  "audit.content-overflow": "declare.contentBoxes",
  "audit.control-inset": "declare.controlContainers",
  "audit.layout-gap": "declare.stacks",
  "audit.layout-alignment": "declare.alignGroups",
  "audit.nested-radius": "declare.radiusPairs",
  "audit.line-length": "declare.bodyText",
  "audit.line-height": "declare.bodyText",
  "audit.state-room": "declare.stateRooms",
  "audit.feedback-entry": "declare.feedbackEntry",
  "audit.overlay-room": "declare.overlays",
  "audit.scale-adherence": "declare.scales",
  "audit.primary-count": "declare.primaryZones",
  "audit.neutral-gray": "declare.neutralSurfaces",
  "audit.text-wrap": "declare.wrapText",
  "audit.last-line": "declare.headings",
  "audit.touch-hover": "declare.touch",
  "audit.transition-continuity": "declare.transitions",
  "audit.metamorphic": "declare.metamorphic",
  "audit.share-card": "declare.metadata",
  "audit.dead-zone": "declare.hoverLists",
  "audit.boundary-contrast": "declare.boundaries",
  "audit.focus-obscured": "declare.scrollers",
  "audit.label-proximity": "declare.fieldGroups",
  "audit.cursor": "declare.cursors",
  "audit.even-inset": "declare.evenBoxes",
});
const OPTIONAL_CODES = Object.freeze(Object.keys(DECLARATIONS));

// Thresholds a probe may override (copied from DESIGN.md); lists replace the default, they are not
// merged. `tolerances` are part of the contract, not overridable.
const AUDIT_DEFAULTS = Object.freeze({
  minFontPx: 12,
  minTargetPx: 24,
  minControlGapPx: 8,
  minControlInsetPx: 8,
  minLayoutGapPx: 8,
  contrastNormal: 4.5,
  contrastLarge: 3,
  contrastFocus: 3,
  contrastBoundary: 3,
  contrastMax: null,
  maxLineCh: 80,
  minLineHeight: 1.3,
  fonts: Object.freeze([]),
  fontSizes: Object.freeze([]),
  tolerances: Object.freeze({ alignmentPx: 1, radiusPx: 1, boundsPx: 1, fontSizePx: 0.1, digitWidthPx: 0.5, lineCh: 0.1, lineHeight: 0.005, roomPx: 0.5 }),
});

const PROBE_KEYS = ["id", "kind", "viewports", "thresholds", "declare", "stress", "layoutShift"];
const NUMBER_THRESHOLDS = ["minFontPx", "minTargetPx", "minControlGapPx", "minControlInsetPx", "minLayoutGapPx", "contrastNormal", "contrastLarge", "contrastFocus", "contrastBoundary", "contrastMax", "maxLineCh", "minLineHeight"];
const THRESHOLD_KEYS = [...NUMBER_THRESHOLDS, "fonts", "fontSizes"];
const SELECTOR_LISTS = ["numbers", "stacks", "controlContainers", "contentBoxes", "bodyText"];
const DECLARE_KEYS = ["numbers", "stacks", "controlContainers", "alignGroups", "radiusPairs", "contentBoxes", "bodyText", "stateRooms", "feedbackEntry", "overlays", "scales", "primaryZones", "neutralSurfaces", "wrapText", "headings", "touch", "transitions", "metamorphic", "metadata", "hoverLists", "boundaries", "scrollers", "fieldGroups", "cursors", "evenBoxes"];
const MIN_ROOM_STATES = 2;
const MAX_ROOM_STATES = 8;
const MAX_STATE_ROOMS = 20;
const MAX_OVERLAYS = 20;
const MAX_OVERLAY_STICKY = 4;
const OVERLAY_ACTIONS = ["hover", "focus", "click"];
const MAX_TRANSITIONS = 10;
const MAX_TRANSITION_NEIGHBOURS = 6;
const TRANSITION_ACTIONS = ["click", "hover", "focus"];
const MAX_METAMORPHIC = 20;
const MAX_VARIATION_VALUES = 8;
const MAX_VARIATION_TEXTS = 8;
const METAMORPHIC_RELATIONS = ["theme-invariant", "idempotent", "text-fits", "density-ordered"];
const DENSITY_METRICS = ["height", "gap", "padding"];
// The keys each relation takes beyond `relation` itself; every one of them is required.
const METAMORPHIC_KEYS = Object.freeze({
  "theme-invariant": ["selector", "attribute", "values"],
  idempotent: ["selector"],
  "text-fits": ["selector", "texts", "container"],
  "density-ordered": ["selector", "attribute", "values", "metric"],
});
const MAX_SCALES = 10;
const MAX_SCALE_VALUES = 64;
const SCALE_PROPERTIES = ["font-size", "gap", "padding", "border-radius", "transition-duration"];
const MAX_STYLE_ENTRIES = 20;
const WRAP_EXPECTS = ["balance", "pretty"];
const TAP_HIGHLIGHT_EXPECTS = ["none"];
const ATTRIBUTE_NAME = /^[A-Za-z_:][\w:.-]*$/;
const EDGES = ["start", "center", "end"];
const ALIGN_MEASURES = ["box", "text"];
const MAX_SCROLLER_COVERS = 6;
const CURSORS = ["auto", "default", "pointer", "text", "move", "grab", "grabbing", "not-allowed", "help", "wait", "progress", "crosshair", "cell", "context-menu", "copy", "alias", "none", "zoom-in", "zoom-out", "col-resize", "row-resize", "ew-resize", "ns-resize"];
const MAX_VIEWPORTS = 8;
const MAX_VIEWPORT_PX = 4096;
const MAX_CONTRAST = 21;
const PASSING = ["passed", "not-applicable"];
// The verifier's external-request finding, bounded by the project rather than the page origin: a
// CDN, a dev server and a file outside the project all escape the gate's hashes. It lists as many
// URLs as the verifier's other external-request findings. The fix also serves motion and journey
// probes on a local page, where an outside file shares the page's origin.
const MAX_LISTED_URLS = 20;
// The page keeps 100 items per check (MAX_ITEMS in auditPage); the summed state check keeps as many.
const MAX_STATE_ITEMS = 100;
const EXTERNAL_FIX = "Copy every listed resource into the project, next to the page, and reference it with a relative URL: a verified local page may load only files the gate can hash, so fonts, styles and scripts are self-hosted.";

// What to declare so a `not-declared` check measures the page: the coverage carries it as a hint.
const NOT_DECLARED_HINT = Object.freeze({
  "audit.tabular-numbers": "Declare the selectors of changing or compared numbers (prices, counters, stats) in declare.numbers; numeric table cells are measured without it.",
  "audit.content-overflow": "Declare the boxes that must hold their text (cards, panels, callouts) in declare.contentBoxes.",
  "audit.control-inset": "Declare the containers that hold controls (toolbars, input groups, cards with actions) in declare.controlContainers.",
  "audit.layout-gap": "Declare the layout stacks (section lists, card grids, form fields) in declare.stacks.",
  "audit.layout-alignment": "Declare groups whose items share an edge in declare.alignGroups as {\"selector\", \"items\", \"edge\"}.",
  "audit.nested-radius": "Declare rounded surfaces nested in rounded surfaces in declare.radiusPairs as {\"outer\", \"inner\"}, with the inner surface's own radius in px as \"own\" where it sits more than half the outer radius in.",
  "audit.line-length": "Declare the running text (article paragraphs, descriptions, long list items) in declare.bodyText.",
  "audit.line-height": "Declare the running text (article paragraphs, descriptions, long list items) in declare.bodyText.",
  "audit.state-room": "Declare controls whose box must not change between their states (tabs, toggles, buttons) in declare.stateRooms as {\"selector\", \"states\": [{\"name\"}, {\"name\", \"attributes\", \"classes\"}]}.",
  "audit.feedback-entry": "Declare the entry a person uses to tell the maker about a problem in declare.feedbackEntry as {\"selector\", \"panel\"}; panel, the form it opens, is optional.",
  "audit.overlay-room": "Declare overlays (menus, tooltips, popovers) that must open inside the viewport in declare.overlays as {\"trigger\", \"overlay\", \"action\": \"hover\" | \"focus\" | \"click\", \"sticky\": [fixed bars]}; sticky is optional.",
  "audit.primary-count": "Declare the zones that hold one main action in declare.primaryZones as {\"zone\", \"primary\"}: the zone's selector, and the selector of the primary controls inside it.",
  "audit.neutral-gray": "Declare the neutral surfaces in declare.neutralSurfaces as {\"selector\", \"maxChroma\"}; maxChroma, the largest OKLCH chroma a neutral may have, is the owner's number and has no default.",
  "audit.text-wrap": "Declare the text whose line breaks are balanced in declare.wrapText as {\"selector\", \"expect\": \"balance\" | \"pretty\"}.",
  "audit.last-line": "Declare the headings whose last line must not be an orphan in declare.headings as {\"selector\", \"minLastLineChars\"}; the minimum is the owner's number and has no default.",
  "audit.touch-hover": "Declare the controls whose hover must be for a mouse only in declare.touch as {\"selector\", \"expectTapHighlight\": \"none\"}; expectTapHighlight is optional.",
  "audit.transition-continuity": "Declare the state changes whose motion must be continuous in declare.transitions as {\"trigger\", \"action\": \"click\" | \"hover\" | \"focus\", \"target\", \"neighbours\": [selectors], \"maxStepPx\"}; maxStepPx, the largest step a neighbour may take between two of the 20 sampled moments, is the owner's number and has no default. endShiftPx, anchor with originMaxPx, requireEaseOut, and reverse with retrace (a tolerance in px) switch further measurements on.",
  "audit.share-card": "Declare that the page is meant to be shared in declare.metadata as {\"shareable\": true}; the check then requires its description, absolute canonical, Open Graph and Twitter card fields and an apple-touch-icon.",
  "audit.metamorphic": "Declare the relations a page must keep against itself in declare.metamorphic as {\"relation\": \"theme-invariant\", \"selector\", \"attribute\", \"values\": [two or more]}, {\"relation\": \"idempotent\", \"selector\"}, {\"relation\": \"text-fits\", \"selector\", \"texts\": [strings], \"container\"} or {\"relation\": \"density-ordered\", \"selector\", \"attribute\", \"values\": [most compact first], \"metric\": \"height\" | \"gap\" | \"padding\"}; the attribute values and the texts are the probe's own, and the audit invents none.",
  "audit.scale-adherence": "Declare the scale a property must sit on in declare.scales as {\"property\": \"font-size\" | \"gap\" | \"padding\" | \"border-radius\" | \"transition-duration\", \"values\": [steps in px, or ms for durations], \"tolerance\", \"selector\"}; tolerance and selector are optional, and no scale is assumed.",
  "audit.dead-zone": "Declare the lists whose items a pointer moves along (navigation bars, menus, tab lists) in declare.hoverLists as {\"list\", \"items\"}: the space between the items must belong to an item.",
  "audit.boundary-contrast": "Declare the controls and indicators whose edge must stand out from the surface (checkboxes, inputs, the active navigation bar) in declare.boundaries as {\"selector\", \"within\"}; within, a container whose inline edges the part must keep off, is optional.",
  "audit.focus-obscured": "Declare the scrolling rows whose items take keyboard focus (scrollable tabs, carousels) in declare.scrollers as {\"container\", \"items\", \"covers\": [arrows and overlays], \"fadePx\"}; covers and fadePx are optional.",
  "audit.label-proximity": "Declare the form's field groups in declare.fieldGroups as {\"selector\", \"label\", \"control\"}: each label must sit nearer its own control than any other.",
  "audit.cursor": "Declare the cursor each kind of control shows in declare.cursors as {\"selector\", \"expect\"}, for example links and submit buttons pointer, menu buttons default.",
  "audit.even-inset": "Declare the boxes whose label must show the same space above as beside it (buttons, badges, menu items) in declare.evenBoxes as {\"selector\"}.",
});

// The interactive elements: target size and spacing measure them, and the state pass forces
// :hover and :focus-visible on them through the DevTools protocol. One string serves the
// page (passed in with every pass) and the driver's DOM query, so the two cannot drift.
const CONTROL_SELECTOR = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="slider"], [role="combobox"]';
// The pseudo-classes forced for each measured state; a keyboard focus matches :focus as well as
// :focus-visible. :active is not measured: it lasts as long as a press, and an unstyled link's
// :active is the browser's own activelink red (#ff0000, 3.99:1 on white), which no page chose.
const STATE_PSEUDO_CLASSES = Object.freeze({
  hover: Object.freeze(["hover"]),
  "focus-visible": Object.freeze(["focus", "focus-visible"]),
});
// Both renderings are read this long after load (fonts and two frames first), so a short entrance
// fade has ended and script timers such as a preloader or a toast have run in both.
const REDUCED_MOTION_SETTLE_MS = 1000;
const PASS_KINDS = ["audit", "reduced-motion", "rest", "state"];
// The one definition of "still moving" under reduced motion: a running Web Animation whose animated
// properties include one outside `fades` (fades and color changes are what reduced motion keeps),
// on a target that is not on or inside `essential` (loading indicators: WCAG 2.3.3 essential motion),
// read `settleMs` after load. Any other reduced-motion measurement reuses this object.
const STILL_MOVING = Object.freeze({
  settleMs: REDUCED_MOTION_SETTLE_MS,
  essential: '[role="status"], [role="progressbar"], [role="alert"], [aria-busy="true"]',
  fades: Object.freeze(["opacity", "fill-opacity", "stroke-opacity", "visibility", "color", "background-color", "border-color", "border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "border-block-start-color", "border-block-end-color", "border-inline-start-color", "border-inline-end-color", "outline-color", "text-decoration-color", "caret-color", "column-rule-color", "accent-color", "fill", "stroke", "stop-color", "flood-color", "lighting-color"]),
});
// What audit.motion-properties judges, as CSS property names. `layout` is the box size and position
// set of the upstream rule (width, height, top, left, margin, padding) with the names the browser
// reports for the same declarations: the other two insets, the longhands a shorthand expands to in
// keyframes, the shorthands a transition-property keeps, and the logical aliases. min-/max- sizes,
// border widths and grid tracks are not in it. `blur` are the properties whose blur() is judged.
// Motion on or inside `essential` is exempt, as it is under reduced motion.
const MOTION_SIDES = ["top", "right", "bottom", "left", "block", "block-start", "block-end", "inline", "inline-start", "inline-end"];
const MOTION_PROPERTIES = Object.freeze({
  essential: STILL_MOVING.essential,
  layout: Object.freeze([
    "width", "height", "inline-size", "block-size",
    "top", "right", "bottom", "left", "inset", ...MOTION_SIDES.slice(4).map((side) => `inset-${side}`),
    "margin", ...MOTION_SIDES.map((side) => `margin-${side}`),
    "padding", ...MOTION_SIDES.map((side) => `padding-${side}`),
  ]),
  blur: Object.freeze(["filter", "backdrop-filter"]),
});

// ---------- probe contract ----------

// Every problem in one pass, so the agent fixes the probe once instead of once per error.
function validateAuditProbe(probe, context = {}) {
  const label = context.label || "audit probe";
  const errors = [];
  const error = (path, message) => errors.push(`${label}${path} ${message}`);
  const unknown = (value, allowed, path, hint = "") => {
    const extras = Object.keys(value).filter((key) => !allowed.includes(key));
    if (extras.length) error(path, `has unsupported properties: ${extras.join(", ")}; allowed: ${allowed.join(", ")}${hint}`);
  };
  const selector = (value, path) => {
    if (!nonEmpty(value)) error(path, "must be a non-empty selector");
  };
  const selectorList = (value, path) => {
    if (!Array.isArray(value) || !value.length) return error(path, "must be a non-empty list of selectors");
    value.forEach((item, index) => selector(item, `${path}[${index}]`));
  };
  if (!isObject(probe)) return [`${label} must be an object`];
  for (const key of ["id", "kind"]) if (!Object.hasOwn(probe, key)) error("", `is missing ${key}`);
  // No probe field skips a subtree or waives a result; an old exclude/exceptions list says so.
  unknown(probe, PROBE_KEYS, "", ["exclude", "exceptions"].some((key) => Object.hasOwn(probe, key)) ? ". No probe field can skip or waive a result: remove it and fix the page" : "");
  if (Object.hasOwn(probe, "id") && !nonEmpty(probe.id)) error(".id", "must be a non-empty string");
  if (Object.hasOwn(probe, "kind") && probe.kind !== "audit") error(".kind", `has invalid value ${String(probe.kind)}; allowed: audit (motion probes have input and expect, journeys have steps)`);

  if (probe.viewports !== undefined) {
    if (!Array.isArray(probe.viewports) || !probe.viewports.length || probe.viewports.length > MAX_VIEWPORTS) error(".viewports", `must list 1 to ${MAX_VIEWPORTS} viewports`);
    else {
      const seen = new Set();
      probe.viewports.forEach((viewport, index) => {
        const path = `.viewports[${index}]`;
        if (!isObject(viewport)) return error(path, "must be { \"width\", \"height\" }");
        unknown(viewport, ["width", "height"], path);
        const sizes = [viewport.width, viewport.height];
        if (!sizes.every((size) => Number.isInteger(size) && size > 0 && size <= MAX_VIEWPORT_PX)) return error(path, `width and height must be positive integers of at most ${MAX_VIEWPORT_PX}`);
        const key = `${viewport.width}x${viewport.height}`;
        if (seen.has(key)) error(path, `duplicates viewport ${key}`);
        seen.add(key);
      });
    }
  }

  // Every page has text and DESIGN.md names its families, so the family list is required.
  const FONTS_FIX = "must be a non-empty list of font family names (copy them from DESIGN.md)";
  if (probe.thresholds === undefined) error(".thresholds.fonts", `is missing; it ${FONTS_FIX}`);
  else if (isObject(probe.thresholds)) {
    const thresholds = probe.thresholds;
    unknown(thresholds, THRESHOLD_KEYS, ".thresholds");
    for (const key of NUMBER_THRESHOLDS) {
      if (!Object.hasOwn(thresholds, key)) continue;
      const value = thresholds[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) error(`.thresholds.${key}`, "must be a positive number");
      else if (key.startsWith("contrast") && value > MAX_CONTRAST) error(`.thresholds.${key}`, `cannot exceed ${MAX_CONTRAST}, the highest contrast ratio there is`);
      else if (key === "contrastMax" && value <= 1) error(`.thresholds.${key}`, "must be above 1: it is the highest contrast text may have");
    }
    if (!Object.hasOwn(thresholds, "fonts")) error(".thresholds.fonts", `is missing; it ${FONTS_FIX}`);
    else if (!Array.isArray(thresholds.fonts) || !thresholds.fonts.length || !thresholds.fonts.every(nonEmpty)) error(".thresholds.fonts", FONTS_FIX);
    if (Object.hasOwn(thresholds, "fontSizes") && (!Array.isArray(thresholds.fontSizes) || !thresholds.fontSizes.length || !thresholds.fontSizes.every((size) => typeof size === "number" && Number.isFinite(size) && size > 0))) error(".thresholds.fontSizes", "must be a non-empty list of positive pixel sizes");
  } else error(".thresholds", "must be an object");

  if (probe.declare !== undefined) {
    const declare = probe.declare;
    if (isObject(declare)) {
      unknown(declare, DECLARE_KEYS, ".declare");
      for (const key of SELECTOR_LISTS) if (Object.hasOwn(declare, key)) selectorList(declare[key], `.declare.${key}`);
      if (Object.hasOwn(declare, "alignGroups")) {
        if (!Array.isArray(declare.alignGroups) || !declare.alignGroups.length) error(".declare.alignGroups", "must be a non-empty list of { \"selector\", \"items\", \"edge\" }");
        else declare.alignGroups.forEach((group, index) => {
          const path = `.declare.alignGroups[${index}]`;
          if (!isObject(group)) return error(path, "must be { \"selector\", \"items\", \"edge\" }");
          for (const key of ["selector", "items", "edge"]) if (!Object.hasOwn(group, key)) error(path, `is missing ${key}`);
          unknown(group, ["selector", "items", "edge", "measure"], path);
          if (Object.hasOwn(group, "measure") && !ALIGN_MEASURES.includes(group.measure)) error(`${path}.measure`, `has invalid value ${String(group.measure)}; allowed: ${ALIGN_MEASURES.join(", ")}`);
          if (Object.hasOwn(group, "selector")) selector(group.selector, `${path}.selector`);
          if (Object.hasOwn(group, "items")) selector(group.items, `${path}.items`);
          if (Object.hasOwn(group, "edge") && !EDGES.includes(group.edge)) error(`${path}.edge`, `has invalid value ${String(group.edge)}; allowed: ${EDGES.join(", ")}`);
        });
      }
      if (Object.hasOwn(declare, "radiusPairs")) {
        if (!Array.isArray(declare.radiusPairs) || !declare.radiusPairs.length) error(".declare.radiusPairs", "must be a non-empty list of { \"outer\", \"inner\", optional \"own\" }");
        else declare.radiusPairs.forEach((pair, index) => {
          const path = `.declare.radiusPairs[${index}]`;
          if (!isObject(pair)) return error(path, "must be { \"outer\", \"inner\", optional \"own\" }");
          for (const key of ["outer", "inner"]) if (!Object.hasOwn(pair, key)) error(path, `is missing ${key}`);
          unknown(pair, ["outer", "inner", "own"], path);
          if (Object.hasOwn(pair, "outer")) selector(pair.outer, `${path}.outer`);
          if (Object.hasOwn(pair, "inner")) selector(pair.inner, `${path}.inner`);
          if (Object.hasOwn(pair, "own") && !(typeof pair.own === "number" && Number.isFinite(pair.own) && pair.own >= 0)) error(`${path}.own`, "must be the inner surface's own radius in px, 0 or more");
        });
      }
      if (Object.hasOwn(declare, "stateRooms")) validateStateRooms(declare.stateRooms, error, selector, unknown);
      if (Object.hasOwn(declare, "metadata")) {
        if (!isObject(declare.metadata)) error(".declare.metadata", "must be { \"shareable\": true }");
        else {
          unknown(declare.metadata, ["shareable"], ".declare.metadata");
          if (declare.metadata.shareable !== true) error(".declare.metadata.shareable", "must be true: omit declare.metadata for a page that is not shared");
        }
      }
      if (Object.hasOwn(declare, "feedbackEntry")) {
        const entry = declare.feedbackEntry;
        if (!isObject(entry)) error(".declare.feedbackEntry", "must be { \"selector\", \"panel\" }");
        else {
          if (!Object.hasOwn(entry, "selector")) error(".declare.feedbackEntry", "is missing selector");
          unknown(entry, ["selector", "panel"], ".declare.feedbackEntry");
          if (Object.hasOwn(entry, "selector")) selector(entry.selector, ".declare.feedbackEntry.selector");
          if (Object.hasOwn(entry, "panel")) selector(entry.panel, ".declare.feedbackEntry.panel");
        }
      }
      if (Object.hasOwn(declare, "overlays")) validateOverlays(declare.overlays, error, selector, unknown);
      if (Object.hasOwn(declare, "scales")) validateScales(declare.scales, error, selector, unknown);
      if (Object.hasOwn(declare, "transitions")) validateTransitions(declare.transitions, error, selector, unknown);
      if (Object.hasOwn(declare, "metamorphic")) validateMetamorphic(declare.metamorphic, error, selector, unknown);
      if (Object.hasOwn(declare, "scrollers")) validateScrollers(declare.scrollers, error, selector, unknown);
      validateStyleChecks(declare, error, selector, unknown);
    } else error(".declare", "must be an object");
  }
  // The long-content stress pass (interaction-stress.cjs): evidence for long-content and overflow.
  if (probe.stress !== undefined) validateStress(probe.stress, error);
  // The cold-load layout-shift pass (interaction-layout-shift.cjs).
  if (probe.layoutShift !== undefined) validateLayoutShift(probe.layoutShift, error);
  return errors;
}

// declare.stateRooms: { selector, states } entries; the first state is the baseline and sets nothing.
function validateStateRooms(rooms, error, selector, unknown) {
  if (!Array.isArray(rooms) || !rooms.length || rooms.length > MAX_STATE_ROOMS) return error(".declare.stateRooms", `must be a list of 1 to ${MAX_STATE_ROOMS} { "selector", "states" }`);
  rooms.forEach((room, index) => {
    const path = `.declare.stateRooms[${index}]`;
    if (!isObject(room)) return error(path, "must be { \"selector\", \"states\" }");
    for (const key of ["selector", "states"]) if (!Object.hasOwn(room, key)) error(path, `is missing ${key}`);
    unknown(room, ["selector", "states"], path);
    if (Object.hasOwn(room, "selector")) selector(room.selector, `${path}.selector`);
    if (!Object.hasOwn(room, "states")) return;
    if (!Array.isArray(room.states) || room.states.length < MIN_ROOM_STATES || room.states.length > MAX_ROOM_STATES) return error(`${path}.states`, `must list ${MIN_ROOM_STATES} to ${MAX_ROOM_STATES} states`);
    const names = new Set();
    room.states.forEach((state, at) => {
      const where = `${path}.states[${at}]`;
      if (!isObject(state)) return error(where, "must be { \"name\", \"attributes\", \"classes\" }");
      unknown(state, ["name", "attributes", "classes"], where);
      if (!nonEmpty(state.name)) error(`${where}.name`, "must be a non-empty string");
      else if (names.has(state.name)) error(`${where}.name`, `repeats the state name ${state.name}`);
      else names.add(state.name);
      if (at === 0 && (Object.hasOwn(state, "attributes") || Object.hasOwn(state, "classes"))) error(where, "is the baseline and sets nothing: move attributes and classes to a later state");
      if (Object.hasOwn(state, "attributes")) {
        if (!isObject(state.attributes)) error(`${where}.attributes`, "must be an object of attribute names to string values");
        else for (const [name, value] of Object.entries(state.attributes)) {
          if (!ATTRIBUTE_NAME.test(name)) error(`${where}.attributes.${name}`, "is not an attribute name");
          else if (typeof value !== "string") error(`${where}.attributes.${name}`, "must be a string (write \"true\", not true)");
        }
      }
      if (Object.hasOwn(state, "classes") && (!Array.isArray(state.classes) || !state.classes.every((name) => nonEmpty(name) && !/\s/.test(name)))) error(`${where}.classes`, "must be a list of class names without spaces");
    });
  });
}

// declare.overlays: { trigger, overlay, action, sticky } entries; sticky lists the fixed bars the overlay must clear.
function validateOverlays(overlays, error, selector, unknown) {
  if (!Array.isArray(overlays) || !overlays.length || overlays.length > MAX_OVERLAYS) return error(".declare.overlays", `must be a list of 1 to ${MAX_OVERLAYS} { "trigger", "overlay", "action" }`);
  overlays.forEach((entry, index) => {
    const path = `.declare.overlays[${index}]`;
    if (!isObject(entry)) return error(path, "must be { \"trigger\", \"overlay\", \"action\", \"sticky\" }");
    for (const key of ["trigger", "overlay", "action"]) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key}`);
    unknown(entry, ["trigger", "overlay", "action", "sticky"], path);
    for (const key of ["trigger", "overlay"]) if (Object.hasOwn(entry, key)) selector(entry[key], `${path}.${key}`);
    if (Object.hasOwn(entry, "action") && !OVERLAY_ACTIONS.includes(entry.action)) error(`${path}.action`, `must be one of ${OVERLAY_ACTIONS.join(", ")}`);
    if (Object.hasOwn(entry, "sticky")) {
      if (!Array.isArray(entry.sticky) || !entry.sticky.length || entry.sticky.length > MAX_OVERLAY_STICKY) error(`${path}.sticky`, `must be a list of 1 to ${MAX_OVERLAY_STICKY} selectors`);
      else entry.sticky.forEach((value, at) => selector(value, `${path}.sticky[${at}]`));
    }
  });
}

// declare.transitions: { trigger, action, target, neighbours, maxStepPx } entries; the optional keys switch
// one more measurement each on: endShiftPx (the neighbours' end shift), anchor with originMaxPx (the
// origin), requireEaseOut, reverse (the interruption) and retrace, a tolerance that needs reverse.
function validateTransitions(transitions, error, selector, unknown) {
  if (!Array.isArray(transitions) || !transitions.length || transitions.length > MAX_TRANSITIONS) return error(".declare.transitions", `must be a list of 1 to ${MAX_TRANSITIONS} { "trigger", "action", "target", "neighbours", "maxStepPx" }`);
  const number = (value, minimum) => typeof value === "number" && Number.isFinite(value) && value >= minimum;
  transitions.forEach((entry, index) => {
    const path = `.declare.transitions[${index}]`;
    if (!isObject(entry)) return error(path, "must be { \"trigger\", \"action\", \"target\", \"neighbours\", \"maxStepPx\" }");
    for (const key of ["trigger", "action", "target", "neighbours", "maxStepPx"]) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key}`);
    unknown(entry, ["trigger", "action", "target", "neighbours", "maxStepPx", "endShiftPx", "anchor", "originMaxPx", "requireEaseOut", "retrace", "reverse"], path);
    for (const key of ["trigger", "target", "anchor", "reverse"]) if (Object.hasOwn(entry, key)) selector(entry[key], `${path}.${key}`);
    if (Object.hasOwn(entry, "action") && !TRANSITION_ACTIONS.includes(entry.action)) error(`${path}.action`, `must be one of ${TRANSITION_ACTIONS.join(", ")}`);
    if (Object.hasOwn(entry, "neighbours")) {
      if (!Array.isArray(entry.neighbours) || !entry.neighbours.length || entry.neighbours.length > MAX_TRANSITION_NEIGHBOURS) error(`${path}.neighbours`, `must be a list of 1 to ${MAX_TRANSITION_NEIGHBOURS} selectors`);
      else entry.neighbours.forEach((value, at) => selector(value, `${path}.neighbours[${at}]`));
    }
    if (Object.hasOwn(entry, "maxStepPx") && !(number(entry.maxStepPx, 0) && entry.maxStepPx > 0)) error(`${path}.maxStepPx`, "must be a positive number of pixels (the owner's number: there is no default)");
    if (Object.hasOwn(entry, "endShiftPx") && !number(entry.endShiftPx, -Infinity)) error(`${path}.endShiftPx`, "must be a number of pixels (negative when the neighbours move up)");
    if (Object.hasOwn(entry, "originMaxPx") && !number(entry.originMaxPx, 0)) error(`${path}.originMaxPx`, "must be a number of 0 or more");
    if (Object.hasOwn(entry, "anchor") !== Object.hasOwn(entry, "originMaxPx")) error(path, "needs anchor and originMaxPx together");
    if (Object.hasOwn(entry, "requireEaseOut") && typeof entry.requireEaseOut !== "boolean") error(`${path}.requireEaseOut`, "must be true or false");
    if (Object.hasOwn(entry, "retrace") && !number(entry.retrace, 0)) error(`${path}.retrace`, "must be a tolerance of 0 or more pixels");
    if (Object.hasOwn(entry, "retrace") && !Object.hasOwn(entry, "reverse")) error(path, "retrace needs reverse, the control that undoes the action");
  });
}

// declare.metamorphic: { relation, ... } entries; the keys each relation needs are all required, and the
// attribute values and texts are the probe's own: the audit has no list of themes, densities or strings.
function validateMetamorphic(entries, error, selector, unknown) {
  if (!Array.isArray(entries) || !entries.length || entries.length > MAX_METAMORPHIC) return error(".declare.metamorphic", `must be a list of 1 to ${MAX_METAMORPHIC} { "relation", ... }`);
  entries.forEach((entry, index) => {
    const path = `.declare.metamorphic[${index}]`;
    if (!isObject(entry)) return error(path, "must be { \"relation\": \"theme-invariant\" | \"idempotent\" | \"text-fits\" | \"density-ordered\", ... }");
    if (!Object.hasOwn(entry, "relation")) return error(path, "is missing relation");
    if (!METAMORPHIC_RELATIONS.includes(entry.relation)) return error(`${path}.relation`, `must be one of ${METAMORPHIC_RELATIONS.join(", ")}`);
    const keys = METAMORPHIC_KEYS[entry.relation];
    for (const key of keys) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key} (${entry.relation} needs ${keys.join(", ")})`);
    unknown(entry, ["relation", ...keys], path);
    for (const key of ["selector", "container"]) if (Object.hasOwn(entry, key) && keys.includes(key)) selector(entry[key], `${path}.${key}`);
    if (Object.hasOwn(entry, "attribute") && !(nonEmpty(entry.attribute) && ATTRIBUTE_NAME.test(entry.attribute))) error(`${path}.attribute`, "must be an attribute name");
    if (Object.hasOwn(entry, "values")) {
      const values = entry.values;
      if (!Array.isArray(values) || values.length < 2 || values.length > MAX_VARIATION_VALUES || !values.every(nonEmpty)) error(`${path}.values`, `must be a list of 2 to ${MAX_VARIATION_VALUES} non-empty strings`);
      else if (new Set(values).size !== values.length) error(`${path}.values`, "repeats a value: two equal values compare a page with itself");
    }
    if (Object.hasOwn(entry, "texts") && (!Array.isArray(entry.texts) || !entry.texts.length || entry.texts.length > MAX_VARIATION_TEXTS || !entry.texts.every(nonEmpty))) error(`${path}.texts`, `must be a list of 1 to ${MAX_VARIATION_TEXTS} non-empty strings (the probe's own long, CJK or right-to-left text)`);
    if (Object.hasOwn(entry, "metric") && !DENSITY_METRICS.includes(entry.metric)) error(`${path}.metric`, `must be one of ${DENSITY_METRICS.join(", ")}`);
  });
}

// declare.scrollers: { container, items, covers, fadePx } entries; covers and fadePx are optional.
function validateScrollers(entries, error, selector, unknown) {
  if (!Array.isArray(entries) || !entries.length || entries.length > MAX_STYLE_ENTRIES) return error(".declare.scrollers", `must be a list of 1 to ${MAX_STYLE_ENTRIES} { "container", "items", "covers", "fadePx" }`);
  entries.forEach((entry, index) => {
    const path = `.declare.scrollers[${index}]`;
    if (!isObject(entry)) return error(path, "must be { \"container\", \"items\", \"covers\", \"fadePx\" }");
    for (const key of ["container", "items"]) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key}`);
    unknown(entry, ["container", "items", "covers", "fadePx"], path);
    for (const key of ["container", "items"]) if (Object.hasOwn(entry, key)) selector(entry[key], `${path}.${key}`);
    if (Object.hasOwn(entry, "covers")) {
      if (!Array.isArray(entry.covers) || !entry.covers.length || entry.covers.length > MAX_SCROLLER_COVERS) error(`${path}.covers`, `must be a list of 1 to ${MAX_SCROLLER_COVERS} selectors`);
      else entry.covers.forEach((value, at) => selector(value, `${path}.covers[${at}]`));
    }
    if (Object.hasOwn(entry, "fadePx") && !(typeof entry.fadePx === "number" && Number.isFinite(entry.fadePx) && entry.fadePx > 0)) error(`${path}.fadePx`, "must be the width of the fade at a scrolled edge, a positive number of pixels");
    if (Object.hasOwn(entry, "container") && Object.hasOwn(entry, "items") && !Object.hasOwn(entry, "covers") && !Object.hasOwn(entry, "fadePx")) error(path, "needs covers, fadePx or both: what the focused item must stay clear of");
  });
}

// declare.scales: { property, values, tolerance, selector } entries; values are px (ms for transition-duration).
function validateScales(scales, error, selector, unknown) {
  if (!Array.isArray(scales) || !scales.length || scales.length > MAX_SCALES) return error(".declare.scales", `must be a list of 1 to ${MAX_SCALES} { "property", "values" }`);
  scales.forEach((entry, index) => {
    const path = `.declare.scales[${index}]`;
    if (!isObject(entry)) return error(path, "must be { \"property\", \"values\", \"tolerance\", \"selector\" }");
    for (const key of ["property", "values"]) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key}`);
    unknown(entry, ["property", "values", "tolerance", "selector"], path);
    if (Object.hasOwn(entry, "property") && !SCALE_PROPERTIES.includes(entry.property)) error(`${path}.property`, `must be one of ${SCALE_PROPERTIES.join(", ")}`);
    if (Object.hasOwn(entry, "values") && (!Array.isArray(entry.values) || !entry.values.length || entry.values.length > MAX_SCALE_VALUES || !entry.values.every((value) => typeof value === "number" && Number.isFinite(value) && value > 0))) error(`${path}.values`, `must be a list of 1 to ${MAX_SCALE_VALUES} positive numbers`);
    if (Object.hasOwn(entry, "tolerance") && (typeof entry.tolerance !== "number" || !Number.isFinite(entry.tolerance) || entry.tolerance < 0)) error(`${path}.tolerance`, "must be a number of 0 or more");
    if (Object.hasOwn(entry, "selector")) selector(entry.selector, `${path}.selector`);
  });
}

// The list declarations (primaryZones, neutralSurfaces, wrapText, headings, touch, hoverLists, boundaries,
// fieldGroups, cursors, evenBoxes): lists of
// 1 to MAX_STYLE_ENTRIES entries, each with its required keys. A number a check needs (maxChroma,
// minLastLineChars) is required in the entry: the audit has no default for it.
function validateStyleChecks(declare, error, selector, unknown) {
  const positiveInteger = (value) => Number.isInteger(value) && value > 0;
  const finiteNonNegative = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
  const lists = [
    { key: "primaryZones", required: ["zone", "primary"], selectors: ["zone", "primary"] },
    { key: "neutralSurfaces", required: ["selector", "maxChroma"], selectors: ["selector"], value: ["maxChroma", finiteNonNegative, "must be a number of 0 or more"] },
    { key: "wrapText", required: ["selector", "expect"], selectors: ["selector"], value: ["expect", (expect) => WRAP_EXPECTS.includes(expect), `must be one of ${WRAP_EXPECTS.join(", ")}`] },
    { key: "headings", required: ["selector", "minLastLineChars"], selectors: ["selector"], value: ["minLastLineChars", positiveInteger, "must be a positive whole number"] },
    { key: "touch", required: ["selector"], optional: ["expectTapHighlight"], selectors: ["selector"], value: ["expectTapHighlight", (expect) => TAP_HIGHLIGHT_EXPECTS.includes(expect), `must be ${TAP_HIGHLIGHT_EXPECTS.join(", ")}`] },
    { key: "hoverLists", required: ["list", "items"], selectors: ["list", "items"] },
    { key: "boundaries", required: ["selector"], optional: ["within"], selectors: ["selector", "within"] },
    { key: "fieldGroups", required: ["selector", "label", "control"], selectors: ["selector", "label", "control"] },
    { key: "cursors", required: ["selector", "expect"], selectors: ["selector"], value: ["expect", (expect) => CURSORS.includes(expect), `must be one of ${CURSORS.join(", ")}`] },
    { key: "evenBoxes", required: ["selector"], selectors: ["selector"] },
  ];
  for (const { key, required, optional = [], selectors, value } of lists) {
    if (!Object.hasOwn(declare, key)) continue;
    const entries = declare[key];
    const shape = `{ ${[...required, ...optional].map((name) => `"${name}"`).join(", ")} }`;
    if (!Array.isArray(entries) || !entries.length || entries.length > MAX_STYLE_ENTRIES) { error(`.declare.${key}`, `must be a list of 1 to ${MAX_STYLE_ENTRIES} ${shape}`); continue; }
    entries.forEach((entry, index) => {
      const path = `.declare.${key}[${index}]`;
      if (!isObject(entry)) return error(path, `must be ${shape}`);
      for (const name of required) if (!Object.hasOwn(entry, name)) error(path, `is missing ${name}`);
      unknown(entry, [...required, ...optional], path);
      for (const name of selectors) if (Object.hasOwn(entry, name)) selector(entry[name], `${path}.${name}`);
      if (value && Object.hasOwn(entry, value[0]) && !value[1](entry[value[0]])) error(`${path}.${value[0]}`, value[2]);
    });
  }
}

// The probe's own viewports, or the probe file's single viewport.
function auditViewports(probe, fileViewport) {
  const list = Array.isArray(probe?.viewports) && probe.viewports.length ? probe.viewports : [fileViewport];
  return list.map(({ width, height }) => ({ width, height }));
}

// Plain JSON for page.evaluate: defaults applied, every list present, nothing the page must guess.
function auditOptions(probe) {
  const thresholds = isObject(probe.thresholds) ? probe.thresholds : {};
  const declare = isObject(probe.declare) ? probe.declare : {};
  const number = (key) => (typeof thresholds[key] === "number" ? thresholds[key] : AUDIT_DEFAULTS[key]);
  return {
    thresholds: {
      ...Object.fromEntries(NUMBER_THRESHOLDS.map((key) => [key, number(key)])),
      fonts: [...(Array.isArray(thresholds.fonts) ? thresholds.fonts : AUDIT_DEFAULTS.fonts)],
      fontSizes: [...(Array.isArray(thresholds.fontSizes) ? thresholds.fontSizes : AUDIT_DEFAULTS.fontSizes)],
      tolerances: { ...AUDIT_DEFAULTS.tolerances },
    },
    declare: {
      ...Object.fromEntries(SELECTOR_LISTS.map((key) => [key, [...(Array.isArray(declare[key]) ? declare[key] : [])]])),
      alignGroups: (Array.isArray(declare.alignGroups) ? declare.alignGroups : []).map(({ selector, items, edge, measure }) => ({ selector, items, edge, measure: measure ?? "box" })),
      radiusPairs: (Array.isArray(declare.radiusPairs) ? declare.radiusPairs : []).map(({ outer, inner, own }) => ({ outer, inner, own: own ?? null })),
      overlays: (Array.isArray(declare.overlays) ? declare.overlays : []).map(({ trigger, overlay, action, sticky }) => ({ trigger, overlay, action, sticky: [...(sticky || [])] })),
      transitions: (Array.isArray(declare.transitions) ? declare.transitions : []).map(({ trigger, action, target, neighbours, maxStepPx, endShiftPx, anchor, originMaxPx, requireEaseOut, retrace, reverse }) => ({
        trigger, action, target, neighbours: [...neighbours], maxStepPx, endShiftPx: endShiftPx ?? null, anchor: anchor ?? null, originMaxPx: originMaxPx ?? null, requireEaseOut: requireEaseOut === true, retrace: retrace ?? null, reverse: reverse ?? null,
      })),
      metamorphic: (Array.isArray(declare.metamorphic) ? declare.metamorphic : []).map(({ relation, selector, attribute, values, texts, container, metric }) => ({
        relation, selector, attribute: attribute ?? null, values: [...(values || [])], texts: [...(texts || [])], container: container ?? null, metric: metric ?? null,
      })),
      scales: (Array.isArray(declare.scales) ? declare.scales : []).map(({ property, values, tolerance, selector }) => ({ property, values: [...values], tolerance: tolerance ?? null, selector: selector ?? null })),
      primaryZones: (Array.isArray(declare.primaryZones) ? declare.primaryZones : []).map(({ zone, primary }) => ({ zone, primary })),
      neutralSurfaces: (Array.isArray(declare.neutralSurfaces) ? declare.neutralSurfaces : []).map(({ selector, maxChroma }) => ({ selector, maxChroma })),
      wrapText: (Array.isArray(declare.wrapText) ? declare.wrapText : []).map(({ selector, expect }) => ({ selector, expect })),
      headings: (Array.isArray(declare.headings) ? declare.headings : []).map(({ selector, minLastLineChars }) => ({ selector, minLastLineChars })),
      touch: (Array.isArray(declare.touch) ? declare.touch : []).map(({ selector, expectTapHighlight }) => ({ selector, expectTapHighlight: expectTapHighlight ?? null })),
      metadata: isObject(declare.metadata) ? { shareable: declare.metadata.shareable === true } : null,
      hoverLists: (Array.isArray(declare.hoverLists) ? declare.hoverLists : []).map(({ list, items }) => ({ list, items })),
      boundaries: (Array.isArray(declare.boundaries) ? declare.boundaries : []).map(({ selector, within }) => ({ selector, within: within ?? null })),
      scrollers: (Array.isArray(declare.scrollers) ? declare.scrollers : []).map(({ container, items, covers, fadePx }) => ({ container, items, covers: [...(covers || [])], fadePx: fadePx ?? null })),
      fieldGroups: (Array.isArray(declare.fieldGroups) ? declare.fieldGroups : []).map(({ selector, label, control }) => ({ selector, label, control })),
      cursors: (Array.isArray(declare.cursors) ? declare.cursors : []).map(({ selector, expect }) => ({ selector, expect })),
      evenBoxes: (Array.isArray(declare.evenBoxes) ? declare.evenBoxes : []).map(({ selector }) => ({ selector })),
      feedbackEntry: isObject(declare.feedbackEntry) ? { selector: declare.feedbackEntry.selector, panel: declare.feedbackEntry.panel ?? null } : null,
      stateRooms: (Array.isArray(declare.stateRooms) ? declare.stateRooms : []).map(({ selector, states }) => ({
        selector,
        states: states.map(({ name, attributes, classes }) => ({ name, attributes: { ...attributes }, classes: [...(classes || [])] })),
      })),
    },
  };
}

// The second argument of every auditPage call: which pass runs and the control selector. The full
// audit takes the reduce pass's snapshot; a state pass takes the state and the resting styles.
function auditPass(kind, extra = {}) {
  if (!PASS_KINDS.includes(kind)) fail(SCOPE, `unknown audit pass ${String(kind)}; allowed: ${PASS_KINDS.join(", ")}`);
  if (kind === "state" && !Object.hasOwn(STATE_PSEUDO_CLASSES, extra.state)) fail(SCOPE, `unknown state ${String(extra.state)}; allowed: ${Object.keys(STATE_PSEUDO_CLASSES).join(", ")}`);
  return {
    kind, control: CONTROL_SELECTOR,
    ...(kind === "reduced-motion" ? { stillMoving: { essential: STILL_MOVING.essential, fades: [...STILL_MOVING.fades], settleMs: STILL_MOVING.settleMs } } : {}),
    ...(kind === "audit" ? { motion: { essential: MOTION_PROPERTIES.essential, layout: [...MOTION_PROPERTIES.layout], blur: [...MOTION_PROPERTIES.blur] } } : {}),
    ...extra,
  };
}

// The state passes each return their audit.state-contrast check; the audit row holds their sum.
function combineStateChecks(parts) {
  if (!Array.isArray(parts) || parts.length !== Object.keys(STATE_PSEUDO_CLASSES).length) fail(SCOPE, `audit.state-contrast needs one result per state (${Object.keys(STATE_PSEUDO_CLASSES).join(", ")})`);
  const combined = { declared: true, checked: 0, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [], notMeasured: [] };
  for (const part of parts) {
    readCheck(part, "audit.state-contrast", "state pass");
    for (const key of ["checked", "failedCount", "indeterminateCount"]) combined[key] += part[key];
    for (const key of ["failed", "indeterminate", "notMeasured"]) combined[key].push(...(part[key] || []).slice(0, MAX_STATE_ITEMS - combined[key].length));
  }
  return combined;
}

// ---------- in-page measurement ----------

// Runs in the page (page.evaluate). Self-contained by necessity: puppeteer ships this function as
// source text, so every helper and constant it uses is defined inside it, except what arrives as
// plain JSON in `options` and `pass` (see auditPass). `pass.kind` is "audit" for the full audit
// (which needs `pass.reducedMotion` and `pass.motion`), "reduced-motion" for the snapshot of the
// reduce load, "rest" for the resting styles of controls, and "state" for one forced state.
async function auditPage(options, pass) {
  const CODES = [
    "audit.font-family", "audit.font-loading", "audit.font-size", "audit.tabular-numbers", "audit.numeric-alignment",
    "audit.text-contrast", "audit.root-background", "audit.horizontal-overflow", "audit.viewport-bounds",
    "audit.content-clipping", "audit.content-overflow", "audit.target-size", "audit.control-gap", "audit.control-inset",
    "audit.layout-gap", "audit.layout-alignment", "audit.nested-radius", "audit.line-length", "audit.line-height",
    "audit.heading-levels", "audit.reduced-motion", "audit.state-contrast", "audit.motion-properties", "audit.state-room", "audit.feedback-entry", "audit.overlay-room", "audit.scale-adherence",
    "audit.primary-count", "audit.neutral-gray", "audit.text-wrap", "audit.last-line", "audit.touch-hover", "audit.transition-continuity", "audit.metamorphic", "audit.page-metadata", "audit.share-card",
    "audit.dead-zone", "audit.boundary-contrast", "audit.focus-obscured", "audit.label-proximity", "audit.cursor", "audit.even-inset",
  ];
  const OPTIONAL = ["audit.tabular-numbers", "audit.content-overflow", "audit.control-inset", "audit.layout-gap", "audit.layout-alignment", "audit.nested-radius", "audit.line-length", "audit.line-height", "audit.state-room", "audit.feedback-entry", "audit.overlay-room", "audit.scale-adherence", "audit.primary-count", "audit.neutral-gray", "audit.text-wrap", "audit.last-line", "audit.touch-hover", "audit.transition-continuity", "audit.metamorphic", "audit.share-card", "audit.dead-zone", "audit.boundary-contrast", "audit.focus-obscured", "audit.label-proximity", "audit.cursor", "audit.even-inset"];
  const SCALE_TOLERANCE = { px: 0.5, ms: 1 }; // the default slack of audit.scale-adherence; a declaration may set its own
  const MAX_ITEMS = 100;
  const MAX_ELEMENTS = 5000;
  // Rounding slack for sizes and gaps measured in fractional layout pixels (lintapple's 0.1 px).
  const EPSILON = 0.1;
  const GENERIC = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "math", "emoji", "fangsong"]);
  const CODE_TEXT = "pre, code, kbd, samp";
  const TEXT_FIELD = ["text", "search", "email", "url", "tel", "number", "password", "date", "time", "datetime-local", "month", "week", "button", "submit", "reset"].map((type) => `input[type="${type}"]`).concat(["input:not([type])", "textarea", "select"]).join(", ");
  const CONTROL = pass.control;
  const OVERLAY = 'dialog[open], [role="dialog"], [role="alertdialog"]';
  const REPLACED = new Set(["img", "svg", "video", "canvas", "iframe", "object", "embed"]);
  const FONT_PROPERTIES = ["font-family", "font-size", "font-weight", "font-style", "font-stretch", "font-variant-numeric", "font-feature-settings", "font-variation-settings", "font-kerning", "font-optical-sizing", "font-synthesis", "text-rendering"];
  const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  const FIX = {
    family: "Set font-family to a family from thresholds.fonts (copied from DESIGN.md) and make sure its font files load.",
    fontLoading: "Fix the font file URL or format in @font-face, serve the file next to the page, or remove the unused face.",
    fontSize: "Use a size from the declared type scale that is at least the floor in thresholds.minFontPx.",
    tabular: "Set font-variant-numeric: tabular-nums on these numbers, and use a font that has tabular figures.",
    numericAlign: "Align numeric table cells to the end edge (text-align: right or end) so the digits line up.",
    contrast: "Raise the contrast between the text and its background: change the text color or the background color.",
    contrastUnresolved: "Put the text on a measurable solid surface or scrim: an opaque background color directly behind the text.",
    rootBackground: "Set an opaque background color on html: the active theme's page color.",
    horizontalOverflow: "Constrain the element wider than the viewport (see audit.viewport-bounds) with responsive widths and wrapping; give wide content its own scroll region.",
    viewportBounds: "Use responsive widths and wrapping so the element stays inside the viewport; constrain fixed overlays and open dialogs to the viewport.",
    clipping: "Let the text wrap, make the clipping container large enough, or give it a scroll region.",
    contentOverflow: "Let the text wrap inside the declared box (overflow-wrap: anywhere, min-width: 0) or give the box a scroll region.",
    target: "Make the control at least the target size in each dimension (padding, min-width, min-height, or an absolutely positioned hit-area pseudo-element); a link inside a sentence is exempt.",
    controlGap: "Separate the controls with a gap or margin of at least the minimum, and remove any overlap.",
    controlInset: "Give the container enough padding around its controls; check absolute offsets and negative margins.",
    layoutGap: "Separate the stack's children with a gap of at least the minimum.",
    alignment: "Align the group's items on the declared edge: match their margins, padding and widths.",
    radius: "Set the inner radius to the nested radius (math-first-rules.md, nestedRadius): the outer radius minus the inset while the inset is at most half the outer radius; past that, half the outer radius (or the inner surface's own radius when smaller), rising to the inner surface's own radius at twice the outer radius. The inset includes the outer border.",
    radiusOwn: "Declare the inner surface's own radius in px as own in declare.radiusPairs: past half the outer radius the nested corner moves toward it.",
    radiusUnresolved: "Use equal insets and uniform pixel radii for concentric surfaces.",
    noMatch: "Correct the selector so it names elements on the page, or remove the declaration.",
    lineLength: "Cap the measure of running text: set max-width (for example 65ch) on the text block or its column, so lines stay at or below thresholds.maxLineCh.",
    lineHeight: "Set line-height on running text to at least thresholds.minLineHeight (unitless, for example 1.5); keep tight leading for headings and labels only.",
    headingLevel: "Use the next heading level after the previous heading (one deeper at most) and set the size you wanted with a class: heading levels follow the outline, not the type scale.",
    reducedHidden: "Under @media (prefers-reduced-motion: reduce), skip the entrance and show the element in the final state the animation ends in (where it would have come to rest, fully opaque and visible) instead of only removing the animation, which leaves its hidden start state behind.",
    reducedMoving: "Inside @media (prefers-reduced-motion: reduce), stop this animation (animation: none, or a transition of opacity or color only) or replace the movement with a fade; for a script animation, check matchMedia('(prefers-reduced-motion: reduce)') before starting it. A loading indicator is exempt once it says so: role=\"status\" or role=\"progressbar\" on it, or aria-busy=\"true\" on the region it fills.",
    stateContrast: "Keep the text readable in this state: change the :hover or :focus-visible text or background color so it meets the same contrast as the resting state.",
    focusMissing: "Give the control a visible :focus-visible indicator, for example outline: 2px solid <a color at least thresholds.contrastFocus:1 against the background beside it>; outline-offset: 2px. Never remove the outline without a replacement.",
    focusContrast: "Raise the contrast of the :focus-visible indicator against the background it sits on: change the outline, ring or border color, or move the ring off the control with outline-offset.",
    transitionAll: "Name the properties that change, for example transition: transform 200ms, opacity 200ms. `all` also animates every layout and paint property that changes by accident.",
    motionLayout: "Animate transform instead and leave the layout value fixed: scale() for width or height, translate() for top, left or margin. A layout property is measured again on every frame, with everything around it.",
    motionOffscreen: "Pause the loop while its element is out of view: toggle animation-play-state (or Animation.pause()) from an IntersectionObserver, or put the section under content-visibility: auto. A loading indicator is exempt once it says so: role=\"status\" or role=\"progressbar\" on it, or aria-busy=\"true\" on the region it fills.",
    stateRoom: "Reserve the largest state's size so a state change moves nothing: render the heaviest state hidden in the same box (a bold copy of the label, visibility: hidden, height: 0) or set a minimum size from the largest state; do not clip the content.",
    stateRoomTransform: "Declare a state that changes layout, not a transform: getBoundingClientRect includes transform, so a scale reads as a size change layout never had. Check the transform with the visual evidence instead.",
    entryHidden: "Show the entry in the page's normal state: it must not sit behind display: none, visibility: hidden, opacity 0 or a closed container, because the person looks for it when something has gone wrong.",
    entryOutside: "Keep the whole entry inside the viewport at this size (fixed to a corner, or in the header) and off the edge: a person who meets a problem at this width must see it without scrolling.",
    entryCovered: "Raise the entry above what covers its centre (z-index inside the same stacking context) or move it so nothing sits over it; check banners, chat widgets and fixed bars.",
    entryName: "Give the entry an accessible name: visible text, aria-label or aria-labelledby, for example \"Report a problem\", so a screen reader says what it does.",
    overlayTrigger: "Show the trigger in the page's normal state: the audit acts on a visible trigger, as a person would.",
    overlayOutside: "Keep the overlay inside the window less its margin: flip it to the side with room, shift it along the edge, and cap its height with an inner scroll (CSS anchor positioning: position-try-fallbacks: flip-block, flip-inline; or Floating UI flip, shift and size with padding).",
    overlaySticky: "Take the sticky bar's height off the room the overlay may use (a scroll-padding or a padding in the placement), and render the overlay in the top layer so it is not placed under the bar.",
    overlayNever: "Make the overlay appear for the declared action: attach it to the event the audit sends (pointer enter, focus or click on the trigger), or declare the action the page really listens to. A CSS-only :hover cannot be sent from the page.",
    overlayTransform: "Declare an overlay that is placed without a transform on itself and its trigger (inset and margin, or anchor positioning); a transform changes the measured box, so the rect cannot be judged.",
    scaleOff: "Use the nearest step of the declared scale for the value (the finding names it). When the design really needs a value between steps, add the step to the scale in the probe and in the tokens together, so the scale stays the one list.",
    primaryMany: "Keep one primary control in the zone: give the others the secondary or tertiary style, so the one main action is the one the eye finds.",
    primaryNone: "Give the zone its one primary control (the declared selector must match one visible control inside it), or declare the zone that really holds the main action.",
    neutralTint: "Take the hue out of the neutral: set the surface or border to a grey whose OKLCH chroma is at most the declared maximum (equal red, green and blue values give chroma 0), and keep brand colour for the accent.",
    wrapStyle: "Set text-wrap on the declared text to the expected value (text-wrap: balance for headings and short text, text-wrap: pretty for body text).",
    lastLine: "Stop the last line from holding a single orphan: set text-wrap: balance or pretty on the heading, or tie the last words with a non-breaking space, so the last line carries at least the declared number of characters.",
    lastLineUnread: "Declare a heading that has rendered text and is laid out without a transform and in horizontal writing; the last line is read from where the characters sit.",
    touchHover: "Move every :hover rule that restyles this control into @media (hover: hover) { ... }, so a touch screen does not keep the hover style after a tap.",
    touchSheet: "Serve the style sheet from the page's own origin (or inline it) so the audit can read its rules; a sheet the page cannot read cannot be checked for :hover rules.",
    tapHighlight: "Set -webkit-tap-highlight-color: transparent on the control, and give it its own pressed state instead.",
    transitionTrigger: "Show the trigger in the page's normal state: the audit acts on a visible trigger, as a person would.",
    transitionNever: "Animate the change: give the properties that change a transition (transition: transform 200ms ease-out) or a keyframe animation, or call Element.animate; a change that applies in one frame is a jump. If the page animates on a CSS-only :hover rule, declare the click or focus that opens it: the audit sends events from the page and a :hover rule is not sent.",
    transitionScripted: "Move the element with a CSS transition, a CSS animation or Element.animate, so the browser owns the clock and the motion can be paused and read at any moment; motion written per frame by script (requestAnimationFrame setting styles) cannot be seeked.",
    transitionOpacity: "Animate the movement too: the box changes (it appears, grows or moves) while only opacity or colour is animated, so the change itself jumps. Add a transform (translate or scale) or the size property to the transition, or keep the box fixed and fade only.",
    transitionStep: "Animate the neighbour with the change, or leave it still: a neighbour that takes a larger step than maxStepPx between two moments moves in a jump. Give it the same duration and curve as the element that pushes it, or reserve the room before the change.",
    transitionShift: "Make the neighbours end where the declared shift puts them: the end shift is the height gained or lost, so check that the content, the padding and the gap add up to the number declared.",
    transitionClipped: "Do not clip the neighbour at the end of the change: let the ancestor grow with the content, or remove overflow: hidden from the ancestor that cuts it.",
    transitionOrigin: "Put the transform-origin of the animated element at the anchor it grows out of (transform-origin: the anchor's centre in the element's own coordinates, or anchor positioning), so the change starts where it was caused.",
    transitionOriginTransform: "Leave the animated element without a transform once the change ends (transform: none or an identity transform), so its origin can be read from its box.",
    transitionEase: "Use an ease-out curve on the entrance (it starts fast and settles): ease-out, or a cubic-bezier whose first control point leg is steeper than its last, for example cubic-bezier(0.23, 1, 0.32, 1).",
    transitionEaseUnread: "Write the timing as a keyword (ease, ease-out, ...) or cubic-bezier(): the audit reads the start and end speed from the curve, and steps() and linear() are not read.",
    transitionRetrace: "Make the way back run the entrance backwards: the same properties over the same distance, with the entrance's curve mirrored in time (an ease-out in is an ease-in out). If the project's exits ease out as UC-03 says, they do not retrace: remove retrace from the declaration, it is the owner's choice and not a rule.",
    transitionReverse: "Show the control that undoes the change in the changed state, or declare the control the page really offers (the trigger itself when it toggles).",
    transitionInterrupt: "Let a transition be reversed from where it is: change the state with a CSS transition (it reverses from the current value), not a keyframe animation that restarts from its first frame, and do not set the end state before the reverse starts.",
    transitionAgain: "Make the action repeatable: the second run of the same action must animate again, so the interruption can be measured.",
    metamorphicTheme: "Change only paint when the theme changes (colour, background, shadow, opacity): padding, margin, border width, font size, weight and display must be the same in every theme, so a theme switch moves nothing.",
    metamorphicIdle: "Make the layout settle: a box that changes between two reads with nothing done depends on a measurement taken while the page lays out (a ResizeObserver or requestAnimationFrame handler that resizes what it measures keeps changing it). Size it from CSS, or measure once and stop.",
    metamorphicOutside: "Let the element stay inside its container for longer text: give flex and grid children min-width: 0 and overflow-wrap: anywhere, let the text wrap, or cut it with text-overflow: ellipsis in a box of fixed size, and let the container grow with its content.",
    metamorphicOverlap: "Give the neighbours room for longer text: let the row wrap (flex-wrap: wrap), let the items shrink (min-width: 0) and wrap or truncate their text, rather than letting one run into the next.",
    metamorphicContainer: "Leave the container without a transform (transform: none) so its box can be read, or declare the container that holds the text and does not move.",
    metamorphicMany: "Declare a narrower selector: the elements the relation is about, not every element of a kind.",
    metamorphicNested: "Declare selectors whose matches do not contain one another: the text of an outer match would replace the inner one.",
    metamorphicDensity: "Make every step roomier than the one before: the height, gap and padding at a more compact density must not exceed those at a roomier one, so list the densities from most compact to most roomy and set the tokens in that order.",
    metamorphicDensityUnread: "Make the value readable in every density: a gap needs display: flex or grid, or a length in px, and an element must have a computed value in each declared density.",
    metamorphicHidden: "Declare an element that is visible: text-fits reads boxes, and an element with no box has nothing to fit.",
    metaTitle: "Give the page one <title> element with the page's name in its text; a blank or repeated title leaves a tab, a history entry and a search result unnamed.",
    metaDuplicate: "Keep one tag of this kind in the head: remove the copy a framework or template adds, so the page has one source of its metadata.",
    metaPlain: "Write the description as plain text: no tags or markup, only the sentence that should appear under the title.",
    metaCanonical: "Give the canonical link a non-blank href: the preferred URL of this page.",
    metaJsonLd: "Fix the JSON-LD script so it parses as JSON (quotes, commas, no trailing comma), and keep it to facts the page shows.",
    metaIcon: "Add <link rel=\"icon\" href=\"...\"> to the head with a path that stays the same between releases.",
    shareField: "Add the tag to the head with a non-blank content: a page that is shared needs its description, canonical, og:title, og:description, og:type, og:image, og:url and twitter:card.",
    shareAbsolute: "Write the URL in full, from https://: a relative path cannot be read by the site that renders the card.",
    shareUrl: "Make og:url the same URL as the canonical link, so every share points at the preferred address.",
    shareTouchIcon: "Add <link rel=\"apple-touch-icon\" href=\"...\"> with a 180 by 180 image, for the home screen on iOS.",
    entryPanel: "Ask for one thing first: keep at most one required control in the panel (what went wrong) and make every other field optional.",
    motionBlur: "Run the blur once, for a short effect, and stop. For a lasting glow, blur the layer once and animate its opacity.",
    contrastCap: "Lower the contrast of the text below the declared maximum: use an off-white on a dark surface or an off-black on a light one (for example #e8e8e8 on #111), or give people a setting for it.",
    deadZone: "Let the space between the items belong to an item: on every item after the first, a ::before as wide as the gap on the side toward the previous item (position: absolute; inset-inline-end: 100%; inline-size: var(--gap), or inset-block-end: 100%; block-size: var(--gap) in a column), so the pointer never leaves the list's items.",
    deadZoneUnread: "Declare a list whose items lie in one row or one column and are on screen at this size; the gaps are read with elementFromPoint.",
    boundary: "Put the contrast on the edge: give the control a border (or the indicator a fill) at least thresholds.contrastBoundary:1 against the surface it sits on; a fill that blends with the surface does not count as the boundary.",
    boundaryUnread: "Draw the control's edge with CSS (appearance: none and a border or background) on an opaque surface, so its colour can be read against what it sits on.",
    boundaryEdge: "Keep the part off the container's inline edges: inset it from both sides (margin-inline or inset-inline), so it neither merges with the screen edge nor sits where a scrollbar appears.",
    focusObscured: "Keep the focused item clear of what sits over the row: set scroll-padding-inline (or scroll-padding-block) on the scroll container to the width of the arrows and the fade, and on focusin call event.target.scrollIntoView({ block: \"nearest\", inline: \"nearest\" }): Chrome's own focus scroll leaves an item that is already in view where it is, under the arrow, and only scrollIntoView honours the padding for it.",
    focusUnread: "Declare items that can take focus (a link, a button, or tabindex=\"0\") inside a container that scrolls.",
    proximity: "Move the label nearer its own control than to any other: make the space between field groups larger than the space between a label and its control (for example 8px inside a group and 24px between groups), or align the labels with subgrid.",
    cursor: "Set the cursor the declaration expects: cursor: pointer on links and submit buttons, the default cursor on controls that open a menu in place.",
    evenInset: "Derive the inline padding from the block padding: padding-inline: calc(var(--py) + (1lh - 1cap) / 2), so the space beside the label equals the space seen above its capitals (boxInsets in math-first-rules.md).",
    evenInsetUnread: "Declare a box with one line of rendered text, laid out without a transform, whose font the page has loaded; the space above the capitals is read from the font's metrics.",
  };
  const { thresholds, declare } = options;
  const tolerance = thresholds.tolerances;
  const root = document.documentElement;
  const viewport = { width: innerWidth, height: innerHeight };
  const round2 = (value) => Math.round(value * 100) / 100;

  // A selector the page itself rejects is a probe-contract error, never a measurement.
  const contractErrors = [];
  const accepts = (selector, label) => {
    try {
      document.querySelector(selector);
    } catch (error) {
      contractErrors.push(`${label} ${JSON.stringify(selector)} is not a selector this page accepts (${error.message})`);
    }
  };
  for (const key of ["numbers", "stacks", "controlContainers", "contentBoxes", "bodyText"]) declare[key].forEach((selector, index) => accepts(selector, `declare.${key}[${index}]`));
  declare.alignGroups.forEach((group, index) => { accepts(group.selector, `declare.alignGroups[${index}].selector`); accepts(group.items, `declare.alignGroups[${index}].items`); });
  declare.radiusPairs.forEach((pair, index) => { accepts(pair.outer, `declare.radiusPairs[${index}].outer`); accepts(pair.inner, `declare.radiusPairs[${index}].inner`); });
  declare.stateRooms.forEach((room, index) => accepts(room.selector, `declare.stateRooms[${index}].selector`));
  declare.scales.forEach((entry, index) => { if (entry.selector) accepts(entry.selector, `declare.scales[${index}].selector`); });
  declare.primaryZones.forEach((entry, index) => { accepts(entry.zone, `declare.primaryZones[${index}].zone`); accepts(entry.primary, `declare.primaryZones[${index}].primary`); });
  for (const key of ["neutralSurfaces", "wrapText", "headings", "touch", "cursors", "evenBoxes"]) declare[key].forEach((entry, index) => accepts(entry.selector, `declare.${key}[${index}].selector`));
  declare.hoverLists.forEach((entry, index) => { accepts(entry.list, `declare.hoverLists[${index}].list`); accepts(entry.items, `declare.hoverLists[${index}].items`); });
  declare.boundaries.forEach((entry, index) => { accepts(entry.selector, `declare.boundaries[${index}].selector`); if (entry.within) accepts(entry.within, `declare.boundaries[${index}].within`); });
  declare.fieldGroups.forEach((entry, index) => { for (const key of ["selector", "label", "control"]) accepts(entry[key], `declare.fieldGroups[${index}].${key}`); });
  declare.scrollers.forEach((entry, index) => {
    accepts(entry.container, `declare.scrollers[${index}].container`);
    accepts(entry.items, `declare.scrollers[${index}].items`);
    entry.covers.forEach((value, at) => accepts(value, `declare.scrollers[${index}].covers[${at}]`));
  });
  declare.overlays.forEach((entry, index) => {
    accepts(entry.trigger, `declare.overlays[${index}].trigger`);
    accepts(entry.overlay, `declare.overlays[${index}].overlay`);
    entry.sticky.forEach((value, at) => accepts(value, `declare.overlays[${index}].sticky[${at}]`));
  });
  declare.transitions.forEach((entry, index) => {
    for (const key of ["trigger", "target", "anchor", "reverse"]) if (entry[key]) accepts(entry[key], `declare.transitions[${index}].${key}`);
    entry.neighbours.forEach((value, at) => accepts(value, `declare.transitions[${index}].neighbours[${at}]`));
  });
  declare.metamorphic.forEach((entry, index) => {
    accepts(entry.selector, `declare.metamorphic[${index}].selector`);
    if (entry.container) accepts(entry.container, `declare.metamorphic[${index}].container`);
  });
  if (declare.feedbackEntry) {
    accepts(declare.feedbackEntry.selector, "declare.feedbackEntry.selector");
    if (declare.feedbackEntry.panel) accepts(declare.feedbackEntry.panel, "declare.feedbackEntry.panel");
  }
  if (contractErrors.length) return { viewport, contractErrors };

  // ---- caches: style and geometry do not change while the audit reads them
  const cache = (compute) => {
    const values = new Map();
    return (el) => {
      if (!values.has(el)) values.set(el, compute(el));
      return values.get(el);
    };
  };
  const styleOf = cache((el) => getComputedStyle(el));
  const rectOf = cache((el) => el.getBoundingClientRect());
  const textRectsOf = cache((el) => {
    const rects = [];
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) rects.push(rect);
    }
    return rects;
  });

  // ---- visibility (lintapple src/visibility.js): a semantic group can be visible without a box
  const generatedText = (el) => ["::before", "::after"].flatMap((pseudo) => {
    const style = getComputedStyle(el, pseudo);
    const literal = style.content.match(/^"((?:[^"\\]|\\.)*)"/)?.[1];
    const text = literal?.replace(/\\([\da-f]{1,6})\s?|\\(.)/gi, (_, hex, escaped) => (hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)) : escaped));
    if (!text?.trim() || style.display === "none" || style.visibility !== "visible" || (style.display !== "contents" && parseFloat(style.opacity) === 0) || parseFloat(style.fontSize) === 0) return [];
    return [{ pseudo, style }];
  });
  const rendered = (el) => {
    if (!el?.isConnected || el.closest("[inert]")) return false;
    const bounds = rectOf(el);
    if (el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && bounds.width > 0 && bounds.height > 0) return true;
    // Boxless elements can paint text. Opacity applies only to ancestor boxes.
    if (!generatedText(el).length && (styleOf(el).visibility !== "visible" || !textRectsOf(el).length)) return false;
    for (let node = el; node; node = node.parentElement) {
      const style = styleOf(node);
      if (style.display === "none" || style.contentVisibility === "hidden" || (style.display !== "contents" && parseFloat(style.opacity) === 0)) return false;
    }
    return true;
  };
  // Guard: the screen-reader-only clip pattern (a zero clip rect, clip-path inset of 50% or more,
  // or a box of at most 1 px that hides its overflow) paints nothing a sighted visitor can read.
  const clipsAway = (el) => {
    const style = styleOf(el);
    if (/^(absolute|fixed)$/.test(style.position)) {
      const clip = style.clip.match(/^rect\(([^)]*)\)$/);
      const [top, right, bottom, left] = clip ? clip[1].split(/[\s,]+/).map(parseFloat) : [];
      if (clip && [top, right, bottom, left].every(Number.isFinite) && Math.max(0, right - left) * Math.max(0, bottom - top) <= 1) return true;
    }
    const inset = style.clipPath.match(/^inset\(\s*([\d.]+)%\s*\)$/);
    if (inset && parseFloat(inset[1]) >= 50) return true;
    if (/^(inline|contents)$/.test(style.display)) return false;
    const box = rectOf(el);
    return box.width <= 1 && box.height <= 1 && (/^(hidden|clip)$/.test(style.overflowX) || /^(hidden|clip)$/.test(style.overflowY));
  };
  const concealed = cache((el) => (el && el !== root ? clipsAway(el) || concealed(el.parentElement) : false));
  // Guard: content parked in the negative scroll area (left: -9999px, a drawer translated out to
  // the left or above) can never be scrolled into view, so it is hidden, not overflowing.
  const offscreen = (el) => {
    const boxes = [...el.getClientRects()].filter((rect) => rect.width > 0 || rect.height > 0);
    const rects = boxes.length ? boxes : textRectsOf(el);
    return rects.length > 0 && rects.every((rect) => rect.right + scrollX <= 0 || rect.bottom + scrollY <= 0);
  };
  const visible = cache((el) => rendered(el) && !concealed(el) && !offscreen(el));
  const hasBox = (el) => rectOf(el).width > 0 || rectOf(el).height > 0;
  const hasVisibleContent = (el) => visible(el) || [...el.querySelectorAll("*")].some(visible);
  // Guard: aria-hidden text is decoration; the text checks skip it, the geometry checks do not.
  const decorative = (el) => Boolean(el.closest('[aria-hidden="true"]'));

  const everything = [...document.querySelectorAll("body, body *")];
  const elements = everything.filter((el) => visible(el));
  // Under reduced motion a page may hide all of its content; that is the reduce pass's finding.
  if (!elements.length && pass.kind !== "reduced-motion") throw new Error("the page has no visible content to audit; check that url points at the built page and that it renders without a script error");
  if (elements.length > MAX_ELEMENTS) throw new Error(`the page has ${elements.length} visible elements, more than the ${MAX_ELEMENTS} one audit measures; audit a smaller page`);

  // ---- finding selectors: a unique id when there is one, otherwise a type/position chain
  const selectorOf = cache((el) => {
    if (el === root) return "html";
    if (el === document.body) return "body";
    if (el.id && document.querySelectorAll(`#${CSS.escape(el.id)}`).length === 1) return `#${CSS.escape(el.id)}`;
    const parent = el.parentElement;
    if (!parent) return el.localName;
    const index = [...parent.children].filter((sibling) => sibling.localName === el.localName).indexOf(el) + 1;
    return `${selectorOf(parent)} > ${el.localName}:nth-of-type(${index})`;
  });

  // ---- recording: every failed or indeterminate item counts; nothing in the probe suppresses one
  const checks = Object.fromEntries(CODES.map((code) => [code, {
    declared: !OPTIONAL.includes(code), checked: 0, failedCount: 0, indeterminateCount: 0, failed: [], indeterminate: [],
  }]));
  const record = (code, status, el, item) => {
    const check = checks[code];
    const selector = item.selector || selectorOf(el);
    const list = status === "failed" ? check.failed : check.indeterminate;
    if (status === "failed") check.failedCount += 1;
    else check.indeterminateCount += 1;
    if (list.length < MAX_ITEMS) list.push({ code, selector, expected: item.expected, actual: item.actual, message: item.message, fix: item.fix, ...(item.related ? { related: selectorOf(item.related) } : {}) });
  };
  const failed = (code, el, item) => record(code, "failed", el, item);
  // A state the page draws with a filter, translucency or a gradient cannot be measured; it is listed
  // in the check's details and does not fail it (the resting audit already judged that surface).
  const notMeasured = (code, el, actual, selector = null) => {
    const list = (checks[code].notMeasured ||= []);
    if (list.length < MAX_ITEMS) list.push({ selector: selector || selectorOf(el), actual });
  };
  const unresolved = (code, el, item) => record(code, "indeterminate", el, item);
  // A declared selector that matches nothing is a failure, so a typo cannot pass as "nothing to check".
  const noMatch = (code, selector, field) => failed(code, null, {
    selector, expected: `${field} to match at least one element`, actual: "no element matches",
    message: `${field} ${selector} matches no element on the page`, fix: FIX.noMatch,
  });
  const matchesSome = (selector) => Boolean(document.querySelector(selector));

  // ---- colors (WCAG 2 relative luminance, as composition-core.cjs computes it)
  const swatch = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const parseColor = (value) => {
    const text = String(value).trim();
    const rgb = /^rgba?\(([^)]+)\)$/.exec(text);
    if (rgb) {
      const parts = rgb[1].split(/[\s,/]+/).filter(Boolean);
      if (parts.length < 3) return null;
      const channel = (part) => (part.endsWith("%") ? parseFloat(part) * 2.55 : parseFloat(part));
      const alpha = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
      const color = { r: channel(parts[0]), g: channel(parts[1]), b: channel(parts[2]), a: alpha };
      return Object.values(color).every(Number.isFinite) ? color : null;
    }
    // Any other syntax the page can compute (color(), oklch(), lab()...) is drawn once and read back.
    swatch.clearRect(0, 0, 1, 1);
    swatch.fillStyle = "#010203";
    swatch.fillStyle = text;
    if (swatch.fillStyle === "#010203" && !/^#010203$/i.test(text)) return null;
    swatch.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = swatch.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  };
  const luminance = ({ r, g, b }) => {
    const channel = (value) => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const contrastRatio = (a, b) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };
  const hex = (color) => `#${[color.r, color.g, color.b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
  const paintsColor = (value) => {
    const color = parseColor(value);
    return color ? color.a > 0 : true;
  };

  // ---- geometry (lintapple src/audit.js)
  const edgeInsets = (outer, inner) => ({ left: inner.left - outer.left, top: inner.top - outer.top, right: outer.right - inner.right, bottom: outer.bottom - inner.bottom });
  const intersects = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const covers = (outer, rect) => rect.left >= outer.left - 1 && rect.right <= outer.right + 1 && rect.top >= outer.top - 1 && rect.bottom <= outer.bottom + 1;
  // One client-box primitive for control insets, content boxes and text clipping. Client
  // dimensions use rounded layout pixels, so their scale uses offset dimensions.
  const clientBounds = (container) => {
    if (!(container instanceof HTMLElement)) return null;
    const bounds = rectOf(container);
    const scaleX = container.offsetWidth ? bounds.width / container.offsetWidth : 1;
    const scaleY = container.offsetHeight ? bounds.height / container.offsetHeight : 1;
    const left = bounds.left + container.clientLeft * scaleX;
    const top = bounds.top + container.clientTop * scaleY;
    const result = { left, top, right: left + container.clientWidth * scaleX, bottom: top + container.clientHeight * scaleY };
    return Object.values(result).every(Number.isFinite) ? result : null;
  };
  // An absolutely positioned pseudo-element of a positioned element: its insets and margins place its
  // border box in the element's padding box, which for an inline element on one line is its border
  // box less its borders. Null when the containing block is another element, the inline element
  // wraps, a length does not resolve to px, or the size, margins and insets over-constrain each other,
  // since CSS then ignores an inset and the box is not where the insets put it.
  const absolutePseudoBox = (el, style) => {
    if (!(el instanceof HTMLElement) || styleOf(el).position === "static" || style.position !== "absolute") return null;
    const host = styleOf(el);
    const box = rectOf(el);
    const scaleX = el.offsetWidth ? box.width / el.offsetWidth : 1;
    const scaleY = el.offsetHeight ? box.height / el.offsetHeight : 1;
    const inline = host.display === "inline";
    if (inline && el.getClientRects().length !== 1) return null;
    const padding = inline
      ? { left: box.left + parseFloat(host.borderLeftWidth) * scaleX, top: box.top + parseFloat(host.borderTopWidth) * scaleY, right: box.right - parseFloat(host.borderRightWidth) * scaleX, bottom: box.bottom - parseFloat(host.borderBottomWidth) * scaleY }
      : clientBounds(el);
    if (!padding) return null;
    const px = (key) => (/^-?[\d.]+px$/.test(style[key]) ? parseFloat(style[key]) : NaN);
    const edges = (keys) => (style.boxSizing === "border-box" ? 0 : keys.reduce((sum, key) => sum + px(key), 0));
    const [top, right, bottom, left, marginTop, marginRight, marginBottom, marginLeft] = ["top", "right", "bottom", "left", "marginTop", "marginRight", "marginBottom", "marginLeft"].map(px);
    const spanX = left + marginLeft + px("width") + edges(["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"]) + marginRight + right;
    const spanY = top + marginTop + px("height") + edges(["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"]) + marginBottom + bottom;
    if (!(Math.abs(spanX - (padding.right - padding.left) / scaleX) <= 1 && Math.abs(spanY - (padding.bottom - padding.top) / scaleY) <= 1)) return null;
    return { left: padding.left + (left + marginLeft) * scaleX, top: padding.top + (top + marginTop) * scaleY, right: padding.right - (right + marginRight) * scaleX, bottom: padding.bottom - (bottom + marginBottom) * scaleY };
  };
  const scaleFor = (el) => {
    const bounds = rectOf(el);
    const style = styleOf(el);
    const length = (axis) => {
      const edges = axis === "width" ? ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"] : ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"];
      return parseFloat(style[axis]) + (style.boxSizing === "border-box" ? 0 : edges.reduce((sum, key) => sum + parseFloat(style[key]), 0));
    };
    return { x: bounds.width / (length("width") || el.offsetWidth), y: bounds.height / (length("height") || el.offsetHeight) };
  };
  const scrolls = (node, axis) => !["inline", "contents"].includes(styleOf(node).display) && /^(auto|scroll)$/.test(styleOf(node)[`overflow${axis}`]);
  const scrollsWithin = (ancestors, clip, axis) => {
    for (const node of ancestors) {
      if (node === clip.element || !clip.element.contains(node)) break;
      if (!scrolls(node, axis)) continue;
      const bounds = rectOf(node);
      const edges = axis === "X" ? ["left", "right"] : ["top", "bottom"];
      if (bounds[edges[0]] >= clip.bounds[edges[0]] - 1 && bounds[edges[1]] <= clip.bounds[edges[1]] + 1) return true;
    }
    return false;
  };
  const contextFor = (el) => {
    const ancestors = [];
    let containingBlock = null;
    let overlay = false;
    for (let node = el; node; node = node.parentElement) {
      overlay ||= styleOf(node).position === "fixed" || node.matches(OVERLAY);
      // Overflow below an absolute box's containing block cannot clip that box.
      if (containingBlock && node !== containingBlock) continue;
      ancestors.push(node);
      // A viewport-fixed box escapes ordinary ancestor scrolling and clipping.
      if (styleOf(node).position === "fixed") break;
      containingBlock = styleOf(node).position === "absolute" ? node.offsetParent ?? root : null;
    }
    const clips = ancestors
      .filter((node) => node instanceof HTMLElement && !["inline", "contents"].includes(styleOf(node).display))
      .map((node) => ({ element: node, x: /^(hidden|clip)$/.test(styleOf(node).overflowX), y: /^(hidden|clip)$/.test(styleOf(node).overflowY) }))
      .filter((clip) => clip.x || clip.y)
      .map((clip) => ({ ...clip, bounds: clientBounds(clip.element) }))
      .filter((clip) => clip.bounds);
    const page = (node) => node === document.body || node === root;
    return {
      ancestors, clips, overlay,
      boxScrollX: ancestors.slice(1).some((node) => scrolls(node, "X") && !page(node)),
      boxScrollY: ancestors.slice(1).some((node) => scrolls(node, "Y") && !page(node)),
      textScrollX: ancestors.some((node) => scrolls(node, "X") && !page(node)),
      textScrollY: ancestors.some((node) => scrolls(node, "Y") && !page(node)),
    };
  };
  const outside = (bounds, rect, x, y) => Object.entries(edgeInsets(bounds, rect)).filter(([edge, distance]) => distance < -tolerance.boundsPx && ((edge === "left" || edge === "right") ? x : y));
  const clippedRect = (rect, clips, el, includeSelf) => {
    const result = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    for (const clip of clips) {
      if ((!includeSelf && clip.element === el) || clip.element === document.body || clip.element === root) continue;
      if (clip.x) { result.left = Math.max(result.left, clip.bounds.left); result.right = Math.min(result.right, clip.bounds.right); }
      if (clip.y) { result.top = Math.max(result.top, clip.bounds.top); result.bottom = Math.min(result.bottom, clip.bounds.bottom); }
    }
    return result;
  };
  const describeEdges = (edges, noun) => [...edges].map(([edge, amount]) => `${edge} ${noun} ${round2(amount)}px`).join(", ");

  // ---- typography
  const textField = (el) => el.matches(TEXT_FIELD);
  const fieldText = (el) => (el.localName === "select" ? el.selectedOptions?.[0]?.textContent ?? "" : el.value ?? "");
  const textElements = elements.filter((el) => !decorative(el) && (textRectsOf(el).length > 0 || textField(el)));
  const firstFamily = (value) => {
    const match = /^\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^,]*)/.exec(value);
    return (match ? match[1] : "").trim().replace(/^["']|["']$/g, "");
  };
  // Whether a family actually draws the text: a loaded face, a failed or still-pending face, or
  // (without @font-face) a local font that changes the width of a sample against three fallbacks.
  const familyStates = new Map();
  const measure = document.createElement("canvas").getContext("2d");
  const familyState = (family) => {
    const key = family.toLowerCase();
    if (familyStates.has(key)) return familyStates.get(key);
    let state = "renders";
    if (!GENERIC.has(key)) {
      const faces = [...document.fonts].filter((face) => face.family.replace(/^["']|["']$/g, "").toLowerCase() === key);
      if (faces.length) state = faces.some((face) => face.status === "loaded") ? "renders" : faces.every((face) => face.status === "error") ? "failed" : "pending";
      else {
        const sample = "mmmmmmmmmmlli1WwQ@#0123456789";
        const quoted = `"${family.replace(/["\\]/g, "\\$&")}"`;
        state = ["monospace", "serif", "sans-serif"].some((fallback) => {
          measure.font = `72px ${quoted}, ${fallback}`;
          const width = measure.measureText(sample).width;
          measure.font = `72px ${fallback}`;
          return width !== measure.measureText(sample).width;
        }) ? "renders" : "missing";
      }
    }
    familyStates.set(key, state);
    return state;
  };

  // Always on: validation requires thresholds.fonts.
  const fontFamily = checks["audit.font-family"];
  const approved = new Set(thresholds.fonts.map((family) => family.toLowerCase()));
  const expected = `one of ${thresholds.fonts.join(", ")}, rendered from its own font files`;
  for (const el of textElements) {
    if (el.closest(CODE_TEXT)) continue;
    fontFamily.checked += 1;
    const family = firstFamily(styleOf(el).fontFamily);
    if (!approved.has(family.toLowerCase())) {
      failed("audit.font-family", el, { expected, actual: family || "no font family", message: `text is set in ${family || "no font family"}, which thresholds.fonts does not approve`, fix: FIX.family });
      continue;
    }
    const state = familyState(family);
    if (state === "failed" || state === "missing") failed("audit.font-family", el, { expected, actual: `${family}: ${state === "failed" ? "every font file for it failed to load" : "no @font-face and not installed"}, so a fallback font draws the text`, message: `text asks for ${family} but renders in a fallback font`, fix: FIX.family });
    else if (state === "pending") unresolved("audit.font-family", el, { expected, actual: `${family}: its font files had not loaded when the page was measured`, message: `whether ${family} draws this text could not be measured`, fix: "Make the font load with the page (self-host it next to the page and avoid lazy font loading), then rerun the probe." });
  }

  const fontLoading = checks["audit.font-loading"];
  for (const face of document.fonts) {
    if (face.status === "unloaded") continue;
    fontLoading.checked += 1;
    const name = `${face.family} (weight ${face.weight}, style ${face.style})`;
    if (face.status === "error") failed("audit.font-loading", root, { expected: "every requested font file to load", actual: `font face ${name} failed to load`, message: `the font file for ${name} failed to load`, fix: FIX.fontLoading });
    else if (face.status === "loading") unresolved("audit.font-loading", root, { expected: "every requested font file to load", actual: `font face ${name} was still loading`, message: `the font file for ${name} had not finished loading when the page was measured`, fix: FIX.fontLoading });
  }

  const fontSize = checks["audit.font-size"];
  const scale = thresholds.fontSizes;
  const checkSize = (el, style, selector) => {
    fontSize.checked += 1;
    const size = parseFloat(style.fontSize);
    const onScale = el.closest(CODE_TEXT) || !scale.length || scale.some((allowed) => Math.abs(size - allowed) <= tolerance.fontSizePx);
    const belowFloor = size < thresholds.minFontPx - tolerance.fontSizePx;
    if (!belowFloor && onScale) return;
    const expected = `at least ${thresholds.minFontPx}px${scale.length && !el.closest(CODE_TEXT) ? ` and one of ${scale.join(", ")}px` : ""}`;
    failed("audit.font-size", el, { selector, expected, actual: `${round2(size)}px`, message: belowFloor ? `text is ${round2(size)}px, below the ${thresholds.minFontPx}px floor` : `text is ${round2(size)}px, off the declared type scale`, fix: FIX.fontSize });
  };
  for (const el of textElements) checkSize(el, styleOf(el), null);
  for (const el of elements) {
    if (decorative(el)) continue;
    for (const { pseudo, style } of generatedText(el)) checkSize(el, style, `${selectorOf(el)}${pseudo}`);
  }

  // Numeric meaning is declared for live values; numeric table cells are inferred.
  const numericText = (text) => /^[+−-]?[\d\s,.:%$€£]+$/.test(text) && /\d/.test(text);
  const inferredCells = [...document.querySelectorAll("td")].filter((cell) => numericText(cell.textContent.trim()));
  const tabular = checks["audit.tabular-numbers"];
  tabular.declared = declare.numbers.length > 0 || inferredCells.length > 0;
  const numbers = new Set();
  for (const selector of declare.numbers) {
    const matches = [...document.querySelectorAll(selector)];
    if (!matches.length) noMatch("audit.tabular-numbers", selector, "declare.numbers");
    for (const el of matches) if (visible(el) && !decorative(el)) numbers.add(el);
  }
  for (const cell of inferredCells) if (visible(cell) && !decorative(cell)) numbers.add(cell);
  if (numbers.size) {
    // Each digit is drawn alone in the element's own font settings: tabular figures have one
    // advance width, whatever font-variant-numeric claims.
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;white-space:pre;display:inline-block;margin:0;padding:0;border:0;letter-spacing:normal;pointer-events:none";
    (document.body || root).appendChild(probe);
    try {
      for (const el of numbers) {
        tabular.checked += 1;
        const style = styleOf(el);
        for (const property of FONT_PROPERTIES) probe.style.setProperty(property, style.getPropertyValue(property));
        const widths = DIGITS.map((digit) => { probe.textContent = digit; return probe.getBoundingClientRect().width; });
        const spread = Math.max(...widths) - Math.min(...widths);
        if (spread > tolerance.digitWidthPx) failed("audit.tabular-numbers", el, { expected: `digits 0-9 at one advance width (within ${tolerance.digitWidthPx}px)`, actual: `digit widths differ by ${round2(spread)}px (font-variant-numeric: ${style.fontVariantNumeric})`, message: `the digits of this number have different widths, so changing values shift sideways`, fix: FIX.tabular });
      }
    } finally {
      probe.remove();
    }
  }

  const numericAlignment = checks["audit.numeric-alignment"];
  for (const cell of inferredCells) {
    if (!visible(cell) || decorative(cell)) continue;
    numericAlignment.checked += 1;
    const style = styleOf(cell);
    const rtl = style.direction === "rtl";
    const aligned = (rtl ? ["left", "end", "-webkit-left"] : ["right", "end", "-webkit-right"]).includes(style.textAlign);
    if (!aligned) failed("audit.numeric-alignment", cell, { expected: `the end edge (text-align: end, or ${rtl ? "left" : "right"})`, actual: `text-align: ${style.textAlign}`, message: "a numeric table cell is not aligned to its end edge", fix: FIX.numericAlign });
  }

  // ---- contrast over a resolved solid background; anything else is indeterminate
  const htmlStyle = styleOf(root);
  const rootPaints = htmlStyle.backgroundImage !== "none" || paintsColor(htmlStyle.backgroundColor);
  const paintedPseudo = (node) => ["::before", "::after"].some((pseudo) => {
    const style = getComputedStyle(node, pseudo);
    return !["none", "normal"].includes(style.content) && style.display !== "none" && (style.backgroundImage !== "none" || paintsColor(style.backgroundColor));
  });
  // Opacity, filters and blending on the text's element or any ancestor composite the text and the
  // background under it with whatever lies behind both, so no ratio of the two holds.
  const groupEffect = (el) => {
    for (let node = el; node; node = node.parentElement) {
      const style = styleOf(node);
      if (style.display === "contents") continue;
      if (parseFloat(style.opacity) < 1) return `${selectorOf(node)} is translucent (opacity ${style.opacity})`;
      if (style.filter !== "none" || style.backdropFilter !== "none") return `${selectorOf(node)} applies a filter`;
      if (style.mixBlendMode !== "normal") return `${selectorOf(node)} blends with mix-blend-mode: ${style.mixBlendMode}`;
    }
    return null;
  };
  const resolveBackground = (el, rects) => {
    const effect = groupEffect(el);
    if (effect) return { reason: effect };
    for (let node = el; node; node = node.parentElement) {
      const style = styleOf(node);
      const boxless = style.display === "contents";
      if (style.backgroundClip === "text" || style.webkitBackgroundClip === "text") return { reason: `${selectorOf(node)} paints its background through the text (background-clip: text)` };
      if (paintedPseudo(node)) return { reason: `${selectorOf(node)} paints a ::before or ::after layer` };
      if (boxless) continue;
      // html, and body when html paints nothing, are the canvas: they lie behind every text.
      const canvas = node === root || (node === document.body && !rootPaints);
      const box = rectOf(node);
      if (!canvas && !rects.some((rect) => intersects(rect, box))) continue;
      const image = style.backgroundImage !== "none";
      const insetShadow = /\binset\b/.test(style.boxShadow);
      if (!image && !insetShadow && !paintsColor(style.backgroundColor)) continue;
      if (!canvas && !rects.every((rect) => covers(box, rect))) return { reason: `the text crosses the edge of the background of ${selectorOf(node)}` };
      if (image) return { reason: `${selectorOf(node)} has a background image or gradient` };
      if (insetShadow) return { reason: `${selectorOf(node)} has an inset shadow` };
      const color = parseColor(style.backgroundColor);
      if (!color) return { reason: `the background color of ${selectorOf(node)} (${style.backgroundColor}) could not be read` };
      if (color.a < 1) return { reason: `${selectorOf(node)} has a translucent background (${style.backgroundColor})` };
      return { color, provider: node };
    }
    return { reason: "no element behind the text paints an opaque background color" };
  };
  const painters = elements.filter((el) => {
    if (REPLACED.has(el.localName) || el.matches('input[type="image"]')) return true;
    if (el instanceof SVGGeometryElement || el instanceof SVGImageElement || el instanceof SVGUseElement) return styleOf(el).fill !== "none" || styleOf(el).stroke !== "none";
    const style = styleOf(el);
    return style.backgroundImage !== "none" || paintsColor(style.backgroundColor);
  });
  // Another painted box over or under the text changes what the text sits on. A box outside the
  // background's subtree is ignored only when hit testing shows it beneath that background. Generated
  // text placed on its own fill sits in its element's stacking order, so the element's painted
  // descendants count as well, and hit testing, where the pseudo-element answers as its element,
  // decides which side of the text they paint.
  const overlappingPaint = (el, rects, provider, generated = false) => {
    for (const other of painters) {
      if (other === el || other.contains(el) || (!generated && el.contains(other))) continue;
      const box = rectOf(other);
      const hit = rects.find((rect) => intersects(rect, box));
      if (!hit) continue;
      if (generated || !provider.contains(other)) {
        const x = (Math.max(hit.left, box.left) + Math.min(hit.right, box.right)) / 2;
        const y = (Math.max(hit.top, box.top) + Math.min(hit.bottom, box.bottom)) / 2;
        const stack = document.elementsFromPoint(x, y);
        const below = stack.indexOf(provider);
        const at = stack.indexOf(other);
        if (below >= 0 && at > below) continue;
      }
      return `${selectorOf(other)} paints over or under the text`;
    }
    return null;
  };
  const required = (style) => {
    const size = parseFloat(style.fontSize);
    return size >= 24 || (parseFloat(style.fontWeight) >= 700 && size >= 56 / 3) ? thresholds.contrastLarge : thresholds.contrastNormal;
  };
  // `as` records a state's text under audit.state-contrast, naming the state in what it reports.
  const measureContrast = (el, selector, color, style, rects, effects, resolved = null, as = { code: "audit.text-contrast", when: "", fix: FIX.contrast }) => {
    const { code, when } = as;
    checks[code].checked += 1;
    const need = required(style);
    const expected = `at least ${need}:1`;
    const unsure = (reason) => (as.soft ? notMeasured(code, el, `not measurable${when}: ${reason}`, selector) : unresolved(code, el, { selector, expected, actual: `not measurable${when}: ${reason}`, message: `the contrast of ${selector}${when} cannot be measured: ${reason}`, fix: FIX.contrastUnresolved }));
    if (effects) return unsure(effects);
    if (!color) return unsure(`its text color could not be read`);
    if (color.a === 0) return unsure("its text color is transparent");
    const background = resolved || resolveBackground(el, rects);
    if (!background.color) return unsure(background.reason);
    const covering = rects.length ? overlappingPaint(el, rects, background.provider, background.generated) : null;
    if (covering) return unsure(covering);
    const shown = color.a < 1 ? { r: color.r * color.a + background.color.r * (1 - color.a), g: color.g * color.a + background.color.g * (1 - color.a), b: color.b * color.a + background.color.b * (1 - color.a), a: 1 } : color;
    const ratio = contrastRatio(shown, background.color);
    if (ratio < need) failed(code, el, { selector, expected, actual: `${Math.floor(ratio * 100) / 100}:1 (${hex(shown)} on ${hex(background.color)})${when}`, message: `text contrast${when} is ${Math.floor(ratio * 100) / 100}:1, below ${need}:1`, fix: as.fix });
    // thresholds.contrastMax (no default): text may not reach full contrast either, pure white on pure black (Haz, H-21).
    else if (code === "audit.text-contrast" && thresholds.contrastMax !== null && ratio > thresholds.contrastMax) failed(code, el, { selector, expected: `at most ${thresholds.contrastMax}:1`, actual: `${Math.ceil(ratio * 100) / 100}:1 (${hex(shown)} on ${hex(background.color)})`, message: `text contrast is ${Math.ceil(ratio * 100) / 100}:1, above the ${thresholds.contrastMax}:1 cap`, fix: FIX.contrastCap });
  };
  const textEffects = (style) => (style.textShadow === "none" ? parseFloat(style.webkitTextStrokeWidth) > 0 ? "the text has a stroke" : null : "the text has a shadow");
  // The element's other pseudo-element shares its stacking context. Out of flow, it paints over this
  // one from a higher layer, or from the same layer later in tree order (::after over ::before).
  const layerOf = (style) => (style.position === "static" ? -0.5 : style.zIndex === "auto" ? 0 : parseFloat(style.zIndex) || 0);
  const pseudoOver = (el, pseudo, style, box) => {
    const otherPseudo = pseudo === "::before" ? "::after" : "::before";
    const other = getComputedStyle(el, otherPseudo);
    if (["none", "normal"].includes(other.content) || other.display === "none" || !["absolute", "fixed"].includes(other.position)) return null;
    if (other.backgroundImage === "none" && !paintsColor(other.backgroundColor)) return null;
    if (layerOf(other) < layerOf(style) || (layerOf(other) === layerOf(style) && otherPseudo === "::before")) return null;
    const area = other.position === "absolute" ? absolutePseudoBox(el, other) : null;
    return area && !intersects(box, area) ? null : `${selectorOf(el)}${otherPseudo} paints over or under the text`;
  };
  // Generated text has no text node. It sits on its pseudo-element's own background when that
  // paints, otherwise on what lies behind its box: the element's box in flow, or the border box of an
  // absolute pseudo-element of a positioned element. A transform or a relative or sticky offset moves
  // the text off that box, and any other placement cannot be located. Paint over a located box
  // changes what the text sits on, whichever background it reads against.
  const pseudoBox = (el, selector, style) => {
    const insets = [style.top, style.right, style.bottom, style.left];
    if (["transform", "translate", "rotate", "scale"].some((property) => style[property] !== "none")) return { reason: `${selector} is transformed` };
    if (style.position === "sticky" && insets.some((value) => value !== "auto")) return { reason: `${selector} is sticky` };
    if (style.position === "relative" && insets.some((value) => value !== "auto" && parseFloat(value) !== 0)) return { reason: `${selector} is relatively positioned` };
    const box = style.position === "absolute" ? absolutePseudoBox(el, style) : style.position === "fixed" ? null : rectOf(el);
    return box && box.right - box.left > 0 && box.bottom - box.top > 0 ? { box } : { reason: `the box of ${selector} cannot be located` };
  };
  const measureGenerated = (el, pseudo, style) => {
    const selector = `${selectorOf(el)}${pseudo}`;
    const color = parseColor(style.webkitTextFillColor || style.color);
    const effects = textEffects(style)
      || (parseFloat(style.opacity) < 1 ? `${selector} is translucent (opacity ${style.opacity})` : null)
      || (style.filter !== "none" || style.backdropFilter !== "none" ? `${selector} applies a filter` : null)
      || (style.mixBlendMode === "normal" ? null : `${selector} blends with mix-blend-mode: ${style.mixBlendMode}`)
      || (style.backgroundClip === "text" || style.webkitBackgroundClip === "text" ? `${selector} paints its background through the text (background-clip: text)` : null);
    const { box, reason: unplaced } = pseudoBox(el, selector, style);
    const image = style.backgroundImage !== "none";
    const insetShadow = /\binset\b/.test(style.boxShadow);
    if (image || insetShadow || paintsColor(style.backgroundColor)) {
      const own = parseColor(style.backgroundColor);
      const reason = image ? `${selector} has a background image or gradient`
        : insetShadow ? `${selector} has an inset shadow`
        : own ? own.a < 1 ? `${selector} has a translucent background (${style.backgroundColor})` : groupEffect(el)
        : `the background color of ${selector} (${style.backgroundColor}) could not be read`;
      // Its own fill holds wherever the text sits, but paint over the text is ruled out only over a
      // located box, so text it cannot place stays indeterminate as well. The element's descendants
      // are weighed only over the box of an absolute pseudo-element; in flow its box is the element's.
      const over = reason || !box ? null : pseudoOver(el, pseudo, style, box);
      return measureContrast(el, selector, color, style, box ? [box] : [], effects, reason || !box || over ? { reason: reason || over || unplaced } : { color: own, provider: el, generated: style.position === "absolute" });
    }
    if (!box) return measureContrast(el, selector, color, style, [], effects, { reason: unplaced });
    measureContrast(el, selector, color, style, [box], effects);
  };

  // ---- the passes that run before or after the full audit, each on its own page state
  // The text color expression the contrast loop reads, so a state is compared like the rest.
  const textColorOf = (el, style) => (el instanceof SVGElement ? style.fill : style.webkitTextFillColor || style.color);
  const transformedBy = (el) => {
    for (let node = el; node && node !== root; node = node.parentElement) {
      const style = styleOf(node);
      if (["transform", "translate", "rotate", "scale"].some((property) => style[property] !== "none")) return node;
    }
    return null;
  };
  // Why content that has boxes paints nothing: opacity 0 on it or an ancestor, visibility, or a
  // transform that moves it off the page, out of its clipping ancestor or down to zero size. Display
  // none is not reported: removing an element is a deliberate change, not a lost end state.
  const hiddenBy = (el, rects) => {
    for (let node = el; node && node !== root; node = node.parentElement) {
      const style = styleOf(node);
      if (style.display !== "contents" && parseFloat(style.opacity) === 0) return { cause: node, reason: `opacity 0 on ${selectorOf(node)}` };
    }
    if (styleOf(el).visibility !== "visible") {
      let cause = el;
      while (cause.parentElement && cause.parentElement !== root && styleOf(cause.parentElement).visibility !== "visible") cause = cause.parentElement;
      return { cause, reason: `visibility: ${styleOf(el).visibility} on ${selectorOf(cause)}` };
    }
    const mover = transformedBy(el);
    const width = Math.max(root.scrollWidth, innerWidth);
    const height = Math.max(root.scrollHeight, innerHeight);
    const { clips } = contextFor(el);
    const gone = rects.every((rect) => {
      if (rect.width < 1 || rect.height < 1) return true;
      if (rect.right + scrollX <= 0 || rect.bottom + scrollY <= 0 || rect.left + scrollX >= width || rect.top + scrollY >= height) return true;
      const painted = clippedRect(rect, clips, el, true);
      return painted.left >= painted.right || painted.top >= painted.bottom;
    });
    if (!gone) return null;
    if (mover) return { cause: mover, reason: `transform ${styleOf(mover).transform === "none" ? "(translate, rotate or scale)" : styleOf(mover).transform} on ${selectorOf(mover)} moves it out of view` };
    const clip = clips.find((item) => item.element !== document.body && item.element !== root);
    return { cause: clip ? clip.element : el, reason: clip ? `it lies outside the clipping area of ${selectorOf(clip.element)}` : "it lies outside the page or has no size" };
  };
  // Content: elements that paint their own text, and media. SVG parts belong to their svg.
  const contentRects = (el) => {
    if (el.parentElement?.closest("svg")) return [];
    const boxes = [...el.getClientRects()];
    if (!boxes.length) return [];
    if (REPLACED.has(el.localName)) return boxes;
    const rects = [];
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      rects.push(...range.getClientRects());
    }
    return rects;
  };
  const ESSENTIAL_MOTION = pass.stillMoving?.essential;
  const FADES = new Set(pass.stillMoving?.fades || []);
  if (pass.kind === "reduced-motion") {
    const hidden = [];
    for (const el of everything) {
      if (decorative(el) || concealed(el)) continue;
      const rects = contentRects(el);
      if (!rects.length) continue;
      const why = hiddenBy(el, rects);
      if (why) hidden.push({ selector: selectorOf(el), cause: selectorOf(why.cause), reason: why.reason });
    }
    const moving = [];
    let animations = 0;
    for (const animation of document.getAnimations()) {
      const effect = animation.effect;
      const target = effect?.target;
      if (animation.playState !== "running" || !(target instanceof Element) || !visible(target)) continue;
      animations += 1;
      // Essential motion (WCAG 2.3.3): a spinner, progress bar or skeleton that says it reports a
      // loading state. An auto-advancing carousel says no such thing and is still judged.
      if (target.closest(ESSENTIAL_MOTION)) continue;
      const transition = typeof CSSTransition !== "undefined" && animation instanceof CSSTransition;
      const css = typeof CSSAnimation !== "undefined" && animation instanceof CSSAnimation;
      const properties = transition ? [animation.transitionProperty] : [...new Set(effect.getKeyframes().flatMap((frame) => Object.keys(frame))
        .filter((key) => !["offset", "computedOffset", "easing", "composite"].includes(key))
        .map((key) => (key.startsWith("--") ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`))))];
      const moves = properties.filter((property) => !FADES.has(property));
      if (!moves.length) continue;
      const timing = effect.getComputedTiming();
      const name = transition ? `transition of ${animation.transitionProperty}` : css ? `animation ${animation.animationName}` : `script animation ${animation.id || "(no id)"}`;
      const duration = timing.endTime === Infinity ? "in an infinite loop" : `for ${Math.round(timing.endTime - timing.localTime)}ms more`;
      if (moving.length < MAX_ITEMS) moving.push({ selector: `${selectorOf(target)}${effect.pseudoElement || ""}`, actual: `${name} still moves ${moves.join(", ")} ${duration}, ${pass.stillMoving.settleMs}ms after load` });
    }
    return { viewport, contractErrors: [], hidden, moving, animations };
  }
  if (pass.kind === "rest" || pass.kind === "state") {
    const stateCheck = checks["audit.state-contrast"];
    const controlsInState = elements.filter((el) => el.matches(CONTROL) && !el.closest(':disabled, [aria-disabled="true"]'));
    const texts = [...new Set(controlsInState.flatMap((control) => elements.filter((el) => control.contains(el) && !decorative(el) && textRectsOf(el).length)))];
    // Colors only: the text color and the background colors of the text and every ancestor. A
    // state that only lifts, scales, filters or fades a control leaves this key as it was.
    const textKey = (el) => {
      const backgrounds = [];
      for (let node = el; node; node = node.parentElement) backgrounds.push(styleOf(node).backgroundColor);
      return `${textColorOf(el, styleOf(el))}|${backgrounds.join("|")}`;
    };
    const SIDES = ["Top", "Right", "Bottom", "Left"];
    const focusStyle = (el) => {
      const style = styleOf(el);
      return {
        outline: [style.outlineStyle, style.outlineWidth, style.outlineColor, style.outlineOffset].join(" "),
        outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, outlineColor: style.outlineColor, outlineOffset: style.outlineOffset,
        boxShadow: style.boxShadow,
        borders: SIDES.map((side) => ({ style: style[`border${side}Style`], width: style[`border${side}Width`], color: style[`border${side}Color`] })),
        background: style.backgroundColor,
      };
    };
    if (pass.kind === "rest") {
      return {
        viewport, contractErrors: [],
        controls: Object.fromEntries(controlsInState.map((control) => [selectorOf(control), focusStyle(control)])),
        texts: Object.fromEntries(texts.map((el) => [selectorOf(el), textKey(el)])),
      };
    }
    const rest = pass.rest;
    const when = ` in :${pass.state}`;
    // Text the state leaves as it was is the resting audit's to judge; it is counted, not re-reported.
    for (const el of texts) {
      const selector = selectorOf(el);
      if (rest.texts[selector] === textKey(el)) {
        stateCheck.checked += 1;
        continue;
      }
      const style = styleOf(el);
      measureContrast(el, selector, parseColor(textColorOf(el, style)), style, textRectsOf(el), textEffects(style), null, { code: "audit.state-contrast", when, fix: FIX.stateContrast, soft: true });
    }
    if (pass.state === "focus-visible") {
      const need = thresholds.contrastFocus;
      const expected = `a :focus-visible indicator (outline, ring, border or background change) at least ${need}:1 against what it sits on`;
      const shadowLayers = (value) => (value === "none" ? [] : value.split(/,(?![^(]*\))/).map((layer) => layer.trim()));
      for (const control of controlsInState) {
        if (control.tabIndex < 0) continue;
        stateCheck.checked += 1;
        const before = rest.controls[selectorOf(control)] || null;
        const now = focusStyle(control);
        const box = rectOf(control);
        const behind = (extent) => {
          const ring = { left: box.left - extent, top: box.top - extent, right: box.right + extent, bottom: box.bottom + extent };
          return control.parentElement ? resolveBackground(control.parentElement, [ring]) : { reason: "the control has no parent element" };
        };
        const own = () => resolveBackground(control, [box]);
        const results = [];
        const against = (kind, value, background) => {
          const color = parseColor(value);
          if (!color) return results.push({ kind, reason: `its ${kind} color (${value}) could not be read` });
          if (color.a === 0) return null;
          if (!background.color) return results.push({ kind, reason: background.reason });
          const shown = color.a < 1 ? { r: color.r * color.a + background.color.r * (1 - color.a), g: color.g * color.a + background.color.g * (1 - color.a), b: color.b * color.a + background.color.b * (1 - color.a), a: 1 } : color;
          return results.push({ kind, ratio: contrastRatio(shown, background.color), detail: `${hex(shown)} on ${hex(background.color)}` });
        };
        if (now.outlineStyle !== "none" && parseFloat(now.outlineWidth) > 0 && now.outline !== before?.outline) {
          // The browser's own ring (outline-style: auto) is drawn in two tones so it shows on any background.
          if (now.outlineStyle === "auto") results.push({ kind: "outline", ratio: Infinity, detail: "the browser focus ring (outline-style: auto)" });
          else {
            const reach = parseFloat(now.outlineOffset) + parseFloat(now.outlineWidth);
            against("outline", now.outlineColor, reach <= 0 ? own() : behind(reach));
          }
        }
        const restLayers = shadowLayers(before?.boxShadow ?? "none");
        for (const layer of shadowLayers(now.boxShadow)) {
          if (restLayers.includes(layer)) continue;
          const color = layer.match(/[a-z-]+\([^)]*\)|#[\da-f]{3,8}\b/i)?.[0];
          const [x = 0, y = 0, blur = 0, spread = 0] = (layer.replace(color || "", "").match(/-?[\d.]+px/g) || []).map(parseFloat);
          const reach = Math.max(Math.abs(x), Math.abs(y), Math.max(0, blur) + Math.max(0, spread));
          if (!color || reach < 1) continue;
          against("ring (box-shadow)", color, /\binset\b/.test(layer) ? own() : behind(reach));
        }
        now.borders.forEach((border, index) => {
          const was = before?.borders[index];
          if (["none", "hidden"].includes(border.style) || !(parseFloat(border.width) > 0) || (was && was.color === border.color && was.width === border.width && was.style === border.style)) return;
          against("border", border.color, behind(0));
        });
        if (before && now.background !== before.background) {
          const was = parseColor(before.background);
          const is = parseColor(now.background);
          if (!was || !is || was.a < 1 || is.a < 1) results.push({ kind: "background change", reason: `the background changes between translucent or unreadable colors (${before.background} to ${now.background})` });
          else results.push({ kind: "background change", ratio: contrastRatio(is, was), detail: `${hex(is)} against the resting ${hex(was)}` });
        }
        const measured = results.filter((result) => typeof result.ratio === "number");
        if (measured.some((result) => result.ratio >= need)) continue;
        const unsure = results.filter((result) => result.reason);
        if (!results.length) failed("audit.state-contrast", control, { expected, actual: "no outline, ring, border or background change in :focus-visible", message: "the control shows no visible focus indicator", fix: FIX.focusMissing });
        else if (unsure.length) notMeasured("audit.state-contrast", control, `focus indicator not measurable: ${unsure.map((result) => `${result.kind}: ${result.reason}`).join("; ")}`);
        else {
          const best = measured.reduce((a, b) => (b.ratio > a.ratio ? b : a));
          failed("audit.state-contrast", control, { expected, actual: `${best.kind} ${Math.floor(best.ratio * 100) / 100}:1 (${best.detail})`, message: `the focus indicator reaches ${Math.floor(best.ratio * 100) / 100}:1, below ${need}:1`, fix: FIX.focusContrast });
        }
      }
    }
    return stateCheck;
  }
  for (const el of elements) {
    if (decorative(el) || el.closest(':disabled, [aria-disabled="true"]')) continue;
    const style = styleOf(el);
    const rects = textRectsOf(el);
    if (rects.length) {
      const svg = el instanceof SVGElement;
      const effects = textEffects(style) || (svg && style.stroke !== "none" ? "the SVG text has a stroke" : null);
      measureContrast(el, selectorOf(el), parseColor(svg ? style.fill : style.webkitTextFillColor || style.color), style, rects, effects);
    } else if (textField(el) && fieldText(el).trim()) {
      measureContrast(el, selectorOf(el), parseColor(style.webkitTextFillColor || style.color), style, [rectOf(el)], textEffects(style));
    }
    if (el.matches("input:placeholder-shown, textarea:placeholder-shown")) {
      const placeholder = getComputedStyle(el, "::placeholder");
      const color = parseColor(placeholder.color);
      if (color) color.a *= parseFloat(placeholder.opacity);
      measureContrast(el, `${selectorOf(el)}::placeholder`, color, placeholder, [rectOf(el)], textEffects(placeholder));
    }
    for (const { pseudo, style: generated } of generatedText(el)) measureGenerated(el, pseudo, generated);
  }

  const rootBackground = checks["audit.root-background"];
  rootBackground.checked = 1;
  const rootColor = parseColor(htmlStyle.backgroundColor);
  if (!rootColor || rootColor.a < 1) failed("audit.root-background", root, { expected: "an opaque background color on html", actual: htmlStyle.backgroundColor, message: "the page background is not an opaque color set on html", fix: FIX.rootBackground });

  // ---- bounds, clipping and declared content boxes
  const bounds = checks["audit.viewport-bounds"];
  const clipping = checks["audit.content-clipping"];
  const contentOverflow = checks["audit.content-overflow"];
  contentOverflow.declared = declare.contentBoxes.length > 0;
  for (const selector of declare.contentBoxes) if (!matchesSome(selector)) noMatch("audit.content-overflow", selector, "declare.contentBoxes");
  const contentBoxes = declare.contentBoxes.join(", ");
  const viewportBox = { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight };
  const escapedElements = new Set();
  let widest = null;
  for (const el of elements.filter((node) => node instanceof HTMLElement || node.localName === "svg")) {
    const context = contextFor(el);
    const rects = textRectsOf(el);
    bounds.checked += 1;
    const escaped = new Map();
    for (const [rect, scrollX, scrollY, isText] of [[rectOf(el), context.boxScrollX, context.boxScrollY, false], ...rects.map((rect) => [rect, context.textScrollX, context.textScrollY, true])]) {
      const painted = clippedRect(rect, context.clips, el, isText);
      if (painted.left >= painted.right || painted.top >= painted.bottom) continue;
      for (const [edge, distance] of outside(viewportBox, painted, !scrollX, context.overlay && !scrollY)) escaped.set(edge, Math.max(escaped.get(edge) ?? 0, -distance));
    }
    if (escaped.size) {
      if ((escaped.get("right") ?? 0) > (widest?.amount ?? 0)) widest = { el, amount: escaped.get("right") };
      // Report the outermost escaping box: its descendants escape with it.
      let ancestor = el.parentElement;
      while (ancestor && !escapedElements.has(ancestor)) ancestor = ancestor.parentElement;
      escapedElements.add(el);
      if (!ancestor) failed("audit.viewport-bounds", el, { expected: "inside the viewport horizontally (fixed elements and open dialogs also vertically)", actual: describeEdges(escaped, "overflow"), message: "the element extends outside the viewport", fix: FIX.viewportBounds });
    }
    if (decorative(el) || !rects.length) continue;
    const container = contentOverflow.declared ? el.closest(contentBoxes) : null;
    const contract = container && visible(container) ? clientBounds(container) : null;
    if (contract) {
      contentOverflow.checked += 1;
      const box = { element: container, bounds: contract };
      const checkX = !(context.ancestors.includes(container) && scrolls(container, "X")) && !scrollsWithin(context.ancestors, box, "X");
      const checkY = !(context.ancestors.includes(container) && scrolls(container, "Y")) && !scrollsWithin(context.ancestors, box, "Y");
      const overflow = new Map();
      for (const rect of rects) {
        const painted = clippedRect(rect, context.clips, el, true);
        if (painted.left >= painted.right || painted.top >= painted.bottom) continue;
        for (const [edge, distance] of outside(contract, painted, checkX, checkY)) overflow.set(edge, Math.max(overflow.get(edge) ?? 0, -distance));
      }
      if (overflow.size) failed("audit.content-overflow", el, { expected: "text inside its declared content box", actual: describeEdges(overflow, "text overflow"), message: "text escapes its declared content box", fix: FIX.contentOverflow, related: container });
    }
    if (context.clips.length) {
      clipping.checked += 1;
      for (const clip of context.clips) {
        const cut = new Map();
        for (const rect of rects) for (const [edge, distance] of outside(clip.bounds, rect, clip.x && !scrollsWithin(context.ancestors, clip, "X"), clip.y && !scrollsWithin(context.ancestors, clip, "Y"))) cut.set(edge, Math.max(cut.get(edge) ?? 0, -distance));
        if (cut.size) {
          failed("audit.content-clipping", el, { expected: "text lines inside the clipping area", actual: describeEdges(cut, "text clipped"), message: "text is cut off by an overflow: hidden or clip container", fix: FIX.clipping, related: clip.element });
          break;
        }
      }
    }
  }

  const horizontal = checks["audit.horizontal-overflow"];
  horizontal.checked = 1;
  const overflowPx = Math.max(root.scrollWidth, document.body?.scrollWidth ?? 0) - root.clientWidth;
  if (overflowPx > tolerance.boundsPx) failed("audit.horizontal-overflow", root, { expected: `no page-level horizontal overflow (within ${tolerance.boundsPx}px)`, actual: `${round2(overflowPx)}px wider than the ${root.clientWidth}px viewport`, message: "the page scrolls sideways", fix: FIX.horizontalOverflow, ...(widest ? { related: widest.el } : {}) });

  // ---- targets and control spacing
  // Sentence text is painted, visible text on the link's line run: in the link's own inline
  // formatting context, outside other controls, with no line break or in-flow block box between it
  // and the link. Hidden and invisible text holds none of it. Text in a transparent color paints only
  // through a stroke, a shadow, or a background clipped to text on its element or an ancestor that
  // no background painted in between covers. Text hidden only from assistive technology is still
  // painted on the line, so it counts.
  const paintsText = (el) => {
    const style = styleOf(el);
    if (paintsColor(style.webkitTextFillColor || style.color)) return true;
    if (style.textShadow !== "none" && (style.textShadow.match(/[a-z-]+\([^)]*\)/gi) ?? [style.textShadow]).some((color) => paintsColor(color))) return true;
    if (parseFloat(style.webkitTextStrokeWidth) > 0 && paintsColor(style.webkitTextStrokeColor)) return true;
    for (let node = el; node; node = node.parentElement) {
      const own = styleOf(node);
      if (own.backgroundImage !== "none" || paintsColor(own.backgroundColor)) return own.backgroundClip === "text" || own.webkitBackgroundClip === "text";
    }
    return false;
  };
  // A <br>, or a block box in flow, ends the line run before it.
  const breaksLine = (node) => {
    const style = styleOf(node);
    if (style.display === "none") return false;
    return node.localName === "br" || (!/^(inline|contents|ruby)/.test(style.display) && !["absolute", "fixed"].includes(style.position) && style.float === "none");
  };
  const sentenceText = (el) => {
    let block = el.parentElement;
    while (block && /^(inline|contents)$/.test(styleOf(block).display)) block = block.parentElement;
    if (!block) return false;
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.nodeType === Node.TEXT_NODE || breaksLine(node) ? NodeFilter.FILTER_ACCEPT : /^(inline|contents)$/.test(styleOf(node).display) ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_REJECT),
    });
    let found = false;
    let boundary = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (boundary?.contains(node)) continue;
      if (node.nodeType !== Node.TEXT_NODE) {
        if (el.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) break;
        boundary = node;
        found = false;
        continue;
      }
      if (!/[\p{L}\p{N}]/u.test(node.textContent) || !visible(node.parentElement) || !paintsText(node.parentElement)) continue;
      const owner = node.parentElement?.closest(CONTROL);
      if (owner && owner !== block && block.contains(owner)) continue;
      found = true;
    }
    return found;
  };
  // WCAG 2.2 2.5.8: a link inside a sentence is constrained by the line height of the text around it.
  const inlineTextLink = (el) => el.matches('a[href], [role="link"]') && styleOf(el).display === "inline" && sentenceText(el);
  const controls = elements.filter((el) => el.matches(CONTROL) && !inlineTextLink(el));
  // An absolutely positioned pseudo-element of a positioned control is part of its hit area: the box
  // target-size measures and the one control spacing keeps apart.
  const hitArea = (el) => {
    const box = rectOf(el);
    const area = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
    for (const pseudo of ["::before", "::after"]) {
      const style = getComputedStyle(el, pseudo);
      if (["none", "normal"].includes(style.content) || style.display === "none" || style.pointerEvents === "none") continue;
      const extent = absolutePseudoBox(el, style);
      if (!extent) continue;
      area.left = Math.min(area.left, extent.left);
      area.top = Math.min(area.top, extent.top);
      area.right = Math.max(area.right, extent.right);
      area.bottom = Math.max(area.bottom, extent.bottom);
    }
    return { ...area, width: area.right - area.left, height: area.bottom - area.top };
  };
  const targetSize = checks["audit.target-size"];
  for (const el of controls) {
    targetSize.checked += 1;
    const { width, height } = hitArea(el);
    const minimum = thresholds.minTargetPx;
    if (width + EPSILON < minimum || height + EPSILON < minimum) failed("audit.target-size", el, { expected: `at least ${minimum} x ${minimum}px`, actual: `${round2(width)} x ${round2(height)}px`, message: `the control's target is ${round2(width)} x ${round2(height)}px, smaller than ${minimum}px`, fix: FIX.target });
  }
  // One spacing primitive for control groups and declared stacks (lintapple checkGap). Distances are
  // edge to edge, along the diagonal when two boxes share neither axis, so near corners still count.
  const checkGap = (code, list, minimum, fix, noun, boxOf = rectOf) => {
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = boxOf(list[i]);
        const b = boxOf(list[j]);
        const xOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const yOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        const distance = yOverlap > 0 ? Math.max(a.left - b.right, b.left - a.right) : xOverlap > 0 ? Math.max(a.top - b.bottom, b.top - a.bottom) : Math.hypot(xOverlap, yOverlap);
        if (distance + EPSILON < minimum) failed(code, list[i], { expected: `at least ${minimum}px from ${selectorOf(list[j])}`, actual: distance < 0 ? `overlapping it by ${round2(-distance)}px` : `${round2(distance)}px from it`, message: `two ${noun} are ${distance < 0 ? "overlapping" : `${round2(distance)}px apart`}, closer than ${minimum}px`, fix, related: list[j] });
      }
    }
  };
  const controlGap = checks["audit.control-gap"];
  // The items of a declared hover list keep their visible gap apart, not their hit areas: a ::before that
  // hands the gap to the next item is the fix audit.dead-zone asks for (Haz, H-04), and the visible gap is
  // what tells the targets apart. Their target size still counts the pseudo-element.
  const hoverItems = new Set(declare.hoverLists.flatMap((entry) => [...document.querySelectorAll(entry.list)].flatMap((list) => [...list.querySelectorAll(entry.items)])));
  const spacingBox = (el) => (hoverItems.has(el) ? rectOf(el) : hitArea(el));
  const groups = new Map();
  for (const el of controls) {
    if (!el.parentElement) continue;
    groups.set(el.parentElement, [...(groups.get(el.parentElement) || []), el]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    controlGap.checked += group.length;
    checkGap("audit.control-gap", group, thresholds.minControlGapPx, FIX.controlGap, "controls", spacingBox);
  }

  const controlInset = checks["audit.control-inset"];
  controlInset.declared = declare.controlContainers.length > 0;
  if (controlInset.declared) {
    for (const selector of declare.controlContainers) if (!matchesSome(selector)) noMatch("audit.control-inset", selector, "declare.controlContainers");
    const containers = declare.controlContainers.join(", ");
    for (const el of controls) {
      const container = el.parentElement?.closest(containers);
      if (!container || !visible(container)) continue;
      const inner = clientBounds(container);
      if (!inner) continue;
      controlInset.checked += 1;
      const short = Object.entries(edgeInsets(inner, rectOf(el))).filter(([, distance]) => distance + EPSILON < thresholds.minControlInsetPx);
      if (short.length) failed("audit.control-inset", el, { expected: `at least ${thresholds.minControlInsetPx}px from each inner edge of its container`, actual: short.map(([edge, distance]) => `${edge} inset ${round2(distance)}px`).join(", "), message: "a control sits too close to the edge of its container", fix: FIX.controlInset, related: container });
    }
  }

  // ---- declared layout: stacks, alignment groups and concentric radii
  const inFlow = (el) => visible(el) && hasBox(el) && !/^(absolute|fixed)$/.test(styleOf(el).position);
  const layoutGap = checks["audit.layout-gap"];
  layoutGap.declared = declare.stacks.length > 0;
  const stacks = new Set();
  for (const selector of declare.stacks) {
    const matches = [...document.querySelectorAll(selector)];
    if (!matches.length) noMatch("audit.layout-gap", selector, "declare.stacks");
    for (const el of matches) if (hasVisibleContent(el)) stacks.add(el);
  }
  for (const stack of stacks) {
    const children = [...stack.children].filter(inFlow);
    if (children.length < 2) continue;
    layoutGap.checked += children.length;
    checkGap("audit.layout-gap", children, thresholds.minLayoutGapPx, FIX.layoutGap, "stacked items");
  }

  const alignment = checks["audit.layout-alignment"];
  alignment.declared = declare.alignGroups.length > 0;
  for (const group of declare.alignGroups) {
    const containers = [...document.querySelectorAll(group.selector)];
    if (!containers.length) { noMatch("audit.layout-alignment", group.selector, "declare.alignGroups selector"); continue; }
    if (!matchesSome(group.items)) { noMatch("audit.layout-alignment", group.items, "declare.alignGroups items"); continue; }
    for (const container of containers) {
      if (!hasVisibleContent(container)) continue;
      const items = [...container.querySelectorAll(group.items)].filter((item) => item.parentElement?.closest(group.selector) === container);
      if (items.length < 2) {
        failed("audit.layout-alignment", container, { expected: `at least two items matching ${group.items}`, actual: `${items.length} matching item${items.length === 1 ? "" : "s"}`, message: "an alignment group needs at least two items", fix: "Point items at two or more elements inside the group, or remove the declaration." });
        continue;
      }
      const targets = items.filter((item) => visible(item) && hasBox(item));
      if (targets.length < 2) continue;
      alignment.checked += targets.length;
      const rtl = styleOf(container).direction === "rtl";
      // measure "text": the edge of the item's rendered text, not of its box (a hover box pulled out with
      // a negative margin keeps its text on the column, Haz H-22).
      const textBounds = (item) => {
        const rects = [];
        const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.data.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          rects.push(...[...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0));
        }
        return rects.length ? { left: Math.min(...rects.map((rect) => rect.left)), right: Math.max(...rects.map((rect) => rect.right)) } : null;
      };
      const position = (item) => {
        const rect = group.measure === "text" ? textBounds(item) || rectOf(item) : rectOf(item);
        return group.edge === "center" ? (rect.left + rect.right) / 2 : rect[(group.edge === "start") === rtl ? "right" : "left"];
      };
      const reference = targets[0];
      for (const item of targets.slice(1)) {
        const distance = Math.abs(position(item) - position(reference));
        const what = group.measure === "text" ? "text's" : "";
        if (distance > tolerance.alignmentPx) failed("audit.layout-alignment", item, { expected: `its ${what ? `${what} ` : ""}${group.edge} edge within ${tolerance.alignmentPx}px of ${selectorOf(reference)}`, actual: `${round2(distance)}px off`, message: `an item${what ? "'s text" : ""} is ${round2(distance)}px off the group's ${group.edge} edge`, fix: FIX.alignment, related: reference });
      }
    }
  }

  const radius = checks["audit.nested-radius"];
  radius.declared = declare.radiusPairs.length > 0;
  const CORNERS = ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"];
  for (const pair of declare.radiusPairs) {
    const outers = [...document.querySelectorAll(pair.outer)];
    if (!outers.length) { noMatch("audit.nested-radius", pair.outer, "declare.radiusPairs outer"); continue; }
    if (!matchesSome(pair.inner)) { noMatch("audit.nested-radius", pair.inner, "declare.radiusPairs inner"); continue; }
    for (const outer of outers) {
      if (!visible(outer)) continue;
      const inners = [...outer.querySelectorAll(pair.inner)].filter((inner) => inner.parentElement?.closest(pair.outer) === outer && visible(inner));
      if (!inners.length) {
        failed("audit.nested-radius", outer, { expected: `a visible inner surface matching ${pair.inner}`, actual: "no visible inner surface", message: "a declared outer surface has no visible inner surface", fix: "Point inner at the nested surface, or remove the radius pair." });
        continue;
      }
      for (const inner of inners) {
        radius.checked += 1;
        const insets = Object.values(edgeInsets(rectOf(outer), rectOf(inner)));
        const outerValues = CORNERS.map((key) => styleOf(outer)[key]);
        const innerValues = CORNERS.map((key) => styleOf(inner)[key]);
        const outerScale = scaleFor(outer);
        const innerScale = scaleFor(inner);
        const uneven = [outerScale, innerScale].some((value) => !Number.isFinite(value.x) || !Number.isFinite(value.y) || Math.abs(value.x - value.y) > 0.01)
          || insets.some((inset) => inset < 0 || Math.abs(inset - insets[0]) > tolerance.radiusPx)
          || [...outerValues, ...innerValues].some((value) => !/^\d+(?:\.\d+)?px$/.test(value))
          || new Set(outerValues).size !== 1 || new Set(innerValues).size !== 1;
        if (uneven) {
          unresolved("audit.nested-radius", inner, { expected: "equal insets and one pixel radius per surface", actual: `insets ${insets.map(round2).join("/")}px, outer radius ${outerValues.join(" ")}, inner radius ${innerValues.join(" ")}`, message: "the nested radius cannot be judged: the surfaces are not evenly inset or their corners differ", fix: FIX.radiusUnresolved, related: outer });
          continue;
        }
        // nestedRadius of room-model, in viewport pixels; the inset includes the outer border.
        const outerPx = parseFloat(outerValues[0]) * outerScale.x;
        const inset = insets[0];
        const concentric = inset <= outerPx / 2;
        if (!concentric && pair.own === null) {
          unresolved("audit.nested-radius", inner, { expected: "the inner surface's own radius, declared as own", actual: `a ${round2(inset)}px inset, more than half the ${outerValues[0]} outer radius`, message: "past half the outer radius the nested corner depends on the inner surface's own radius, which is not declared", fix: FIX.radiusOwn, related: outer });
          continue;
        }
        const ownPx = concentric ? 0 : pair.own * innerScale.x;
        const ramp = outerPx === 0 ? 1 : Math.min(1, Math.max(0, (inset - outerPx / 2) / (1.5 * outerPx)));
        const expected = concentric ? Math.max(0, outerPx - inset) : Math.max(outerPx - inset, Math.min(outerPx / 2, ownPx), ownPx * ramp);
        const basis = concentric ? `outer ${outerValues[0]} minus the ${round2(inset)}px inset` : `a ${round2(inset)}px inset past half the outer ${outerValues[0]}, own radius ${pair.own}px`;
        const actual = parseFloat(innerValues[0]) * innerScale.x;
        if (Math.abs(actual - expected) > tolerance.radiusPx) failed("audit.nested-radius", inner, { expected: `${round2(expected / innerScale.x)}px inner radius (${basis})`, actual: innerValues[0], message: concentric ? "the inner radius is not concentric with the outer radius" : "the inner radius does not follow the nested radius past half the outer radius", fix: FIX.radius, related: outer });
      }
    }
  }

  // ---- reading: declared running text, and the heading outline
  const lineLength = checks["audit.line-length"];
  const lineHeight = checks["audit.line-height"];
  lineLength.declared = declare.bodyText.length > 0;
  lineHeight.declared = lineLength.declared;
  const bodyText = new Set();
  for (const selector of declare.bodyText) {
    const matches = [...document.querySelectorAll(selector)];
    if (!matches.length) {
      noMatch("audit.line-length", selector, "declare.bodyText");
      noMatch("audit.line-height", selector, "declare.bodyText");
    }
    for (const el of matches) if (visible(el) && !decorative(el)) bodyText.add(el);
  }
  if (bodyText.size) {
    // 1ch is the advance of "0" in the block's own font; "normal" leading is the line box the font
    // itself sets, measured on two lines.
    const probe = document.createElement("span");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;white-space:pre;display:inline-block;margin:0;padding:0;border:0;letter-spacing:normal;pointer-events:none";
    (document.body || root).appendChild(probe);
    try {
      for (const el of bodyText) {
        const lines = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent.trim() || !node.parentElement || !visible(node.parentElement) || decorative(node.parentElement)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects()) {
            if (rect.width <= 0 || rect.height <= 0) continue;
            const line = lines.find((item) => Math.min(item.bottom, rect.bottom) - Math.max(item.top, rect.top) > Math.min(item.bottom - item.top, rect.height) / 2);
            if (line) Object.assign(line, { left: Math.min(line.left, rect.left), right: Math.max(line.right, rect.right), top: Math.min(line.top, rect.top), bottom: Math.max(line.bottom, rect.bottom) });
            else lines.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
          }
        }
        if (!lines.length) continue;
        const style = styleOf(el);
        for (const property of FONT_PROPERTIES) probe.style.setProperty(property, style.getPropertyValue(property));
        probe.style.lineHeight = "normal";
        probe.textContent = "0000000000";
        const ch = probe.getBoundingClientRect().width / 10;
        probe.textContent = "0\n0";
        const normal = probe.getBoundingClientRect().height / 2;
        const fontPx = parseFloat(style.fontSize);
        lineLength.checked += 1;
        const widest = Math.max(...lines.map((line) => line.right - line.left));
        const measure = ch > 0 ? widest / ch : 0;
        if (measure > thresholds.maxLineCh + tolerance.lineCh) failed("audit.line-length", el, { expected: `lines of at most ${thresholds.maxLineCh}ch`, actual: `${round2(measure)}ch (${round2(widest)}px at ${round2(ch)}px per ch)`, message: `running text sets lines of ${Math.round(measure)} characters, longer than ${thresholds.maxLineCh}ch`, fix: FIX.lineLength });
        lineHeight.checked += 1;
        const leading = (style.lineHeight === "normal" ? normal : parseFloat(style.lineHeight)) / fontPx;
        if (leading < thresholds.minLineHeight - tolerance.lineHeight) failed("audit.line-height", el, { expected: `line-height of at least ${thresholds.minLineHeight}`, actual: `${round2(leading)} (${style.lineHeight} on ${round2(fontPx)}px text)`, message: `running text is set at line-height ${round2(leading)}, tighter than ${thresholds.minLineHeight}`, fix: FIX.lineHeight });
      }
    } finally {
      probe.remove();
    }
  }

  // Every heading assistive technology reads counts, screen-reader-only ones too; a heading may go
  // back up any number of levels but down only one.
  const headingLevels = checks["audit.heading-levels"];
  let previous = null;
  for (const el of document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')) {
    if (el.closest('[aria-hidden="true"], [inert]') || !el.checkVisibility({ checkVisibilityCSS: true })) continue;
    const declared = parseInt(el.getAttribute("aria-level"), 10);
    const level = declared >= 1 ? declared : /^h[1-6]$/.test(el.localName) ? Number(el.localName[1]) : 2;
    headingLevels.checked += 1;
    if (previous && level > previous.level + 1) failed("audit.heading-levels", el, { expected: `level ${previous.level + 1} or less after the level ${previous.level} heading ${selectorOf(previous.el)}`, actual: `level ${level}`, message: `the heading outline skips from level ${previous.level} to level ${level}`, fix: FIX.headingLevel, related: previous.el });
    previous = { el, level };
  }

  // ---- page metadata: the rendered head. Reads attributes only; it makes no request, so icon files,
  // card images and manifests are not fetched.
  const pageMetadata = checks["audit.page-metadata"];
  const shareCard = checks["audit.share-card"];
  {
    const meta = (name) => [...document.querySelectorAll("meta")].filter((tag) => (tag.getAttribute("name") || "").toLowerCase() === name || (tag.getAttribute("property") || "").toLowerCase() === name);
    const links = (rel) => [...document.querySelectorAll("link[rel]")].filter((tag) => tag.getAttribute("rel").toLowerCase().split(/\s+/).includes(rel));
    const text = (value) => (value || "").trim();
    const absolute = (value) => { try { const parsed = new URL(value); return /^https?:$/.test(parsed.protocol) && Boolean(parsed.hostname); } catch { return false; } };
    const normalise = (value) => { try { return new URL(value).href; } catch { return value; } };
    // An SVG <title> is an accessible name, not the page title: only HTML-namespace titles count.
    const titles = [...document.querySelectorAll("title")].filter((title) => title.namespaceURI === "http://www.w3.org/1999/xhtml");
    pageMetadata.checked += 1;
    if (titles.length === 0 || !text(titles[0].textContent)) failed("audit.page-metadata", titles[0] || document.head, { selector: titles[0] ? undefined : "head", expected: "one <title> with text", actual: titles.length ? "an empty <title>" : "no <title>", message: titles.length ? "the page title is empty" : "the page has no title", fix: FIX.metaTitle });
    else if (titles.length > 1) failed("audit.page-metadata", titles[1], { expected: "one <title>", actual: titles.map((title) => JSON.stringify(text(title.textContent))).join(", "), message: `the page has ${titles.length} titles`, fix: FIX.metaTitle });
    const once = (what, tags, fix) => {
      pageMetadata.checked += 1;
      if (tags.length > 1) failed("audit.page-metadata", tags[1], { expected: `one ${what}`, actual: tags.map((tag) => JSON.stringify(tag.getAttribute("content") ?? tag.getAttribute("href") ?? "")).join(", "), message: `the head has ${tags.length} ${what} tags`, fix });
    };
    const descriptions = meta("description").filter((tag) => (tag.getAttribute("name") || "").toLowerCase() === "description");
    const canonicals = links("canonical");
    once("meta description", descriptions, FIX.metaDuplicate);
    once("canonical link", canonicals, FIX.metaDuplicate);
    once("meta robots", meta("robots"), FIX.metaDuplicate);
    for (const tag of descriptions.slice(0, 1)) {
      pageMetadata.checked += 1;
      const content = tag.getAttribute("content") || "";
      if (!text(content)) failed("audit.page-metadata", tag, { expected: "a description with text", actual: "an empty description", message: "the meta description is empty", fix: FIX.metaPlain });
      else if (/[<>]/.test(content)) failed("audit.page-metadata", tag, { expected: "plain text", actual: JSON.stringify(content.slice(0, 80)), message: "the meta description holds markup", fix: FIX.metaPlain });
    }
    for (const tag of canonicals.slice(0, 1)) {
      pageMetadata.checked += 1;
      if (!text(tag.getAttribute("href"))) failed("audit.page-metadata", tag, { expected: "a canonical href", actual: "an empty href", message: "the canonical link has no URL", fix: FIX.metaCanonical });
    }
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      pageMetadata.checked += 1;
      try { JSON.parse(script.textContent); } catch (parseError) { failed("audit.page-metadata", script, { expected: "JSON-LD that parses", actual: String(parseError.message).slice(0, 120), message: "a JSON-LD script is not valid JSON", fix: FIX.metaJsonLd }); }
    }
    pageMetadata.checked += 1;
    if (!links("icon").some((tag) => text(tag.getAttribute("href")))) failed("audit.page-metadata", document.head, { selector: "head", expected: "a link rel=icon with an href", actual: "no icon link", message: "the head has no favicon link", fix: FIX.metaIcon });

    shareCard.declared = declare.metadata !== null && declare.metadata.shareable === true;
    if (shareCard.declared) {
      const field = (what, name, tags) => {
        shareCard.checked += 1;
        const value = text(tags[0] && (tags[0].getAttribute("content") ?? tags[0].getAttribute("href")));
        if (!value) failed("audit.share-card", tags[0] || document.head, { selector: tags[0] ? undefined : "head", expected: `${what} with a value`, actual: tags[0] ? `an empty ${what}` : `no ${what}`, message: `a shared page has no ${what}`, fix: FIX.shareField });
        else if (tags.length > 1) failed("audit.share-card", tags[1], { expected: `one ${what}`, actual: tags.map((tag) => JSON.stringify(tag.getAttribute("content") ?? tag.getAttribute("href") ?? "")).join(", "), message: `the head has ${tags.length} ${what} tags`, fix: FIX.metaDuplicate });
        return value;
      };
      field("meta description", "description", meta("description").filter((tag) => (tag.getAttribute("name") || "").toLowerCase() === "description"));
      const canonical = field("canonical link", "canonical", links("canonical"));
      for (const name of ["og:title", "og:description", "og:type"]) field(name, name, meta(name));
      const image = field("og:image", "og:image", meta("og:image"));
      const url = field("og:url", "og:url", meta("og:url"));
      field("twitter:card", "twitter:card", meta("twitter:card"));
      field("apple-touch-icon link", "apple-touch-icon", links("apple-touch-icon"));
      for (const [what, value, tag] of [["canonical link", canonical, links("canonical")[0]], ["og:image", image, meta("og:image")[0]], ["og:url", url, meta("og:url")[0]]]) {
        shareCard.checked += 1;
        if (value && !absolute(value)) failed("audit.share-card", tag, { expected: "an absolute http(s) URL", actual: JSON.stringify(value), message: `the ${what} is not an absolute URL`, fix: FIX.shareAbsolute });
      }
      shareCard.checked += 1;
      if (absolute(canonical) && absolute(url) && normalise(canonical) !== normalise(url)) failed("audit.share-card", meta("og:url")[0], { expected: `og:url equal to the canonical ${canonical}`, actual: JSON.stringify(url), message: "og:url differs from the canonical link", fix: FIX.shareUrl });
    }
  }

  // ---- reduced motion: the reduce pass's snapshot against this page as normally rendered
  const reducedMotion = checks["audit.reduced-motion"];
  const snapshot = pass.reducedMotion;
  if (!snapshot || !Array.isArray(snapshot.hidden) || !Array.isArray(snapshot.moving) || !Number.isInteger(snapshot.animations)) throw new Error("the audit needs the reduce pass's snapshot; run the reduced-motion pass first");
  reducedMotion.checked = everything.filter((el) => visible(el) && !decorative(el) && contentRects(el).length).length + snapshot.animations;
  const lost = new Map();
  for (const item of snapshot.hidden) {
    let el = null;
    try { el = document.querySelector(item.selector); } catch { el = null; }
    // Hidden in both renderings (a closed menu, a carousel slide out of its frame) is not a loss.
    if (!el || !visible(el) || hiddenBy(el, contentRects(el))) continue;
    if (lost.has(item.cause)) lost.get(item.cause).count += 1;
    else lost.set(item.cause, { ...item, count: 1 });
  }
  for (const item of lost.values()) failed("audit.reduced-motion", null, { selector: item.cause, expected: "content shown without a motion preference stays visible with prefers-reduced-motion: reduce", actual: `${item.reason} with prefers-reduced-motion: reduce, hiding ${item.count} element${item.count === 1 ? "" : "s"} shown without it (first ${item.selector})`, message: "content disappears when the visitor asks for reduced motion", fix: FIX.reducedHidden });
  for (const item of snapshot.moving) failed("audit.reduced-motion", null, { selector: item.selector, expected: "no movement running 1s after load with prefers-reduced-motion: reduce; fades and color changes are allowed", actual: item.actual, message: "motion keeps running when the visitor asks for reduced motion", fix: FIX.reducedMoving });

  // ---- motion properties: what the page animates. Transitions are read from computed style, so a
  // closed menu or an unhovered button is judged without being opened; keyframe and script
  // animations are the ones the document still holds at this reading. Loading indicators are exempt.
  const motionProperties = checks["audit.motion-properties"];
  const motion = pass.motion;
  if (!motion || typeof motion.essential !== "string" || !motion.essential || !Array.isArray(motion.layout) || !Array.isArray(motion.blur)) throw new Error("the audit needs the motion property lists; build its pass with auditPass");
  const LAYOUT = new Set(motion.layout);
  const BLUR = new Set(motion.blur);
  const hyphenated = (key) => (key.startsWith("--") ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
  const milliseconds = (value) => {
    const amount = parseFloat(value);
    return Number.isFinite(amount) ? (/ms\s*$/.test(value) ? amount : amount * 1000) : 0;
  };
  // transition-property and transition-duration are parallel lists; a shorter duration list repeats.
  const timedTransitions = (style) => {
    const durations = style.transitionDuration.split(",").map(milliseconds);
    return style.transitionProperty.split(",").map((property, index) => ({ property: property.trim(), ms: durations[index % durations.length] })).filter((item) => item.property !== "none" && item.ms > 0);
  };
  // The document element is scanned too: a theme transition on html or :root is not under body.
  for (const el of [root, ...everything]) {
    const subjects = [["", styleOf(el)]];
    for (const pseudo of ["::before", "::after"]) {
      const style = getComputedStyle(el, pseudo);
      if (style.content !== "none" && style.content !== "normal") subjects.push([pseudo, style]);
    }
    for (const [pseudo, style] of subjects) {
      const timed = timedTransitions(style);
      if (!timed.length) continue;
      motionProperties.checked += 1;
      if (el.closest(motion.essential)) continue;
      const selector = `${selectorOf(el)}${pseudo}`;
      const every = timed.find((item) => item.property === "all");
      if (every) failed("audit.motion-properties", el, { selector, expected: "a transition that names the properties it animates", actual: `transition-property: all over ${round2(every.ms)}ms`, message: "the element transitions every property (transition: all)", fix: FIX.transitionAll });
      const layout = timed.filter((item) => LAYOUT.has(item.property));
      if (layout.length) failed("audit.motion-properties", el, { selector, expected: "transitions of transform or opacity, never of a layout property", actual: `transition of ${layout.map((item) => `${item.property} over ${round2(item.ms)}ms`).join(", ")}`, message: `the element transitions a layout property (${layout.map((item) => item.property).join(", ")})`, fix: FIX.motionLayout });
    }
  }
  for (const animation of document.getAnimations()) {
    const effect = animation.effect;
    const target = effect?.target;
    // A running transition is one the computed style above already judged.
    if (!(target instanceof Element) || typeof effect.getKeyframes !== "function" || animation.playState === "idle" || (typeof CSSTransition !== "undefined" && animation instanceof CSSTransition)) continue;
    motionProperties.checked += 1;
    if (target.closest(motion.essential)) continue;
    const frames = effect.getKeyframes();
    const keys = [...new Set(frames.flatMap((frame) => Object.keys(frame)))].filter((key) => !["offset", "computedOffset", "easing", "composite"].includes(key));
    const timing = effect.getComputedTiming();
    const loops = timing.iterations === Infinity || timing.endTime === Infinity;
    const name = typeof CSSAnimation !== "undefined" && animation instanceof CSSAnimation ? `animation ${animation.animationName}` : `script animation ${animation.id || "(no id)"}`;
    const selector = `${selectorOf(target)}${effect.pseudoElement || ""}`;
    const layout = keys.map(hyphenated).filter((property) => LAYOUT.has(property));
    if (layout.length) failed("audit.motion-properties", target, { selector, expected: "animations of transform or opacity, never of a layout property", actual: `${name} animates ${layout.join(", ")}`, message: `the element animates a layout property (${layout.join(", ")})`, fix: FIX.motionLayout });
    if (!loops) continue;
    const blurred = keys.filter((key) => BLUR.has(hyphenated(key)) && frames.some((frame) => /blur\(/.test(String(frame[key] ?? "")))).map(hyphenated);
    if (blurred.length) failed("audit.motion-properties", target, { selector, expected: "blur animated once, for a short effect", actual: `${name} animates ${blurred.join(", ")} blur() in an infinite loop`, message: "the element animates a blur without end", fix: FIX.motionBlur });
    // Off screen: no part of the box is in the viewport at this reading. Content skipped by
    // content-visibility: auto is not ticked by the browser, so it counts as paused.
    if (animation.playState !== "running" || !target.checkVisibility({ contentVisibilityAuto: true })) continue;
    // A pseudo-element has no box the page can read, and its host's box says nothing about a fixed
    // or absolute ::before. Its off-screen state is listed as not measured and never fails.
    if (effect.pseudoElement) {
      notMeasured("audit.motion-properties", target, `off-screen state not measurable: ${name} runs in an infinite loop on ${effect.pseudoElement}, whose box the page cannot read`, selector);
      continue;
    }
    const box = target.getBoundingClientRect();
    if (!(box.width > 0 || box.height > 0)) continue;
    const where = box.top >= viewport.height ? `${round2(box.top - viewport.height)}px below` : box.bottom <= 0 ? `${round2(-box.bottom)}px above` : box.left >= viewport.width ? `${round2(box.left - viewport.width)}px right of` : box.right <= 0 ? `${round2(-box.right)}px left of` : null;
    if (where) failed("audit.motion-properties", target, { selector, expected: "an infinite animation paused while its element is outside the viewport", actual: `${name} runs in an infinite loop ${where} the ${viewport.width}x${viewport.height} viewport`, message: "an infinite animation keeps running off screen", fix: FIX.motionOffscreen });
  }

  // ---- audit.feedback-entry: the declared entry for telling the maker about a problem. Measured, never
  // clicked: it reads where the entry is, whether anything covers its centre, whether it has a name, and
  // how many required controls the panel (when it is in the document) asks for. How many clicks it takes
  // to reach, and whether the wording is understood, are review items the audit does not claim.
  const feedbackCheck = checks["audit.feedback-entry"];
  feedbackCheck.declared = declare.feedbackEntry !== null;
  if (feedbackCheck.declared) {
    const entry = declare.feedbackEntry;
    // An approximation of the accessible name: aria-labelledby, aria-label, a button's value, an
    // input's label, the visible content (images by alt, generated text included), then title.
    const contentText = (node) => {
      let text = "";
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) text += child.textContent;
        else if (child instanceof Element && child.getAttribute("aria-hidden") !== "true" && styleOf(child).display !== "none" && styleOf(child).visibility !== "hidden") {
          text += child instanceof HTMLImageElement ? child.alt : child instanceof SVGElement ? (child.querySelector(":scope > title")?.textContent || "") : contentText(child);
        }
      }
      const pseudo = ["::before", "::after"].map((name) => getComputedStyle(node, name).content.match(/^"((?:[^"\\]|\\.)*)"/)?.[1] || "");
      return `${pseudo[0]}${text}${pseudo[1]}`.replace(/\s+/g, " ").trim();
    };
    const accessibleName = (el) => {
      const referenced = (el.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean).map(contentText).join(" ").trim();
      if (referenced) return referenced;
      const label = (el.getAttribute("aria-label") || "").trim();
      if (label) return label;
      if (el instanceof HTMLInputElement && /^(button|submit|reset)$/.test(el.type) && el.value.trim()) return el.value.trim();
      if (el instanceof HTMLInputElement && el.type === "image" && el.alt.trim()) return el.alt.trim();
      const labelled = el.labels ? [...el.labels].map(contentText).join(" ").trim() : "";
      return labelled || contentText(el) || (el.getAttribute("title") || "").trim();
    };
    const size = (box) => `${round2(box.width)}x${round2(box.height)}`;
    const matched = [...document.querySelectorAll(entry.selector)];
    if (!matched.length) noMatch("audit.feedback-entry", entry.selector, "declare.feedbackEntry.selector");
    else {
      const shown = matched.filter(visible);
      if (!shown.length) {
        feedbackCheck.checked += 1;
        failed("audit.feedback-entry", matched[0], { selector: entry.selector, expected: "a visible feedback entry", actual: `${matched.length === 1 ? "the entry is" : `all ${matched.length} matches are`} not visible`, message: `the feedback entry ${entry.selector} is not visible`, fix: FIX.entryHidden });
      }
      for (const el of shown) {
        feedbackCheck.checked += 1;
        const box = rectOf(el);
        const slack = tolerance.boundsPx;
        const inside = box.left >= -slack && box.top >= -slack && box.right <= viewport.width + slack && box.bottom <= viewport.height + slack;
        if (!inside) failed("audit.feedback-entry", el, { expected: `the entry inside the ${viewport.width}x${viewport.height} viewport`, actual: `the entry spans x ${round2(box.left)} to ${round2(box.right)} and y ${round2(box.top)} to ${round2(box.bottom)}`, message: "the feedback entry is not inside the viewport", fix: FIX.entryOutside });
        else {
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          if (hit && hit !== el && !el.contains(hit)) failed("audit.feedback-entry", el, { expected: "nothing over the centre of the entry", actual: `${selectorOf(hit)} covers its centre`, message: `the feedback entry is covered by ${selectorOf(hit)}`, related: hit, fix: FIX.entryCovered });
        }
        if (!accessibleName(el)) failed("audit.feedback-entry", el, { expected: "an accessible name (text, aria-label or aria-labelledby)", actual: "the entry has no name", message: "the feedback entry has no accessible name", fix: FIX.entryName });
      }
    }
    // The panel is judged where it is in the document, open or not; one the product renders only when
    // opened is absent here and is not measured, and its absence does not fail the check.
    for (const panel of entry.panel ? [...document.querySelectorAll(entry.panel)] : []) {
      feedbackCheck.checked += 1;
      const required = [...panel.querySelectorAll('[required], [aria-required="true"]')];
      if (required.length > 1) failed("audit.feedback-entry", panel, { expected: "at most one required control in the panel", actual: `${required.length} required controls: ${required.map(selectorOf).join(", ")}`, message: `the feedback panel requires ${required.length} controls (${required.map(selectorOf).join(", ")})`, fix: FIX.entryPanel });
    }
  }

  // ---- audit.scale-adherence: every computed value of a declared property sits on the declared scale.
  // It reads computed style only and changes nothing. Zero, `auto`, `normal`, percentages and anything
  // not in px (ms for durations) are skipped; the nearest step takes the lower one on a tie, as
  // tools/scale-model snap does.
  const scaleAdherence = checks["audit.scale-adherence"];
  scaleAdherence.declared = declare.scales.length > 0;
  if (scaleAdherence.declared) {
    const SIDES = ["top", "right", "bottom", "left"];
    const LONGHANDS = {
      "font-size": ["font-size"],
      gap: ["row-gap", "column-gap"],
      padding: SIDES.map((side) => `padding-${side}`),
      "border-radius": ["top-left", "top-right", "bottom-right", "bottom-left"].map((corner) => `border-${corner}-radius`),
      "transition-duration": ["transition-duration"],
    };
    const lengths = (raw, milliseconds) => raw.split(milliseconds ? /\s*,\s*/ : /\s+/).flatMap((token) => {
      const match = (milliseconds ? /^(\d*\.?\d+)(ms|s)$/ : /^(\d*\.?\d+)(px)$/).exec(token.trim());
      if (!match) return [];
      const value = Number(match[1]) * (match[2] === "s" ? 1000 : 1);
      return value > 0 ? [value] : [];
    });
    const nearestStep = (value, steps) => [...steps].sort((a, b) => a - b).reduce((best, step) => (Math.abs(value - step) < Math.abs(value - best) ? step : best));
    for (const entry of declare.scales) {
      const milliseconds = entry.property === "transition-duration";
      const unit = milliseconds ? "ms" : "px";
      const slack = entry.tolerance ?? (milliseconds ? SCALE_TOLERANCE.ms : SCALE_TOLERANCE.px);
      let scoped = elements;
      if (entry.selector) {
        const matched = [...document.querySelectorAll(entry.selector)];
        if (!matched.length) { noMatch("audit.scale-adherence", entry.selector, "declare.scales selector"); continue; }
        scoped = matched.filter(visible);
      }
      const steps = [...entry.values].sort((a, b) => a - b);
      const listed = steps.length > 12 ? `${steps.slice(0, 12).join(", ")}, ...` : steps.join(", ");
      for (const el of scoped) {
        const style = styleOf(el);
        const off = new Map(); // value -> { names, nearest }
        let read = 0;
        for (const name of LONGHANDS[entry.property]) {
          const values = lengths(style.getPropertyValue(name), milliseconds);
          read += values.length;
          for (const value of values) {
            const nearest = nearestStep(value, steps);
            if (Math.abs(value - nearest) <= slack) continue;
            const known = off.get(value) || { names: [], nearest };
            if (!known.names.includes(name)) known.names.push(name);
            off.set(value, known);
          }
        }
        if (!read) continue;
        scaleAdherence.checked += 1;
        for (const [value, { names, nearest }] of off) {
          failed("audit.scale-adherence", el, {
            expected: `${entry.property} on the scale ${listed} ${unit} within ${slack}${unit}`,
            actual: `${names.join(", ")} ${names.length > 1 ? "are" : "is"} ${round2(value)}${unit}; nearest step ${round2(nearest)}${unit}, off by ${round2(Math.abs(value - nearest))}${unit}`,
            message: `${entry.property} ${round2(value)}${unit} is off the declared scale (nearest step ${round2(nearest)}${unit})`,
            fix: FIX.scaleOff,
          });
        }
      }
    }
  }

  // ---- the five page-style checks (primary-count, neutral-gray, text-wrap, last-line, touch-hover).
  // Each reads computed style, geometry or the style sheets' rules and changes nothing: no attribute,
  // class or style is set, no event is sent and nothing is scrolled. A selector that matches nothing
  // fails; an element that is not visible is not measured; every number a check compares with comes
  // from the probe, none is assumed.

  // audit.primary-count: each visible declared zone holds exactly one visible primary control.
  const primaryCount = checks["audit.primary-count"];
  primaryCount.declared = declare.primaryZones.length > 0;
  if (primaryCount.declared) {
    for (const entry of declare.primaryZones) {
      const zones = [...document.querySelectorAll(entry.zone)];
      if (!zones.length) { noMatch("audit.primary-count", entry.zone, "declare.primaryZones zone"); continue; }
      if (!matchesSome(entry.primary)) { noMatch("audit.primary-count", entry.primary, "declare.primaryZones primary"); continue; }
      for (const zone of zones.filter(visible)) {
        const found = [...zone.querySelectorAll(entry.primary)].filter(visible);
        primaryCount.checked += 1;
        if (found.length === 1) continue;
        const named = found.slice(0, 5).map(selectorOf).join(", ");
        failed("audit.primary-count", zone, {
          expected: `one visible ${entry.primary} in ${entry.zone}`,
          actual: found.length ? `${found.length} visible ${entry.primary} in the zone: ${named}${found.length > 5 ? ", ..." : ""}` : `0 visible ${entry.primary} in the zone`,
          message: found.length ? `the zone holds ${found.length} primary controls, not one` : "the zone holds no primary control",
          fix: found.length ? FIX.primaryMany : FIX.primaryNone,
        });
      }
    }
  }

  // audit.neutral-gray: the OKLCH chroma of a declared surface's background and border colours stays
  // within the declared maximum. The chroma is computed here from the computed sRGB colour with
  // Bjorn Ottosson's OKLab matrices (https://bottosson.github.io/posts/oklab/); the colour's own
  // channels are read, its alpha is not composited, and a fully transparent colour is skipped.
  const neutralGray = checks["audit.neutral-gray"];
  neutralGray.declared = declare.neutralSurfaces.length > 0;
  if (neutralGray.declared) {
    const srgbToLinear = (value) => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const oklabChroma = ({ r, g, b }) => {
      const [lr, lg, lb] = [r, g, b].map(srgbToLinear);
      const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
      const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
      const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
      return Math.hypot(1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s);
    };
    const round4 = (value) => Math.round(value * 10000) / 10000;
    const chromaOf = (color) => Math.round(oklabChroma(color) * 1e6) / 1e6; // 1e-6 absorbs the matrices' own rounding error on greys
    const SIDES = ["top", "right", "bottom", "left"];
    for (const entry of declare.neutralSurfaces) {
      const matched = [...document.querySelectorAll(entry.selector)];
      if (!matched.length) { noMatch("audit.neutral-gray", entry.selector, "declare.neutralSurfaces selector"); continue; }
      for (const el of matched.filter(visible)) {
        const style = styleOf(el);
        const read = [["background-color", style.backgroundColor]];
        for (const side of SIDES) if (parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 && !/^(none|hidden)$/.test(style.getPropertyValue(`border-${side}-style`))) read.push([`border-${side}-color`, style.getPropertyValue(`border-${side}-color`)]);
        const byColour = new Map(); // computed colour -> property names
        for (const [name, value] of read) byColour.set(value, [...(byColour.get(value) || []), name]);
        let measured = 0;
        for (const [value, names] of byColour) {
          const color = parseColor(value);
          if (!color) {
            unresolved("audit.neutral-gray", el, { expected: `a colour chroma can be read from ${names.join(", ")}`, actual: `${names.join(", ")} is ${value}, which the page cannot turn into sRGB`, message: `the colour of ${names.join(", ")} cannot be read`, fix: FIX.neutralTint });
            measured += 1;
            continue;
          }
          if (color.a === 0) continue;
          measured += 1;
          const chroma = chromaOf(color);
          if (chroma <= entry.maxChroma) continue;
          failed("audit.neutral-gray", el, {
            expected: `${names.join(", ")} with an OKLCH chroma of at most ${entry.maxChroma}`,
            actual: `${names.join(", ")} ${names.length > 1 ? "are" : "is"} ${value}, chroma ${round4(chroma)}; the maximum is ${entry.maxChroma}`,
            message: `${names.join(", ")} is tinted: chroma ${round4(chroma)} is above ${entry.maxChroma}`,
            fix: FIX.neutralTint,
          });
        }
        if (measured) neutralGray.checked += 1;
      }
    }
  }

  // audit.text-wrap: the computed text-wrap of each declared element is the expected one.
  const textWrap = checks["audit.text-wrap"];
  textWrap.declared = declare.wrapText.length > 0;
  if (textWrap.declared) {
    for (const entry of declare.wrapText) {
      const matched = [...document.querySelectorAll(entry.selector)];
      if (!matched.length) { noMatch("audit.text-wrap", entry.selector, "declare.wrapText selector"); continue; }
      for (const el of matched.filter(visible)) {
        const style = styleOf(el);
        const actual = style.getPropertyValue("text-wrap") || style.getPropertyValue("text-wrap-style");
        textWrap.checked += 1;
        if (actual === entry.expect) continue;
        failed("audit.text-wrap", el, {
          expected: `text-wrap: ${entry.expect}`,
          actual: `text-wrap: ${actual}`,
          message: `text-wrap is ${actual}, not ${entry.expect}`,
          fix: FIX.wrapStyle,
        });
      }
    }
  }

  // audit.last-line: the last rendered line of each declared heading holds at least the declared
  // number of characters. Each character (a grapheme, spaces not counted) is placed with a Range;
  // the last line is the characters whose boxes share the lowest character's line. A transform on
  // the element or an ancestor, a vertical writing mode, a heading with no rendered text, or one
  // with more characters than the audit reads, cannot be judged and is indeterminate.
  const lastLine = checks["audit.last-line"];
  lastLine.declared = declare.headings.length > 0;
  if (lastLine.declared) {
    const MAX_LAST_LINE_CHARS = 2000;
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    const turned = (el) => {
      for (let node = el; node; node = node.parentElement) {
        const style = styleOf(node);
        if (style.transform !== "none" || style.rotate !== "none" || style.scale !== "none") return `${node === el ? "the heading has" : `${selectorOf(node)} has`} a transform`;
      }
      return null;
    };
    for (const entry of declare.headings) {
      const matched = [...document.querySelectorAll(entry.selector)];
      if (!matched.length) { noMatch("audit.last-line", entry.selector, "declare.headings selector"); continue; }
      for (const el of matched.filter(visible)) {
        lastLine.checked += 1;
        const cannot = (actual, message) => unresolved("audit.last-line", el, { expected: `a last line that can be read from ${entry.selector}`, actual, message, fix: FIX.lastLineUnread });
        const reason = turned(el);
        if (reason) { cannot(reason, `the last line cannot be judged: ${reason}, and a transform changes the measured boxes`); continue; }
        if (styleOf(el).writingMode !== "horizontal-tb") { cannot(`writing-mode is ${styleOf(el).writingMode}`, "the last line cannot be judged: the writing mode is not horizontal"); continue; }
        if (el.textContent.length > MAX_LAST_LINE_CHARS) { cannot(`more than ${MAX_LAST_LINE_CHARS} characters`, `the last line cannot be judged: the element holds more than ${MAX_LAST_LINE_CHARS} characters`); continue; }
        const marks = [];
        const range = document.createRange();
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const { segment, index } of segmenter.segment(node.data)) {
            if (!/\S/.test(segment)) continue;
            range.setStart(node, index);
            range.setEnd(node, index + segment.length);
            const box = [...range.getClientRects()].find((rect) => rect.width > 0 && rect.height > 0);
            if (box) marks.push({ segment, top: box.top, bottom: box.bottom });
          }
        }
        if (!marks.length) { cannot("no rendered text", "the last line cannot be judged: the element has no rendered text"); continue; }
        const lowest = marks.reduce((best, mark) => (mark.top + mark.bottom > best.top + best.bottom ? mark : best));
        const online = marks.filter((mark) => Math.min(mark.bottom, lowest.bottom) - Math.max(mark.top, lowest.top) >= 0.5 * Math.min(mark.bottom - mark.top, lowest.bottom - lowest.top));
        if (online.length >= entry.minLastLineChars) continue;
        const text = online.map((mark) => mark.segment).join("");
        failed("audit.last-line", el, {
          expected: `at least ${entry.minLastLineChars} character${entry.minLastLineChars === 1 ? "" : "s"} on the last line`,
          actual: `the last line holds ${online.length} character${online.length === 1 ? "" : "s"}: ${JSON.stringify(text.length > 40 ? `${text.slice(0, 40)}...` : text)}`,
          message: `the last line holds ${online.length} character${online.length === 1 ? "" : "s"}, fewer than ${entry.minLastLineChars}`,
          fix: FIX.lastLine,
        });
      }
    }
  }

  // audit.touch-hover: every :hover rule that can restyle a declared element sits inside
  // @media (hover: hover), read from the style sheets' rules (the hover is not performed); with
  // expectTapHighlight "none", the computed -webkit-tap-highlight-color must also be transparent.
  // A :hover rule is matched with :hover read as always true and pseudo-elements left off; a media
  // query list counts when every query in it holds (hover: hover) and none is negated.
  const touchHover = checks["audit.touch-hover"];
  touchHover.declared = declare.touch.length > 0;
  if (touchHover.declared) {
    const hoverRules = []; // { selector, guarded }
    const unreadable = [];
    const guards = (mediaText) => mediaText.split(",").every((query) => /\(\s*hover\s*:\s*hover\s*\)/i.test(query) && !/\bnot\b/i.test(query));
    const joinNested = (selector, parent) => (parent ? (selector.includes("&") ? selector.replace(/&/g, `:is(${parent})`) : `${parent} ${selector}`) : selector);
    const collect = (rules, guarded, parent) => {
      for (const rule of rules) {
        if (typeof rule.selectorText === "string") {
          const full = joinNested(rule.selectorText, parent);
          if (/:hover/i.test(full) && rule.style.length) hoverRules.push({ selector: full, guarded });
          collect(rule.cssRules || [], guarded, full);
        } else if (rule.constructor.name === "CSSNestedDeclarations") {
          if (parent && /:hover/i.test(parent) && rule.style.length) hoverRules.push({ selector: parent, guarded });
        } else if (rule.styleSheet) {
          collect(rule.styleSheet.cssRules, guarded || (Boolean(rule.media?.mediaText) && guards(rule.media.mediaText)), parent);
        } else if (rule.cssRules) {
          collect(rule.cssRules, guarded || (rule.constructor.name === "CSSMediaRule" && guards(rule.media.mediaText)), parent);
        }
      }
    };
    for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
      try {
        collect(sheet.cssRules, Boolean(sheet.media?.mediaText) && guards(sheet.media.mediaText), "");
      } catch {
        // A sheet that did not load (a missing file) throws the same way and applies no rule; only a sheet
        // served from another http(s) origin is a sheet the page could not read.
        if (/^https?:/.test(sheet.href || "") && new URL(sheet.href).origin !== location.origin) unreadable.push(sheet.href);
      }
    }
    for (const href of unreadable) {
      unresolved("audit.touch-hover", null, { selector: href, expected: "a style sheet whose rules the page can read", actual: `${href} cannot be read`, message: `the :hover rules of ${href} cannot be read`, fix: FIX.touchSheet });
    }
    const splitList = (text) => {
      const parts = [];
      let depth = 0;
      let from = 0;
      for (let at = 0; at < text.length; at += 1) {
        if ("([".includes(text[at])) depth += 1;
        else if (")]".includes(text[at])) depth -= 1;
        else if (text[at] === "," && depth === 0) { parts.push(text.slice(from, at)); from = at + 1; }
      }
      parts.push(text.slice(from));
      return parts;
    };
    const hoverMatches = (el, selector) => splitList(selector).some((part) => {
      if (!/:hover/i.test(part)) return false;
      try {
        return el.matches(part.replace(/::?(before|after|first-line|first-letter|marker|placeholder|selection)\b/gi, "").replace(/:hover/gi, ":is(*)"));
      } catch {
        return false;
      }
    });
    for (const entry of declare.touch) {
      const matched = [...document.querySelectorAll(entry.selector)];
      if (!matched.length) { noMatch("audit.touch-hover", entry.selector, "declare.touch selector"); continue; }
      for (const el of matched.filter(visible)) {
        touchHover.checked += 1;
        const loose = hoverRules.filter((rule) => !rule.guarded && hoverMatches(el, rule.selector));
        if (loose.length) {
          failed("audit.touch-hover", el, {
            expected: "every :hover rule that restyles the element inside @media (hover: hover)",
            actual: `${loose[0].selector} is outside @media (hover: hover)${loose.length > 1 ? `, and ${loose.length - 1} more :hover rule${loose.length > 2 ? "s" : ""}` : ""}`,
            message: "the :hover style is not limited to devices that hover",
            fix: FIX.touchHover,
          });
        }
        if (entry.expectTapHighlight === "none") {
          const value = styleOf(el).getPropertyValue("-webkit-tap-highlight-color");
          const color = parseColor(value);
          if (!color) unresolved("audit.touch-hover", el, { expected: "a -webkit-tap-highlight-color the page can read", actual: `-webkit-tap-highlight-color is ${value}`, message: "the tap highlight colour cannot be read", fix: FIX.tapHighlight });
          else if (color.a !== 0) {
            failed("audit.touch-hover", el, {
              expected: "-webkit-tap-highlight-color: transparent",
              actual: `-webkit-tap-highlight-color is ${value}`,
              message: "the tap highlight is not transparent",
              fix: FIX.tapHighlight,
            });
          }
        }
      }
    }
  }

  // ---- Haz's measured rules that read style and geometry only (H-10 and H-15, H-18, H-36, H-06 and H-08).

  // audit.boundary-contrast: the edge a part is recognised by (its drawn border, else its fill) against
  // the surface it sits on, at least thresholds.contrastBoundary (WCAG 1.4.11; Haz: the 3:1 belongs on the
  // edge, not the fill). With `within`, the part also keeps off that container's inline edges (an active
  // navigation bar neither flush with the screen edge nor where a scrollbar appears).
  const boundary = checks["audit.boundary-contrast"];
  boundary.declared = declare.boundaries.length > 0;
  if (boundary.declared) {
    const SIDES = ["top", "right", "bottom", "left"];
    const NATIVE = 'input[type="checkbox"], input[type="radio"], input[type="range"], select, progress, meter';
    const over = (top, base) => (top.a >= 1 ? top : { r: top.r * top.a + base.r * (1 - top.a), g: top.g * top.a + base.g * (1 - top.a), b: top.b * top.a + base.b * (1 - top.a), a: 1 });
    for (const entry of declare.boundaries) {
      const matched = [...document.querySelectorAll(entry.selector)];
      if (!matched.length) { noMatch("audit.boundary-contrast", entry.selector, "declare.boundaries selector"); continue; }
      for (const el of matched.filter(visible)) {
        boundary.checked += 1;
        const style = styleOf(el);
        const need = thresholds.contrastBoundary;
        const expected = `an edge at least ${need}:1 against the surface it sits on`;
        const cannot = (reason) => unresolved("audit.boundary-contrast", el, { expected, actual: `not measurable: ${reason}`, message: `the boundary contrast cannot be measured: ${reason}`, fix: FIX.boundaryUnread });
        if (entry.within) {
          const container = el.parentElement?.closest(entry.within);
          if (!container) failed("audit.boundary-contrast", el, { expected: `an ancestor matching ${entry.within}`, actual: "no ancestor matches", message: `the part has no ancestor matching ${entry.within}`, fix: FIX.noMatch });
          else {
            const part = rectOf(el);
            const box = rectOf(container);
            const touching = [["start", part.left - box.left], ["end", box.right - part.right]].filter(([, gap]) => gap < tolerance.alignmentPx);
            if (styleOf(container).direction === "rtl") touching.forEach((side) => { side[0] = side[0] === "start" ? "end" : "start"; });
            if (touching.length) failed("audit.boundary-contrast", el, { expected: `at least ${tolerance.alignmentPx}px from both inline edges of ${selectorOf(container)}`, actual: touching.map(([side, gap]) => `${round2(gap)}px from the ${side} edge`).join(", "), message: `the part touches the ${touching.map(([side]) => side).join(" and ")} edge of its container`, fix: FIX.boundaryEdge, related: container });
          }
        }
        if (el.matches(NATIVE) && style.appearance !== "none") { cannot(`the browser draws it (appearance: ${style.appearance})`); continue; }
        const effect = groupEffect(el);
        if (effect) { cannot(effect); continue; }
        const surface = el.parentElement ? resolveBackground(el.parentElement, [rectOf(el)]) : { reason: "it has no parent surface" };
        if (!surface.color) { cannot(surface.reason); continue; }
        const fill = parseColor(style.backgroundColor);
        const base = fill && fill.a > 0 ? over(fill, surface.color) : surface.color;
        const drawn = SIDES.filter((side) => parseFloat(style.getPropertyValue(`border-${side}-width`)) >= 1 && !/^(none|hidden)$/.test(style.getPropertyValue(`border-${side}-style`)))
          .map((side) => parseColor(style.getPropertyValue(`border-${side}-color`)))
          .filter((color) => color && color.a > 0);
        let edge = null;
        let part = "border";
        if (drawn.length) edge = drawn.map((color) => over(color, base)).reduce((worst, color) => (contrastRatio(color, surface.color) < contrastRatio(worst, surface.color) ? color : worst));
        else if (style.backgroundImage !== "none") { cannot("it is drawn with a background image or gradient"); continue; }
        else if (fill && fill.a > 0) { edge = base; part = "fill"; }
        else { cannot("it draws neither a border nor a fill"); continue; }
        const ratio = contrastRatio(edge, surface.color);
        if (ratio >= need) continue;
        failed("audit.boundary-contrast", el, { expected, actual: `${part} ${Math.floor(ratio * 100) / 100}:1 (${hex(edge)} on ${hex(surface.color)})`, message: `the ${part} is ${Math.floor(ratio * 100) / 100}:1 against the surface, below ${need}:1`, fix: FIX.boundary });
      }
    }
  }

  // audit.label-proximity: in each declared form, every label sits nearer its own control than any other
  // control of the same declaration (the distance between two boxes is the gap between their nearest
  // edges, 0 when they overlap). Haz's subgrid form: 12px to its field, 28px to the next.
  const proximity = checks["audit.label-proximity"];
  proximity.declared = declare.fieldGroups.length > 0;
  if (proximity.declared) {
    const gapBetween = (a, b) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));
    for (const entry of declare.fieldGroups) {
      if (!matchesSome(entry.selector)) { noMatch("audit.label-proximity", entry.selector, "declare.fieldGroups selector"); continue; }
      if (!matchesSome(entry.label)) { noMatch("audit.label-proximity", entry.label, "declare.fieldGroups label"); continue; }
      if (!matchesSome(entry.control)) { noMatch("audit.label-proximity", entry.control, "declare.fieldGroups control"); continue; }
      const pairs = [...document.querySelectorAll(entry.selector)].filter(visible)
        .map((group) => ({ label: [...group.querySelectorAll(entry.label)].find(visible), control: [...group.querySelectorAll(entry.control)].find(visible) }))
        .filter((pair) => pair.label && pair.control && hasBox(pair.label) && hasBox(pair.control));
      if (pairs.length < 2) continue;
      for (const pair of pairs) {
        proximity.checked += 1;
        const own = gapBetween(rectOf(pair.label), rectOf(pair.control));
        const nearest = pairs.filter((other) => other !== pair)
          .map((other) => ({ control: other.control, distance: gapBetween(rectOf(pair.label), rectOf(other.control)) }))
          .reduce((best, item) => (item.distance < best.distance ? item : best));
        if (own < nearest.distance) continue;
        failed("audit.label-proximity", pair.label, { expected: `nearer its own control (${selectorOf(pair.control)}) than any other`, actual: `${round2(own)}px to its own control, ${round2(nearest.distance)}px to ${selectorOf(nearest.control)}`, message: `the label is ${round2(own)}px from its own control and ${round2(nearest.distance)}px from another`, fix: FIX.proximity, related: nearest.control });
      }
    }
  }

  // audit.cursor: the computed cursor of each declared element is the declared one (Haz: links and
  // submit buttons point, a button that opens a menu in place keeps the default cursor).
  const cursor = checks["audit.cursor"];
  cursor.declared = declare.cursors.length > 0;
  for (const entry of declare.cursors) {
    const matched = [...document.querySelectorAll(entry.selector)];
    if (!matched.length) { noMatch("audit.cursor", entry.selector, "declare.cursors selector"); continue; }
    for (const el of matched.filter(visible)) {
      cursor.checked += 1;
      const actual = styleOf(el).cursor;
      if (actual === entry.expect) continue;
      failed("audit.cursor", el, { expected: `cursor: ${entry.expect}`, actual: `cursor: ${actual}`, message: `the cursor is ${actual}, not ${entry.expect}`, fix: FIX.cursor });
    }
  }

  // audit.even-inset: the space seen beside a declared box's text equals the space seen above its
  // capitals, within tolerance.alignmentPx (boxInsets of room-model: px = py + (1lh - 1cap) / 2). The
  // capitals' top is read from the font: the first character's box is its content area, so the baseline
  // lies the font's ascent (as layout rounds it) below its top and the capitals the ink height of "H"
  // (read at 1000px and scaled, so hinting does not round it) above the baseline. A
  // character box that does not match the font's ascent and descent, a transform, a vertical writing
  // mode or a box without text is indeterminate. With an icon first (an element with a box and no text),
  // the space before the icon is compared with the space above it instead.
  const evenInset = checks["audit.even-inset"];
  evenInset.declared = declare.evenBoxes.length > 0;
  if (evenInset.declared) {
    await document.fonts.ready;
    const metrics = document.createElement("canvas").getContext("2d");
    for (const entry of declare.evenBoxes) {
      const matched = [...document.querySelectorAll(entry.selector)];
      if (!matched.length) { noMatch("audit.even-inset", entry.selector, "declare.evenBoxes selector"); continue; }
      for (const el of matched.filter(visible)) {
        evenInset.checked += 1;
        const expected = `the space beside the text within ${tolerance.alignmentPx}px of the space above its capitals`;
        const cannot = (reason) => unresolved("audit.even-inset", el, { expected, actual: `not measurable: ${reason}`, message: `the inset cannot be judged: ${reason}`, fix: FIX.evenInsetUnread });
        if (transformedBy(el)) { cannot("a transform is set on the box or an ancestor"); continue; }
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let first = null;
        for (let node = walker.nextNode(); node; node = walker.nextNode()) if (node.data.trim()) { first = node; break; }
        if (!first) { cannot("the box has no rendered text"); continue; }
        const textStyle = styleOf(first.parentElement);
        if (textStyle.writingMode !== "horizontal-tb") { cannot(`writing-mode is ${textStyle.writingMode}`); continue; }
        const at = first.data.search(/\S/);
        const range = document.createRange();
        range.setStart(first, at);
        range.setEnd(first, at + 1);
        const glyph = [...range.getClientRects()].find((rect) => rect.width > 0 && rect.height > 0);
        if (!glyph) { cannot("its first character has no box"); continue; }
        metrics.font = `${textStyle.fontStyle} ${textStyle.fontWeight} 1000px ${textStyle.fontFamily}`;
        const cap = (metrics.measureText("H").actualBoundingBoxAscent / 1000) * parseFloat(textStyle.fontSize);
        metrics.font = `${textStyle.fontStyle} ${textStyle.fontWeight} ${textStyle.fontSize} ${textStyle.fontFamily}`;
        const face = metrics.measureText(first.data[at]);
        const content = face.fontBoundingBoxAscent + face.fontBoundingBoxDescent;
        if (!(cap > 0) || Math.abs(glyph.height - content) > 1) { cannot(`the character box is ${round2(glyph.height)}px high, the font's ascent and descent ${round2(content)}px`); continue; }
        const box = rectOf(el);
        const rtl = styleOf(el).direction === "rtl";
        const before = (rect) => (rtl ? box.right - rect.right : rect.left - box.left);
        // An icon before the text (an element with a box and no text, in flow) is what the space beside is
        // measured to; the source puts the same space above it, before it and between it and the text.
        const icon = [...el.querySelectorAll("*")]
          .filter((node) => !node.textContent.trim() && visible(node) && hasBox(node) && !/^(absolute|fixed)$/.test(styleOf(node).position))
          .map((node) => ({ node, rect: rectOf(node) }))
          .filter(({ rect }) => before(rect) < before(glyph) - EPSILON)
          .sort((a, b) => before(a.rect) - before(b.rect))[0];
        if (icon) {
          const start = before(icon.rect);
          const top = icon.rect.top - box.top;
          if (Math.abs(top - start) <= tolerance.alignmentPx) continue;
          failed("audit.even-inset", el, { expected: `the space before the icon within ${tolerance.alignmentPx}px of the space above it`, actual: `${round2(start)}px before the icon, ${round2(top)}px above it`, message: `the space before the icon (${round2(start)}px) is not the space above it (${round2(top)}px)`, fix: FIX.evenInset, related: icon.node });
          continue;
        }
        const above = glyph.top + face.fontBoundingBoxAscent - cap - box.top;
        const beside = before(glyph);
        if (Math.abs(above - beside) <= tolerance.alignmentPx) continue;
        failed("audit.even-inset", el, { expected, actual: `${round2(beside)}px beside the text, ${round2(above)}px above its capitals`, message: `the space beside the text (${round2(beside)}px) is not the space above its capitals (${round2(above)}px)`, fix: FIX.evenInset });
      }
    }
  }

  // ---- audit.state-room: a control's box across its declared states. This is the one measurement
  // that changes the page, so it runs after every other check, reads geometry directly (styleOf and
  // rectOf hold the resting values), and puts back every attribute and class it set in a `finally`.
  const stateRoom = checks["audit.state-room"];
  stateRoom.declared = declare.stateRooms.length > 0;
  if (stateRoom.declared) {
    await document.fonts.ready;
    const readBox = (el) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, height: rect.height, transform: getComputedStyle(el).transform };
    };
    const format = (box) => `${round2(box.width)}x${round2(box.height)}`;
    for (const room of declare.stateRooms) {
      const matched = [...document.querySelectorAll(room.selector)];
      if (!matched.length) { noMatch("audit.state-room", room.selector, "declare.stateRooms selector"); continue; }
      for (const el of matched.filter(visible)) {
        const outcome = { el, notes: [], differences: [], transformed: null };
        const touched = [...new Set(room.states.flatMap((state) => Object.keys(state.attributes)))];
        if (room.states.some((state) => state.classes.length)) touched.push("class");
        const original = new Map([...new Set(touched)].map((name) => [name, el.getAttribute(name)]));
        const motionOff = document.createElement("style");
        motionOff.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }";
        const restore = () => {
          for (const [name, value] of original) {
            if (value === null) el.removeAttribute(name);
            else el.setAttribute(name, value);
          }
        };
        try {
          document.head.append(motionOff);
          const baseline = [];
          for (const [at, state] of room.states.entries()) {
            restore();
            for (const [name, value] of Object.entries(state.attributes)) el.setAttribute(name, value);
            for (const name of state.classes) el.classList.toggle(name);
            void el.offsetWidth; // force the reflow the next read depends on
            const boxes = [readBox(el), ...[...el.children].map(readBox)];
            const turned = boxes.find((box) => box.transform !== "none");
            if (turned) outcome.transformed ||= `transform ${turned.transform} in ${state.name}`;
            if (at === 0) { baseline.push(...boxes); continue; }
            if (boxes.length !== baseline.length) { outcome.notes.push(`${state.name} has ${boxes.length - 1} direct children, ${room.states[0].name} has ${baseline.length - 1}`); continue; }
            const parts = [];
            boxes.forEach((box, index) => {
              if (Math.abs(box.width - baseline[index].width) > tolerance.roomPx || Math.abs(box.height - baseline[index].height) > tolerance.roomPx) {
                parts.push(`${index === 0 ? "the element" : `child ${index}`} ${format(baseline[index])} to ${format(box)}`);
              }
            });
            if (parts.length) outcome.differences.push({ state: state.name, base: format(baseline[0]), now: format(boxes[0]), parts });
          }
        } finally {
          restore();
          motionOff.remove();
          void el.offsetWidth;
        }
        // Recorded after the page is back as found: selectorOf reads the id the states may have changed.
        stateRoom.checked += 1;
        const baseName = room.states[0].name;
        if (outcome.transformed || outcome.notes.length) {
          unresolved("audit.state-room", el, {
            expected: `a box measurable in every state of ${room.selector}`,
            actual: outcome.transformed || outcome.notes[0],
            message: outcome.transformed ? "the box cannot be judged: a transform is set, and a transform changes the measured box without changing the layout" : "the box cannot be judged: the states do not share the same direct children",
            fix: FIX.stateRoomTransform,
          });
          continue;
        }
        for (const difference of outcome.differences) {
          failed("audit.state-room", el, {
            expected: `${baseName} and ${difference.state} within ${tolerance.roomPx}px: ${difference.base}`,
            actual: `${difference.state} ${difference.now} against ${baseName} ${difference.base} (${difference.parts.join("; ")})`,
            message: `the box changes size between ${baseName} and ${difference.state}`,
            fix: FIX.stateRoom,
          });
        }
      }
    }
  }

  // ---- audit.overlay-room: where a declared overlay lands once its trigger is acted on. The second
  // measurement that changes the page, so it runs after audit.state-room, last. The action is sent as
  // events from the page (pointer enter, focus, click): a hover that only a CSS :hover rule answers is
  // never sent by script, and reads as an overlay that did not open. Transitions and animations are
  // switched off for the reading, the page is put back in a `finally`, and a transform on the overlay
  // or its trigger makes the box indeterminate. Whether the overlay looks right is Visual.
  const overlayRoom = checks["audit.overlay-room"];
  overlayRoom.declared = declare.overlays.length > 0;
  if (overlayRoom.declared) {
    await document.fonts.ready;
    const OVERLAY_WAIT_MS = 1000; // the longest an overlay may take to appear, and again to stop moving
    const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const boxOf = (el) => el.getBoundingClientRect();
    const live = (el) => Boolean(el?.isConnected) && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && boxOf(el).width > 0 && boxOf(el).height > 0;
    const firstLive = (selector) => [...document.querySelectorAll(selector)].find(live) || null;
    const say = (target, types, init = {}) => {
      for (const [type, bubbles, Kind] of types) target.dispatchEvent(new Kind(type, { bubbles, cancelable: true, composed: true, view: window, pointerType: "mouse", ...init }));
    };
    const ENTER = [["pointerover", true, PointerEvent], ["pointerenter", false, PointerEvent], ["mouseover", true, MouseEvent], ["mouseenter", false, MouseEvent], ["pointermove", true, PointerEvent], ["mousemove", true, MouseEvent]];
    const LEAVE = [["pointerout", true, PointerEvent], ["pointerleave", false, PointerEvent], ["mouseout", true, MouseEvent], ["mouseleave", false, MouseEvent]];
    const saveAttributes = (el) => new Map(el.getAttributeNames().map((name) => [name, el.getAttribute(name)]));
    const putBack = (el, saved) => {
      for (const name of el.getAttributeNames()) if (!saved.has(name)) el.removeAttribute(name);
      for (const [name, value] of saved) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    };
    const span = (box) => `x ${round2(box.left)} to ${round2(box.right)} and y ${round2(box.top)} to ${round2(box.bottom)}`;
    for (const entry of declare.overlays) {
      const triggers = [...document.querySelectorAll(entry.trigger)];
      if (!triggers.length) { noMatch("audit.overlay-room", entry.trigger, "declare.overlays trigger selector"); continue; }
      overlayRoom.checked += 1;
      const trigger = triggers.find(live);
      if (!trigger) {
        failed("audit.overlay-room", triggers[0], { selector: entry.trigger, expected: "a visible trigger", actual: `${triggers.length === 1 ? "the trigger is" : `all ${triggers.length} matches are`} not visible`, message: `the overlay trigger ${entry.trigger} is not visible`, fix: FIX.overlayTrigger });
        continue;
      }
      const bars = [];
      let barMissing = false;
      for (const selector of entry.sticky) {
        const found = [...document.querySelectorAll(selector)];
        if (!found.length) { noMatch("audit.overlay-room", selector, "declare.overlays sticky selector"); barMissing = true; }
        else bars.push(...found.filter(live).map((el) => ({ el, selector })));
      }
      if (barMissing) continue;
      const previousFocus = document.activeElement;
      const savedTrigger = saveAttributes(trigger);
      const savedOverlays = new Map([...document.querySelectorAll(entry.overlay)].map((el) => [el, saveAttributes(el)]));
      const motionOff = document.createElement("style");
      motionOff.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }";
      const outcome = { overlay: null, missing: false, transformed: null, outside: null, covered: [] };
      let overlay = null;
      try {
        document.head.append(motionOff);
        const at = boxOf(trigger);
        const where = { clientX: at.left + at.width / 2, clientY: at.top + at.height / 2 };
        if (entry.action === "hover") say(trigger, ENTER, where);
        else if (entry.action === "focus") {
          trigger.focus({ preventScroll: true });
          if (document.activeElement !== trigger) trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true, composed: true }));
        } else trigger.click();
        const opened = performance.now() + OVERLAY_WAIT_MS;
        while (performance.now() < opened && !(overlay = firstLive(entry.overlay))) await waitMs(25);
        if (overlay) {
          const stable = performance.now() + OVERLAY_WAIT_MS;
          let last = JSON.stringify(boxOf(overlay));
          while (performance.now() < stable) {
            await waitMs(25);
            const now = JSON.stringify(boxOf(overlay));
            if (now === last) break;
            last = now;
          }
          const turned = [trigger, overlay].find((el) => getComputedStyle(el).transform !== "none");
          if (turned) outcome.transformed = `${turned === overlay ? "the overlay" : "the trigger"} has transform ${getComputedStyle(turned).transform}`;
          else {
            const box = boxOf(overlay);
            const slack = tolerance.roomPx;
            if (box.left < -slack || box.top < -slack || box.right > viewport.width + slack || box.bottom > viewport.height + slack) outcome.outside = span(box);
            for (const bar of bars) {
              const barBox = boxOf(bar.el);
              const across = Math.min(box.right, barBox.right) - Math.max(box.left, barBox.left);
              const down = Math.min(box.bottom, barBox.bottom) - Math.max(box.top, barBox.top);
              if (across > slack && down > slack) outcome.covered.push({ ...bar, depth: round2(down), box: span(barBox) });
            }
            outcome.box = span(box);
          }
        } else outcome.missing = [...document.querySelectorAll(entry.overlay)].length === 0 ? "none" : "hidden";
      } finally {
        try {
          if (overlay?.matches(":popover-open")) overlay.hidePopover();
          if (overlay instanceof HTMLDialogElement && overlay.open) overlay.close();
        } catch { /* the page's own close handler already ran */ }
        if (entry.action === "hover") say(trigger, LEAVE);
        else if (entry.action === "focus") {
          if (document.activeElement === trigger) trigger.blur();
          trigger.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
          if (previousFocus && previousFocus !== document.body && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
        } else if (live(overlay)) {
          for (const type of ["keydown", "keyup"]) (document.activeElement || document).dispatchEvent(new KeyboardEvent(type, { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
          await waitMs(25);
          if (live(overlay)) trigger.click();
        }
        putBack(trigger, savedTrigger);
        for (const [el, saved] of savedOverlays) putBack(el, saved);
        motionOff.remove();
        void document.body.offsetWidth;
      }
      // Recorded after the page is back as found: selectorOf reads the id the action may have changed.
      if (outcome.missing === "none") { noMatch("audit.overlay-room", entry.overlay, "declare.overlays overlay selector"); continue; }
      if (outcome.missing) {
        failed("audit.overlay-room", trigger, { selector: entry.overlay, expected: `the overlay visible after ${entry.action} on ${entry.trigger}`, actual: "the overlay matches an element that stays hidden", message: `the overlay ${entry.overlay} did not appear after ${entry.action}`, fix: FIX.overlayNever });
        continue;
      }
      if (outcome.transformed) {
        unresolved("audit.overlay-room", trigger, { selector: entry.overlay, expected: `a box measurable without a transform for ${entry.overlay}`, actual: outcome.transformed, message: "the overlay cannot be judged: a transform is set, and a transform changes the measured box without changing the layout", fix: FIX.overlayTransform });
        continue;
      }
      if (outcome.outside) failed("audit.overlay-room", trigger, { selector: entry.overlay, expected: `the overlay inside the ${viewport.width}x${viewport.height} viewport after ${entry.action}`, actual: `the overlay spans ${outcome.outside}`, message: "the overlay leaves the viewport", fix: FIX.overlayOutside });
      for (const bar of outcome.covered) {
        failed("audit.overlay-room", trigger, { selector: entry.overlay, expected: `no overlap with the sticky bar ${bar.selector} by more than ${tolerance.roomPx}px`, actual: `the overlay (${outcome.box}) overlaps ${bar.selector} (${bar.box}) by ${bar.depth}px`, message: `the overlay overlaps the sticky bar ${bar.selector}`, related: bar.el, fix: FIX.overlaySticky });
      }
    }
  }

  // ---- audit.transition-continuity: how a declared state change moves between its start and its end.
  // The third measurement that changes the page, so it runs after audit.overlay-room; audit.metamorphic runs after it, last. The action
  // is sent as events from the page (as in overlay-room). The animations the action starts are paused
  // and seeked, never timed: for i = 0..20 every one is set to i/20 of the longest end time, layout is
  // forced, and the declared boxes are read, so the same page gives the same numbers on every run. A
  // box is read through getBoundingClientRect, transform included: the transform is what is sampled.
  // Motion a script writes per frame has no animation to seek and is indeterminate. The page is put
  // back in a `finally`: animations cancelled, attributes and focus restored. Whether the motion feels
  // continuous stays Visual; the numbers (maxStepPx, endShiftPx, originMaxPx, retrace) are the probe's.
  const transitionContinuity = checks["audit.transition-continuity"];
  transitionContinuity.declared = declare.transitions.length > 0;
  if (transitionContinuity.declared) {
    await document.fonts.ready;
    const STEPS = 20; // the moments a transition is read at, after the one before the action
    const FRAME_WAIT_MS = 250; // the longest a frame may take to arrive
    const AT_REST_PX = 0.01; // a box that moves less than this between two frames is not moving
    const SPATIAL = /^(?:transform|translate|scale|rotate|perspective|width|height|min-width|min-height|max-width|max-height|block-size|inline-size|top|right|bottom|left|inset(?:-.+)?|margin(?:-.+)?|padding(?:-.+)?|flex-basis|grid-template-(?:rows|columns)|font-size|gap|row-gap|column-gap)$/;
    const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const nextFrame = () => Promise.race([new Promise((resolve) => requestAnimationFrame(() => resolve())), waitMs(FRAME_WAIT_MS)]);
    const live = (el) => Boolean(el?.isConnected) && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
    const edges = (el) => { const box = el.getBoundingClientRect(); return [box.left, box.top, box.right, box.bottom]; };
    const apart = (a, b) => a.reduce((largest, value, at) => Math.max(largest, Math.abs(value - b[at])), 0);
    // The same arithmetic as tools/room-model stepContinuity, retraces and easesOut (the page cannot require it).
    const largestStep = (path) => path.slice(1).reduce((best, box, at) => { const step = apart(path[at], box); return step > best.step ? { step, index: at + 1 } : best; }, { step: 0, index: 1 });
    const worstMirror = (forward, backward) => forward.reduce((worst, box, at) => { const gap = apart(box, backward[forward.length - 1 - at]); return gap > worst.gap ? { gap, index: at } : worst; }, { gap: 0, index: 0 });
    const KEYWORDS = { linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], "ease-in": [0.42, 0, 1, 1], "ease-out": [0, 0, 0.58, 1], "ease-in-out": [0.42, 0, 0.58, 1] };
    const curveOf = (text) => {
      const named = KEYWORDS[String(text).trim().toLowerCase()];
      if (named) return named;
      const match = /^cubic-bezier\(\s*([^,()\s]+)\s*,\s*([^,()\s]+)\s*,\s*([^,()\s]+)\s*,\s*([^,()\s]+)\s*\)$/i.exec(String(text).trim());
      const points = match ? match.slice(1).map(Number) : [];
      return points.length === 4 && points.every(Number.isFinite) && points[0] >= 0 && points[0] <= 1 && points[2] >= 0 && points[2] <= 1 ? points : null;
    };
    const legSlope = (legs) => { const [x, y] = legs.find(([dx, dy]) => dx !== 0 || dy !== 0); return x === 0 ? (y > 0 ? Infinity : -Infinity) : y / x; };
    const startsFaster = ([x1, y1, x2, y2]) => {
      const start = legSlope([[x1, y1], [x2 - x1, y2 - y1], [1 - x2, 1 - y2]]);
      const end = legSlope([[1 - x2, 1 - y2], [x2 - x1, y2 - y1], [x1, y1]]);
      if (start === end) return false;
      if (!Number.isFinite(start) || !Number.isFinite(end)) return start > end;
      return start - end > 1e-9 * Math.max(1, Math.abs(start), Math.abs(end));
    };
    const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    const propertiesOf = (animation) => {
      if (animation.transitionProperty) return [animation.transitionProperty];
      const names = new Set();
      for (const frame of animation.effect?.getKeyframes?.() || []) for (const name of Object.keys(frame)) if (!["offset", "easing", "composite", "computedOffset"].includes(name)) names.add(kebab(name));
      return [...names];
    };
    const easingOf = (animation) => {
      const timing = animation.effect.getTiming().easing;
      if (timing !== "linear" || !(animation instanceof CSSAnimation)) return timing;
      return animation.effect.getKeyframes().find((frame) => frame.easing)?.easing ?? timing;
    };
    const lengthOf = (animation) => { const end = animation.effect?.getComputedTiming().endTime; return typeof end === "number" && Number.isFinite(end) ? end : 0; };
    const identity = (value) => value === "none" || (/^matrix\(/.test(value) && value.slice(7, -1).split(",").map(Number).every((number, at) => Math.abs(number - [1, 0, 0, 1, 0, 0][at]) < 0.001));
    const say = (target, types, init = {}) => {
      for (const [type, bubbles, Kind] of types) target.dispatchEvent(new Kind(type, { bubbles, cancelable: true, composed: true, view: window, pointerType: "mouse", ...init }));
    };
    const ENTER = [["pointerover", true, PointerEvent], ["pointerenter", false, PointerEvent], ["mouseover", true, MouseEvent], ["mouseenter", false, MouseEvent], ["pointermove", true, PointerEvent], ["mousemove", true, MouseEvent]];
    const LEAVE = [["pointerout", true, PointerEvent], ["pointerleave", false, PointerEvent], ["mouseout", true, MouseEvent], ["mouseleave", false, MouseEvent]];
    const perform = (action, el) => {
      if (action === "hover") { const at = el.getBoundingClientRect(); say(el, ENTER, { clientX: at.left + at.width / 2, clientY: at.top + at.height / 2 }); }
      else if (action === "focus") {
        el.focus({ preventScroll: true });
        if (document.activeElement !== el) el.dispatchEvent(new FocusEvent("focusin", { bubbles: true, composed: true }));
      } else el.click();
    };
    const undo = (action, el) => {
      if (action === "hover") say(el, LEAVE);
      else if (action === "focus") {
        if (document.activeElement === el) el.blur();
        el.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
      } else el.click();
    };
    const attributesOf = (el) => new Map(el.getAttributeNames().map((name) => [name, el.getAttribute(name)]));
    const putBack = (el, saved) => {
      for (const name of el.getAttributeNames()) if (!saved.has(name)) el.removeAttribute(name);
      for (const [name, value] of saved) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    };
    // An ancestor that clips (overflow hidden or clip) cuts a box that lies outside its padding box.
    const clippedBy = (el) => {
      const box = el.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return null;
      for (let up = el.parentElement; up && up !== root; up = up.parentElement) {
        const style = getComputedStyle(up);
        const cut = (value) => value === "hidden" || value === "clip";
        const at = up.getBoundingClientRect();
        const slack = tolerance.roomPx;
        const left = at.left + up.clientLeft;
        const top = at.top + up.clientTop;
        const outX = cut(style.overflowX) && (box.left < left - slack || box.right > left + up.clientWidth + slack);
        const outY = cut(style.overflowY) && (box.top < top - slack || box.bottom > top + up.clientHeight + slack);
        if (outX || outY) return up;
      }
      return null;
    };
    const percent = (index) => `${round2(((index - 1) / STEPS) * 100)}%`;
    const moment = (index) => (index === 0 ? "before the action" : percent(index));

    for (const entry of declare.transitions) {
      const selectors = [entry.target, ...entry.neighbours];
      const missing = [["trigger", entry.trigger], ["target", entry.target], ...entry.neighbours.map((value) => ["neighbours", value]), ...(entry.anchor ? [["anchor", entry.anchor]] : []), ...(entry.reverse ? [["reverse", entry.reverse]] : [])].filter(([, value]) => !document.querySelector(value));
      for (const [field, value] of missing) noMatch("audit.transition-continuity", value, `declare.transitions ${field} selector`);
      if (missing.length) continue;
      transitionContinuity.checked += 1;
      const trigger = [...document.querySelectorAll(entry.trigger)].find(live);
      if (!trigger) {
        failed("audit.transition-continuity", document.querySelector(entry.trigger), { selector: entry.trigger, expected: "a visible trigger", actual: "the trigger is not visible", message: `the transition trigger ${entry.trigger} is not visible`, fix: FIX.transitionTrigger });
        continue;
      }
      const tracked = selectors.map((selector) => document.querySelector(selector));
      const anchor = entry.anchor ? document.querySelector(entry.anchor) : null;
      const saved = new Map([...document.querySelectorAll("*")].map((el) => [el, attributesOf(el)]));
      const previousFocus = document.activeElement;
      const wasLive = live(tracked[0]);
      const problems = [];
      const problem = (status, selector, expected, actual, message, fix) => problems.push({ status, selector, expected, actual, message, fix });
      const now = () => tracked.map(edges);
      // A transition still running from an earlier reading (overlay-room's put-back starts one) would be paused
      // half way and hide the change it is reversed by: running ones that end are taken to their end first, the
      // endless ones are held and run again after.
      for (const animation of document.getAnimations()) if (animation.playState === "running" && lengthOf(animation) > 0) try { animation.finish(); } catch { /* it ends on its own */ }
      void document.body.offsetWidth;
      let seen = new Set(document.getAnimations());
      const paused = [...seen].filter((animation) => animation.playState === "running");
      for (const animation of paused) try { animation.pause(); } catch { /* an animation that cannot be paused keeps running */ }
      const fresh = () => document.getAnimations().filter((animation) => !seen.has(animation));
      const hold = (list) => { for (const animation of list) try { animation.pause(); } catch { /* infinite and reversed ones stay as they are */ } };
      const settle = (list) => { for (const animation of list) try { animation.finish(); } catch { /* an animation that cannot finish is cancelled with the rest */ } void document.body.offsetWidth; };
      // Runs one interaction and returns the animations it started; when it started none, waits two frames
      // for a handler that applies its change on the next one.
      const play = async (interaction) => {
        seen = new Set(document.getAnimations());
        interaction();
        void document.body.offsetWidth;
        const frames = [now()];
        let moving = fresh();
        let seekable = moving.filter((animation) => lengthOf(animation) > 0);
        for (let tick = 0; tick < 2 && !seekable.length; tick += 1) {
          await nextFrame();
          frames.push(now());
          moving = fresh();
          seekable = moving.filter((animation) => lengthOf(animation) > 0);
        }
        return { moving, seekable, frames, total: Math.max(0, ...seekable.map(lengthOf)) };
      };
      // The boxes at 0, 1/20, ... 20/20 of the run, with every animation of it held at that moment.
      const seek = (run) => {
        hold(run.moving);
        const path = [];
        for (let i = 0; i <= STEPS; i += 1) {
          for (const animation of run.seekable) animation.currentTime = (i / STEPS) * run.total;
          void document.body.offsetWidth;
          path.push(now());
        }
        return path;
      };
      const original = new Set(seen);
      const measureEntry = async () => {
        const before = now();
        const clippedBefore = tracked.map((el) => clippedBy(el));
        const forwardRun = await play(() => perform(entry.action, trigger));
        if (!forwardRun.seekable.length) {
          const motion = forwardRun.frames.slice(1).map((frame, at) => frame.some((box, index) => apart(box, forwardRun.frames[at][index]) > AT_REST_PX));
          const jump = Math.max(...before.map((box, index) => apart(box, forwardRun.frames[forwardRun.frames.length - 1][index])));
          if (motion.length === 2 && motion.every(Boolean)) problem("indeterminate", entry.target, `an animation of the browser started by ${entry.action} on ${entry.trigger}`, "no animation runs and the boxes move on each of two frames", "the transition cannot be judged: it is driven by script, not by an animation the audit can seek", FIX.transitionScripted);
          else problem("failed", entry.target, `an animation of the browser started by ${entry.action} on ${entry.trigger}`, jump > tolerance.roomPx ? `no animation runs; the boxes change by ${round2(jump)}px at once` : "no animation runs and no declared box changes", "the state change has no transition", FIX.transitionNever);
          return;
        }
        const forward = seek(forwardRun);
        const end = forward[STEPS];
        const relevant = forwardRun.seekable.filter((animation) => tracked.some((el) => animation.effect.target && el.contains(animation.effect.target)));
        // Not only opacity: a box that changes needs an animation of position, size or a transform.
        const changed = tracked.some((el, index) => apart(before[index], end[index]) > tolerance.roomPx);
        const animated = [...new Set(relevant.flatMap(propertiesOf))];
        if (changed && !animated.some((name) => SPATIAL.test(name))) problem("failed", entry.target, "an animation of a transform, a size or a position property where a box changes", `the box changes and ${animated.length ? `only ${animated.join(", ")} is animated` : "nothing on the target or its neighbours is animated"}`, "the box changes but its movement is not animated", FIX.transitionOpacity);
        // Neighbours continuous: the largest step of each between two moments.
        tracked.forEach((el, index) => {
          if (!index) return;
          const { step, index: at } = largestStep([before[index], ...forward.map((sampled) => sampled[index])]);
          if (step > entry.maxStepPx) problem("failed", selectors[index], `no step above ${entry.maxStepPx}px between two neighbouring moments of the ${STEPS} the transition is read at`, `${selectors[index]} steps ${round2(step)}px between ${moment(at - 1)} and ${moment(at)}`, `the neighbour ${selectors[index]} jumps by ${round2(step)}px`, FIX.transitionStep);
        });
        if (entry.endShiftPx !== null) {
          tracked.forEach((el, index) => {
            if (!index) return;
            const shift = end[index][1] - before[index][1];
            if (Math.abs(shift - entry.endShiftPx) > tolerance.roomPx) problem("failed", selectors[index], `the end shift ${round2(entry.endShiftPx)}px within ${tolerance.roomPx}px`, `${selectors[index]} ends ${round2(shift)}px from where it started`, `the neighbour ${selectors[index]} ends ${round2(Math.abs(shift - entry.endShiftPx))}px away from the declared shift`, FIX.transitionShift);
            const cut = clippedBefore[index] ? null : clippedBy(el);
            if (cut) problem("failed", selectors[index], "the neighbour inside every clipping ancestor at the end", `${selectors[index]} is cut by an ancestor with overflow hidden at the end`, `the neighbour ${selectors[index]} is clipped`, FIX.transitionClipped);
          });
        }
        if (anchor) {
          const style = getComputedStyle(tracked[0]);
          if (!identity(style.transform)) problem("indeterminate", entry.target, "an element without a transform at the end", `the target ends with transform ${style.transform}`, "the origin cannot be read: a transform remains at the end", FIX.transitionOriginTransform);
          else {
            const [x, y] = style.transformOrigin.split(/\s+/).map(parseFloat);
            const box = tracked[0].getBoundingClientRect();
            const at = anchor.getBoundingClientRect();
            const far = Math.hypot(box.left + x - (at.left + at.width / 2), box.top + y - (at.top + at.height / 2));
            if (far > entry.originMaxPx) problem("failed", entry.target, `the transform origin within ${entry.originMaxPx}px of the centre of ${entry.anchor}`, `the transform origin is ${round2(far)}px from the centre of ${entry.anchor}`, "the transition does not start at its anchor", FIX.transitionOrigin);
          }
        }
        if (entry.requireEaseOut) {
          // One finding per element and curve, naming the properties that run on it (a discrete one such as visibility has no curve to read).
          const curves = new Map();
          for (const animation of relevant) {
            const names = propertiesOf(animation).filter((name) => name === "opacity" || SPATIAL.test(name));
            if (!names.length) continue;
            const key = `${tracked.findIndex((el) => el.contains(animation.effect.target))} ${easingOf(animation)}`;
            curves.set(key, [...new Set([...(curves.get(key) || []), ...names])]);
          }
          for (const [key, names] of curves) {
            const text = key.slice(key.indexOf(" ") + 1);
            const name = `${names.join(", ")} on ${selectors[Number(key.slice(0, key.indexOf(" ")))]}`;
            const curve = curveOf(text);
            if (!curve) problem("indeterminate", entry.target, "a timing function the audit can read: a keyword or cubic-bezier()", `${name} uses ${text}`, `the easing ${text} cannot be judged`, FIX.transitionEaseUnread);
            else if (!startsFaster(curve)) problem("failed", entry.target, "a timing function that starts faster than it ends", `${name} uses ${text}, which does not start faster than it ends`, "the transition does not ease out", FIX.transitionEase);
          }
        }
        if (entry.reverse === null) return;
        settle(forwardRun.moving);
        const undoer = () => [...document.querySelectorAll(entry.reverse)].find(live);
        const first = undoer();
        if (!first) { problem("failed", entry.reverse, "the control that undoes the change visible in the changed state", "the reverse control is not visible after the action", `the reverse control ${entry.reverse} is not visible`, FIX.transitionReverse); return; }
        const backRun = await play(() => undo(entry.action, first));
        if (entry.retrace !== null) {
          if (!backRun.seekable.length) problem("failed", entry.target, "an animation that runs the entrance backwards", `no animation runs when ${entry.reverse} undoes the change`, "the way back has no transition", FIX.transitionRetrace);
          else {
            const backward = seek(backRun);
            tracked.forEach((el, index) => {
              const worst = worstMirror(forward.map((sampled) => sampled[index]), backward.map((sampled) => sampled[index]));
              if (worst.gap > entry.retrace) problem("failed", selectors[index], `the way back within ${entry.retrace}px of the entrance run backwards`, `${selectors[index]} is ${round2(worst.gap)}px from its forward path at ${percent(worst.index + 1)} of the way in`, `${selectors[index]} does not retrace its entrance`, FIX.transitionRetrace);
            });
          }
        }
        // Interruptible: the same change again, undone half way; the position at the moment of reversal
        // must be the position the moment before.
        settle(backRun.moving);
        const again = await play(() => perform(entry.action, trigger));
        if (!again.seekable.length) { problem("indeterminate", entry.target, "the action to animate again", `no animation runs when ${entry.action} on ${entry.trigger} is repeated`, "the interruption cannot be measured: the repeated action ran no animation", FIX.transitionAgain); return; }
        hold(again.moving);
        for (const animation of again.seekable) animation.currentTime = again.total / 2;
        void document.body.offsetWidth;
        const middle = now();
        const second = undoer();
        if (!second) { problem("failed", entry.reverse, "the control that undoes the change visible half way through it", "the reverse control is not visible half way", `the reverse control ${entry.reverse} is not visible half way`, FIX.transitionReverse); return; }
        const interrupt = await play(() => undo(entry.action, second));
        hold(interrupt.moving);
        for (const animation of interrupt.seekable) animation.currentTime = 0;
        void document.body.offsetWidth;
        const reversed = now();
        tracked.forEach((el, index) => {
          const step = apart(middle[index], reversed[index]);
          if (step > entry.maxStepPx) problem("failed", selectors[index], `no step above ${entry.maxStepPx}px at the moment of reversal`, `${selectors[index]} steps ${round2(step)}px when the change is reversed half way`, `${selectors[index]} jumps by ${round2(step)}px when the transition is interrupted`, FIX.transitionInterrupt);
        });
      };
      try {
        await measureEntry();
      } finally {
        try {
          if (entry.action === "click" && !wasLive && live(tracked[0])) {
            for (const type of ["keydown", "keyup"]) (document.activeElement || document).dispatchEvent(new KeyboardEvent(type, { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
            await waitMs(25);
            if (live(tracked[0])) trigger.click();
          }
          if (tracked[0].matches(":popover-open")) tracked[0].hidePopover();
          if (tracked[0] instanceof HTMLDialogElement && tracked[0].open) tracked[0].close();
        } catch { /* the page's own close handler already ran */ }
        if (entry.action === "hover") say(trigger, LEAVE);
        else if (entry.action === "focus") {
          if (document.activeElement === trigger) trigger.blur();
          trigger.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
        }
        if (previousFocus && previousFocus !== document.body && previousFocus.isConnected && document.activeElement !== previousFocus) previousFocus.focus({ preventScroll: true });
        // What the action started is cancelled, and again after the attributes are back: putting them back
        // starts the transitions that run to the state before.
        const cancelStarted = () => { for (const animation of document.getAnimations()) if (!original.has(animation)) try { animation.cancel(); } catch { /* already gone */ } };
        cancelStarted();
        for (const [el, attributes] of saved) putBack(el, attributes);
        void document.body.offsetWidth;
        cancelStarted();
        // A handler that applies its change on a later frame (a requestAnimationFrame toggle, a script that
        // moves a box frame by frame) can land after the put-back, most often on a loaded machine: put back
        // what moved until two frames pass with nothing moving, for at most SETTLE_MS.
        const SETTLE_MS = 3000;
        for (const until = performance.now() + SETTLE_MS; performance.now() < until;) {
          await nextFrame();
          await nextFrame();
          const moved = [...saved].filter(([el, attributes]) => el.isConnected && (el.getAttributeNames().length !== attributes.size || [...attributes].some(([name, value]) => el.getAttribute(name) !== value)));
          if (!moved.length) break;
          for (const [el, attributes] of moved) putBack(el, attributes);
          void document.body.offsetWidth;
          cancelStarted();
        }
        for (const animation of paused) try { animation.play(); } catch { /* an animation that finished meanwhile */ }
      }
      // Recorded after the page is back as found: selectorOf reads the id the action may have changed.
      for (const item of problems) {
        const report = item.status === "failed" ? failed : unresolved;
        report("audit.transition-continuity", trigger, { selector: item.selector, expected: item.expected, actual: item.actual, message: item.message, fix: item.fix });
      }
    }
  }

  // ---- audit.metamorphic: the page compared with itself under a change the probe declares. The fourth
  // measurement that changes the page, so it runs after audit.transition-continuity, last. Every relation
  // reads boxes with getBoundingClientRect (a transform is what is compared) after the page's fonts are
  // ready, with transitions and animations switched off, and puts the page back in a `finally`: every
  // attribute of every element, the text it replaced (the same child nodes, so the markup is byte for
  // byte what it was) and the style sheet that switches motion off. The attribute values and the strings
  // are the probe's own; the check supplies none and decides no number: the slack is tolerances.roomPx.
  // Whether the page looks right under the change stays Visual.
  const metamorphic = checks["audit.metamorphic"];
  metamorphic.declared = declare.metamorphic.length > 0;
  if (metamorphic.declared) {
    await document.fonts.ready;
    const FRAME_WAIT_MS = 250; // the longest a frame may take to arrive; the wait ends when it does
    const nextFrame = () => Promise.race([new Promise((resolve) => requestAnimationFrame(() => resolve())), new Promise((resolve) => setTimeout(resolve, FRAME_WAIT_MS))]);
    const slack = tolerance.roomPx;
    const boxOf = (el) => { const rect = el.getBoundingClientRect(); return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }; };
    const where = (box) => `x ${round2(box.left)} to ${round2(box.right)} and y ${round2(box.top)} to ${round2(box.bottom)}`;
    // The same arithmetic as tools/room-model rectsEqual, overlapArea, containsRect and orderedNonDecreasing
    // (the page cannot require it); the tests hold the two together.
    const EDGES = ["left", "top", "right", "bottom"];
    const equal = (a, b) => EDGES.every((edge) => Math.abs(a[edge] - b[edge]) <= slack);
    const contains = (outer, inner) => inner.left >= outer.left - slack && inner.top >= outer.top - slack && inner.right <= outer.right + slack && inner.bottom <= outer.bottom + slack;
    const meet = (a, b) => ({ width: Math.min(a.right, b.right) - Math.max(a.left, b.left), height: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) });
    // Two boxes overlap when they share more than the slack in both directions (so the area of the overlap of
    // both boxes drawn in by half the slack is above 0); the area reported is the whole of it.
    const overlap = (a, b) => { const { width, height } = meet(a, b); return width > slack && height > slack ? width * height : 0; };
    const ordered = (series) => { let largest = series[0]; for (const next of series) { if (next < largest - slack) return false; if (next > largest) largest = next; } return true; };
    const attributesOf = (el) => new Map(el.getAttributeNames().map((name) => [name, el.getAttribute(name)]));
    const putBack = (el, saved) => {
      for (const name of el.getAttributeNames()) if (!saved.has(name)) el.removeAttribute(name);
      for (const [name, value] of saved) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    };
    const preview = (text) => { const letters = [...text]; return JSON.stringify(letters.length > 40 ? `${letters.slice(0, 40).join("")}...` : text); };
    const PADDING = ["padding-top", "padding-right", "padding-bottom", "padding-left"];
    const GAPS = ["row-gap", "column-gap"];

    for (const entry of declare.metamorphic) {
      const matched = [...document.querySelectorAll(entry.selector)];
      if (!matched.length) { noMatch("audit.metamorphic", entry.selector, "declare.metamorphic selector"); continue; }
      const containers = entry.relation === "text-fits" ? matched.map((el) => el.parentElement?.closest(entry.container) ?? null) : [];
      if (containers.includes(null)) { noMatch("audit.metamorphic", entry.container, "declare.metamorphic container selector (an ancestor of every match)"); continue; }
      metamorphic.checked += 1;
      const problems = [];
      const problem = (status, el, expected, actual, message, fix) => problems.push({ status, el, expected, actual, message, fix });
      if (matched.length > MAX_ELEMENTS) {
        problem("indeterminate", matched[0], `at most ${MAX_ELEMENTS} elements matching ${entry.selector}`, `${matched.length} elements match`, "the relation cannot be judged: the selector matches more elements than one audit measures", FIX.metamorphicMany);
        for (const item of problems) unresolved("audit.metamorphic", item.el, { expected: item.expected, actual: item.actual, message: item.message, fix: item.fix });
        continue;
      }
      const saved = new Map([...document.querySelectorAll("*")].map((el) => [el, attributesOf(el)]));
      const motionOff = document.createElement("style");
      motionOff.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }";
      const originals = new Map();
      const reflow = () => { void document.body.offsetWidth; };
      const setRoot = (value) => { root.setAttribute(entry.attribute, value); reflow(); };
      const nameOf = (el) => selectorOf(el);
      const measureEntry = async () => {
        if (entry.relation === "theme-invariant") {
          const reads = entry.values.map((value) => { setRoot(value); return matched.map(boxOf); });
          let differing = 0;
          let first = null;
          matched.forEach((el, at) => {
            let found = null;
            for (let i = 0; i < entry.values.length && !found; i += 1) for (let j = i + 1; j < entry.values.length && !found; j += 1) if (!equal(reads[i][at], reads[j][at])) found = { i, j };
            if (!found) return;
            differing += 1;
            first ||= { el, at, ...found };
          });
          if (first) {
            const { el, at, i, j } = first;
            problem("failed", el, `${entry.selector} boxes equal across ${entry.attribute} = ${entry.values.join(", ")} within ${slack}px`, `a box differs between ${entry.attribute}="${entry.values[i]}" (${where(reads[i][at])}) and ${entry.attribute}="${entry.values[j]}" (${where(reads[j][at])})${differing > 1 ? `; ${differing - 1} more ${differing === 2 ? "element differs" : "elements differ"}` : ""}`, `the box moves when ${entry.attribute} changes from ${entry.values[i]} to ${entry.values[j]}`, FIX.metamorphicTheme);
          }
        } else if (entry.relation === "idempotent") {
          const first = matched.map(boxOf);
          reflow();
          const second = matched.map(boxOf);
          await nextFrame();
          await nextFrame();
          const third = matched.map(boxOf);
          let differing = 0;
          let found = null;
          matched.forEach((el, at) => {
            const stage = !equal(first[at], second[at]) ? [first, second, "after a forced reflow"] : !equal(second[at], third[at]) ? [second, third, "two frames later"] : null;
            if (!stage) return;
            differing += 1;
            found ||= { el, at, stage };
          });
          if (found) {
            const { el, at, stage: [before, after, when] } = found;
            problem("failed", el, `${entry.selector} boxes equal when read twice with nothing done, within ${slack}px`, `a box reads ${where(before[at])} and then ${where(after[at])} ${when}${differing > 1 ? `; ${differing - 1} more ${differing === 2 ? "element differs" : "elements differ"}` : ""}`, "the box changes between two reads with nothing done", FIX.metamorphicIdle);
          }
        } else if (entry.relation === "text-fits") {
          const shown = matched.map((el, at) => ({ el, container: containers[at] })).filter(({ el }) => visible(el));
          if (!shown.length) return problem("indeterminate", matched[0], `a visible element matching ${entry.selector}`, "no match is visible", "the relation cannot be judged: no matching element has a box", FIX.metamorphicHidden);
          const turned = shown.find(({ container }) => getComputedStyle(container).transform !== "none");
          if (turned) return problem("indeterminate", turned.container, `a container measurable without a transform for ${entry.container}`, `the container has transform ${getComputedStyle(turned.container).transform}`, "the box cannot be judged: a transform is set on the container, and a transform changes the measured box without changing the layout", FIX.metamorphicContainer);
          if (shown.some(({ el }, at) => shown.some((other, to) => to !== at && el.contains(other.el)))) return problem("indeterminate", shown[0].el, `${entry.selector} matches that do not contain one another`, "one match contains another", "the text cannot be replaced: a match contains another match", FIX.metamorphicNested);
          for (const { el } of shown) originals.set(el, [...el.childNodes]);
          for (const text of entry.texts) {
            for (const { el } of shown) el.textContent = text;
            reflow();
            const boxes = shown.map(({ el }) => boxOf(el));
            const frames = shown.map(({ container }) => boxOf(container));
            const outside = shown.map((_, at) => at).filter((at) => !contains(frames[at], boxes[at]));
            if (outside.length) {
              const at = outside[0];
              problem("failed", shown[at].el, `${entry.selector} inside ${entry.container} for the text ${preview(text)}`, `the element spans ${where(boxes[at])}, outside its container ${where(frames[at])}${outside.length > 1 ? `; ${outside.length - 1} more` : ""}`, `the element leaves its container for the text ${preview(text)}`, FIX.metamorphicOutside);
            }
            let hit = null;
            let hits = 0;
            for (let at = 0; at < shown.length; at += 1) for (let to = at + 1; to < shown.length; to += 1) {
              if (shown[at].el.parentElement !== shown[to].el.parentElement) continue;
              const area = overlap(boxes[at], boxes[to]);
              if (area > 0) { hits += 1; hit ||= { at, to, area }; }
            }
            if (hit) {
              problem("failed", shown[hit.at].el, `${entry.selector} elements that do not overlap, by more than ${slack}px, for the text ${preview(text)}`, `the element (${where(boxes[hit.at])}) overlaps the next one (${where(boxes[hit.to])}) over ${round2(hit.area)}px2${hits > 1 ? `; ${hits - 1} more ${hits === 2 ? "pair" : "pairs"}` : ""}`, `the element overlaps its sibling for the text ${preview(text)}`, FIX.metamorphicOverlap);
            }
          }
        } else {
          const NAMES = { height: ["height"], gap: GAPS, padding: PADDING }[entry.metric];
          const reads = entry.values.map((value) => {
            setRoot(value);
            return matched.map((el) => {
              const style = getComputedStyle(el);
              return NAMES.map((name) => {
                if (name === "height") return el.getBoundingClientRect().height;
                const raw = style.getPropertyValue(name).trim();
                if (raw === "normal" && /^(inline-)?(flex|grid)$/.test(style.display)) return 0;
                return /^-?[\d.]+(e[-+]?\d+)?px$/.test(raw) ? parseFloat(raw) : NaN;
              });
            });
          });
          const unread = matched.findIndex((_, at) => reads.some((read) => read[at].some((value) => !Number.isFinite(value))));
          if (unread >= 0) return problem("indeterminate", matched[unread], `a ${entry.metric} the audit can read for ${entry.selector} in every density`, `the ${entry.metric} of one element cannot be read as a length in px in one of ${entry.values.join(", ")}`, `the ${entry.metric} cannot be judged`, FIX.metamorphicDensityUnread);
          NAMES.forEach((name, n) => {
            const at = matched.findIndex((_, index) => !ordered(reads.map((read) => read[index][n])));
            if (at < 0) return;
            const series = reads.map((read) => read[at][n]);
            problem("failed", matched[at], `${name} of ${entry.selector} not smaller at a roomier density (${entry.values.join(" then ")}) by more than ${slack}px`, `${name} reads ${series.map((value, index) => `${round2(value)}px at ${entry.attribute}="${entry.values[index]}"`).join(", ")}`, `the ${name} gets smaller as the density gets roomier`, FIX.metamorphicDensity);
          });
        }
      };
      try {
        document.head.append(motionOff);
        await measureEntry();
      } finally {
        for (const [el, children] of [...originals].reverse()) el.replaceChildren(...children);
        for (const [el, attributes] of saved) putBack(el, attributes);
        reflow(); // the page is back while motion is still off, so putting it back starts no transition
        motionOff.remove();
        reflow();
      }
      // Recorded after the page is back as found: selectorOf reads the id the variation may have changed.
      for (const item of problems) (item.status === "failed" ? failed : unresolved)("audit.metamorphic", item.el, { selector: nameOf(item.el), expected: item.expected, actual: item.actual, message: item.message, fix: item.fix });
    }
  }

  // ---- Haz's measured rules that act on the page (H-04, H-14). Both scroll; H-14 also moves focus.
  // Scroll positions and focus are put back before anything is recorded, and smooth scrolling,
  // transitions and animations are switched off while they read.
  const actOff = document.createElement("style");
  actOff.textContent = "*, *::before, *::after { scroll-behavior: auto !important; transition: none !important; animation: none !important; }";
  const twoFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const scrollState = (el) => {
    const saved = [];
    for (let node = el; node; node = node.parentElement) saved.push([node, node.scrollLeft, node.scrollTop]);
    const page = [scrollX, scrollY];
    return () => {
      for (const [node, left, top] of saved) { node.scrollLeft = left; node.scrollTop = top; }
      scrollTo(page[0], page[1]);
    };
  };

  // audit.dead-zone: along each line of a declared list's items, points 1px apart from the first item's
  // start to the last item's end, through the middle of the band the items share, must each hit an item
  // (elementFromPoint; a ::before answers as its element). Haz's navigation: "dead zone 16 / 216 px",
  // then "0 / 272 px". The list is scrolled into view for the reading.
  const deadZone = checks["audit.dead-zone"];
  deadZone.declared = declare.hoverLists.length > 0;
  if (deadZone.declared) {
    for (const entry of declare.hoverLists) {
      const lists = [...document.querySelectorAll(entry.list)];
      if (!lists.length) { noMatch("audit.dead-zone", entry.list, "declare.hoverLists list"); continue; }
      if (!matchesSome(entry.items)) { noMatch("audit.dead-zone", entry.items, "declare.hoverLists items"); continue; }
      for (const list of lists.filter(visible)) {
        const items = [...list.querySelectorAll(entry.items)].filter((item) => visible(item) && hasBox(item));
        if (items.length < 2) continue;
        const restore = scrollState(list);
        const lines = [];
        try {
          document.head.append(actOff);
          list.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
          const boxes = items.map((item) => ({ item, rect: item.getBoundingClientRect() }));
          const shared = (a, b, low, high) => Math.min(a[high], b[high]) - Math.max(a[low], b[low]) > 0;
          const row = shared(boxes[0].rect, boxes[1].rect, "top", "bottom");
          const [low, high, crossLow, crossHigh] = row ? ["left", "right", "top", "bottom"] : ["top", "bottom", "left", "right"];
          for (const box of boxes) {
            const line = lines.find((candidate) => shared(candidate.band, box.rect, crossLow, crossHigh));
            if (line) { line.boxes.push(box); line.band = { [crossLow]: Math.max(line.band[crossLow], box.rect[crossLow]), [crossHigh]: Math.min(line.band[crossHigh], box.rect[crossHigh]) }; }
            else lines.push({ boxes: [box], band: { [crossLow]: box.rect[crossLow], [crossHigh]: box.rect[crossHigh] } });
          }
          for (const line of lines) {
            if (line.boxes.length < 2) continue;
            const from = Math.min(...line.boxes.map((box) => box.rect[low]));
            const to = Math.max(...line.boxes.map((box) => box.rect[high]));
            const cross = (line.band[crossLow] + line.band[crossHigh]) / 2;
            const limit = row ? innerWidth : innerHeight;
            line.total = Math.floor(to - from);
            line.dead = [];
            line.unread = from < 0 || to > limit || cross < 0 || cross > (row ? innerHeight : innerWidth);
            if (line.unread) continue;
            for (let at = from + 0.5; at < to; at += 1) {
              const hit = row ? document.elementFromPoint(at, cross) : document.elementFromPoint(cross, at);
              if (!line.boxes.some(({ item }) => item === hit || item.contains(hit))) line.dead.push(at);
            }
          }
        } finally {
          actOff.remove();
          restore();
          await twoFrames(); // the page's own scroll handlers run before anything else is read
        }
        for (const line of lines.filter((candidate) => candidate.boxes.length >= 2)) {
          deadZone.checked += 1;
          if (line.unread) {
            unresolved("audit.dead-zone", list, { expected: "every point between the first and the last item on an item", actual: "the items do not fit on screen at this size", message: "the dead zone cannot be read: the line of items does not fit in the viewport", fix: FIX.deadZoneUnread });
            continue;
          }
          if (!line.dead.length) continue;
          const first = line.dead[0];
          failed("audit.dead-zone", list, {
            expected: "every point between the first and the last item on an item",
            actual: `dead zone ${line.dead.length} / ${line.total}px, the first at ${round2(first)}px`,
            message: `${line.dead.length} of ${line.total}px between the items reach no item`,
            fix: FIX.deadZone,
          });
        }
      }
    }
  }

  // audit.focus-obscured: each item of a declared scrolling row, once focused (focus scrolls it, honouring
  // scroll-padding), is clear of the declared covers (arrows, overlays) and, with fadePx, of the fade at
  // each edge the row can still scroll towards. Haz's scrollable tabs: keyboard focus skips the arrows and
  // the fade with scroll-padding. At most 50 items per row are focused; focus and scroll are put back.
  const focusObscured = checks["audit.focus-obscured"];
  focusObscured.declared = declare.scrollers.length > 0;
  if (focusObscured.declared) {
    const MAX_FOCUSED = 50;
    const shown = (el) => el.isConnected && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
    const previous = document.activeElement;
    for (const entry of declare.scrollers) {
      const containers = [...document.querySelectorAll(entry.container)];
      if (!containers.length) { noMatch("audit.focus-obscured", entry.container, "declare.scrollers container"); continue; }
      if (!matchesSome(entry.items)) { noMatch("audit.focus-obscured", entry.items, "declare.scrollers items"); continue; }
      for (const container of containers.filter(visible)) {
        const horizontal = container.scrollWidth > container.clientWidth + 1;
        if (!horizontal && container.scrollHeight <= container.clientHeight + 1) continue;
        const items = [...container.querySelectorAll(entry.items)].slice(0, MAX_FOCUSED);
        const restore = scrollState(container);
        const problems = [];
        try {
          document.head.append(actOff);
          for (const item of items) {
            item.focus({ focusVisible: true });
            if (document.activeElement !== item) { problems.push({ status: "indeterminate", el: item, actual: "the item does not take focus" }); continue; }
            await twoFrames();
            const rect = item.getBoundingClientRect();
            const style = getComputedStyle(container);
            const outer = container.getBoundingClientRect();
            const view = { left: outer.left + parseFloat(style.borderLeftWidth), top: outer.top + parseFloat(style.borderTopWidth) };
            Object.assign(view, { right: view.left + container.clientWidth, bottom: view.top + container.clientHeight });
            const hits = [];
            for (const selector of entry.covers) {
              for (const cover of document.querySelectorAll(selector)) {
                if (cover === item || cover.contains(item) || item.contains(cover) || !shown(cover)) continue;
                const box = cover.getBoundingClientRect();
                const width = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
                const height = Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top);
                if (width > tolerance.roomPx && height > tolerance.roomPx) hits.push(`${selector} covers ${round2(width)}x${round2(height)}px of it`);
              }
            }
            if (entry.fadePx !== null) {
              const [start, end, position, room, low, high] = horizontal ? ["left", "right", Math.abs(container.scrollLeft), container.scrollWidth - container.clientWidth, rect.left, rect.right] : ["top", "bottom", container.scrollTop, container.scrollHeight - container.clientHeight, rect.top, rect.bottom];
              if (position > 0.5 && low - view[start] < entry.fadePx - tolerance.roomPx) hits.push(`${round2(low - view[start])}px from the ${start} edge, inside its ${entry.fadePx}px fade`);
              if (position < room - 0.5 && view[end] - high < entry.fadePx - tolerance.roomPx) hits.push(`${round2(view[end] - high)}px from the ${end} edge, inside its ${entry.fadePx}px fade`);
            }
            if (rect.right <= view.left || rect.left >= view.right || rect.bottom <= view.top || rect.top >= view.bottom) hits.push("outside the scroll container's visible area");
            problems.push({ status: hits.length ? "failed" : "passed", el: item, actual: hits.join("; ") });
          }
        } finally {
          if (document.activeElement && document.activeElement !== previous) document.activeElement.blur();
          if (previous && previous !== document.body && typeof previous.focus === "function") previous.focus({ preventScroll: true });
          actOff.remove();
          restore();
          await twoFrames();
        }
        for (const problem of problems) {
          focusObscured.checked += 1;
          const expected = `clear of ${[...entry.covers, ...(entry.fadePx !== null ? [`a ${entry.fadePx}px fade`] : [])].join(", ")} once focused`;
          if (problem.status === "failed") failed("audit.focus-obscured", problem.el, { expected, actual: problem.actual, message: "the focused item is obscured", fix: FIX.focusObscured });
          else if (problem.status === "indeterminate") unresolved("audit.focus-obscured", problem.el, { expected, actual: problem.actual, message: "the item cannot be judged: it does not take focus", fix: FIX.focusUnread });
        }
      }
    }
  }

  // audit.state-contrast is measured by the state passes after this one; the driver puts their sum
  // here, and a summary that finds this placeholder instead rejects the row as incomplete.
  checks["audit.state-contrast"] = null;

  return {
    viewport,
    elements: elements.length,
    controls: controls.length,
    checks,
    contractErrors: [],
  };
}

// ---------- summary ----------

const viewportLabel = ({ width, height }) => `${width}x${height}`;

function readCheck(check, code, where) {
  const ok = isObject(check) && typeof check.declared === "boolean"
    && ["checked", "failedCount", "indeterminateCount"].every((key) => Number.isInteger(check[key]) && check[key] >= 0)
    && ["failed", "indeterminate"].every((key) => Array.isArray(check[key]));
  if (!ok) fail(SCOPE, `audit result ${where} has an incomplete ${code} check`);
  return check;
}

function checkStatus(check) {
  if (!check.declared) return "not-declared";
  if (check.failedCount) return "failed";
  if (check.indeterminateCount) return "indeterminate";
  return check.checked > 0 ? "passed" : "not-applicable";
}

// Whether the gate can hash what the page requested: a file inside the project (present or not;
// lineage binds a missing one as absent). Inline data:, blob: and about: never reach the log.
function bindable(url, project) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "file:") return false;
    resolveInside(project, fileURLToPath(parsed), "loaded page file", { scope: SCOPE });
    return true;
  } catch {
    return false;
  }
}

// Turns per-viewport page measurements and request logs into one audit row: a status per check
// per viewport, error findings for failed and indeterminate items, a hint for each optional check
// left not-declared, and any selector the page rejected (contract errors). Every URL in the
// viewport logs and the probe's whole `requests` log that the gate cannot hash is listed once, in
// request order, in one external-request finding that fails the row; `project` bounds the files.
function summarizeAudit(probeId, viewportResults, project, requests = [], options = {}) {
  if (!nonEmpty(probeId)) fail(SCOPE, "audit summary needs the probe id");
  if (!nonEmpty(project)) fail(SCOPE, `audit ${probeId} needs the project root that bounds the files its page may load`);
  if (!Array.isArray(viewportResults) || !viewportResults.length) fail(SCOPE, `audit ${probeId} has no viewport results`);
  const contractErrors = [];
  const coverage = [];
  const findings = [];
  const requested = new Set();
  for (const entry of viewportResults) {
    const viewport = { width: entry?.viewport?.width, height: entry?.viewport?.height };
    if (![viewport.width, viewport.height].every((size) => Number.isInteger(size) && size > 0)) fail(SCOPE, `audit ${probeId} has a viewport result without its viewport size`);
    const where = viewportLabel(viewport);
    const result = entry.result;
    if (!isObject(result)) fail(SCOPE, `audit ${probeId} at ${where} has no measurement`);
    if (Array.isArray(result.contractErrors) && result.contractErrors.length) {
      for (const message of result.contractErrors) if (!contractErrors.includes(message)) contractErrors.push(message);
      continue;
    }
    if (!isObject(result.checks) || Object.keys(result.checks).join() !== AUDIT_CODES.join()) fail(SCOPE, `audit ${probeId} at ${where} did not report exactly the ${AUDIT_CODES.length} audit checks`);
    if (!Array.isArray(entry.requests) || !entry.requests.every((url) => typeof url === "string")) fail(SCOPE, `audit ${probeId} at ${where} has no request log`);
    for (const url of entry.requests) requested.add(url);
    const checks = AUDIT_CODES.map((code) => {
      const check = readCheck(result.checks[code], code, `${probeId} at ${where}`);
      const status = checkStatus(check);
      const base = { severity: "error", probeId, viewport: where };
      for (const item of [...check.failed, ...check.indeterminate]) {
        findings.push({ code, ...base, selector: item.selector, expected: item.expected, actual: item.actual, message: `${where}: ${item.message}`, fix: item.fix, ...(item.related ? { related: item.related } : {}) });
      }
      return {
        code, status, checked: check.checked, failed: check.failedCount, indeterminate: check.indeterminateCount,
        ...(status === "not-declared" ? { hint: NOT_DECLARED_HINT[code] } : {}),
        ...(Array.isArray(check.notMeasured) && check.notMeasured.length ? { notMeasured: check.notMeasured.map(({ selector, actual }) => ({ selector, actual })) } : {}),
      };
    });
    // A probe that declares stress carries one stressed re-measurement per viewport; only what it
    // newly breaks in the overflow checks is reported (interaction-stress.cjs).
    let stress = null;
    if (options.stress) {
      const summary = summarizeStress(probeId, where, result.checks, entry.stress, readCheck);
      if (summary.contractErrors) {
        for (const message of summary.contractErrors) if (!contractErrors.includes(message)) contractErrors.push(message);
        continue;
      }
      stress = summary.coverage;
      findings.push(...summary.findings);
    }
    // A probe that declares layoutShift carries one cold-load recording per viewport.
    let layoutShift = null;
    if (options.layoutShift) {
      const summary = summarizeLayoutShift(probeId, where, entry.layoutShift);
      layoutShift = summary.coverage;
      findings.push(...summary.findings);
    }
    coverage.push({ viewport, elements: result.elements, checks, ...(stress ? { stress } : {}), ...(layoutShift ? { layoutShift } : {}) });
  }
  if (!Array.isArray(requests) || !requests.every((url) => typeof url === "string")) fail(SCOPE, `audit ${probeId} has no request log`);
  for (const url of requests) requested.add(url);
  const unbound = [...requested].filter((url) => !bindable(url, project));
  if (unbound.length) {
    const urls = unbound.slice(0, MAX_LISTED_URLS);
    // `actual` repeats the URLs because the gate record keeps a finding's string fields only.
    findings.push({ code: "external-request", severity: "error", probeId, message: `${unbound.length} request${unbound.length === 1 ? "" : "s"} went outside the project`, expected: "only files inside the project, or inline data: and blob: resources", actual: urls.join(", "), fix: EXTERNAL_FIX, urls });
  }
  // not-declared is reported, never passed and never failing; only an optional check can be it.
  const settled = (check) => PASSING.includes(check.status) || (check.status === "not-declared" && OPTIONAL_CODES.includes(check.code));
  const status = !contractErrors.length && !unbound.length && coverage.length === viewportResults.length && coverage.every((entry) => entry.checks.every(settled) && (!entry.stress || PASSING.includes(entry.stress.status)) && (!entry.layoutShift || entry.layoutShift.status === "passed")) ? "passed" : "failed";
  return { status, coverage, findings, contractErrors };
}

module.exports = { AUDIT_CODES, OPTIONAL_CODES, AUDIT_DEFAULTS, EXTERNAL_FIX, CONTROL_SELECTOR, STATE_PSEUDO_CLASSES, REDUCED_MOTION_SETTLE_MS, STILL_MOVING, MOTION_PROPERTIES, validateAuditProbe, auditOptions, auditViewports, auditPass, auditPage, bindable, combineStateChecks, summarizeAudit };
