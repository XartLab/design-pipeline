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
 */

const { auditPage } = require("./interaction/audit-page.cjs");
const { fileURLToPath } = require("node:url");
const { fail, isObject, nonEmpty, resolveInside } = require("./contract-utils.cjs");
const { summarizeStress, validateStress } = require("./interaction/stress.cjs");
const { summarizeLayoutShift, validateLayoutShift } = require("./interaction/layout-shift.cjs");
const { summarizeFormErrors, validateFormErrors } = require("./interaction/form-errors.cjs");
const { VIEW_CODES, summarizeViews, validateViews, viewOptions } = require("./interaction/views.cjs");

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
  "audit.type-curve",
  "audit.view-transition-names",
  "audit.error-reference",
  "audit.skeleton-match",
  "audit.keyboard-walk",
  "audit.accessible-name",
  "audit.role-match",
  "audit.state-announced",
  "audit.chart-scale",
  "audit.chart-hues",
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
  "audit.type-curve": "declare.typeCurve",
  "audit.skeleton-match": "declare.skeletons",
  "audit.keyboard-walk": "declare.keyboard",
  "audit.accessible-name": "declare.a11yTree",
  "audit.role-match": "declare.a11yTree",
  "audit.state-announced": "declare.announce",
  "audit.chart-scale": "declare.charts",
  "audit.chart-hues": "declare.charts",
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
  maxCategoryHues: 6,
  fonts: Object.freeze([]),
  fontSizes: Object.freeze([]),
  tolerances: Object.freeze({ alignmentPx: 1, radiusPx: 1, boundsPx: 1, fontSizePx: 0.1, digitWidthPx: 0.5, lineCh: 0.1, lineHeight: 0.005, roomPx: 0.5, skeletonPx: 4, skeletonRatio: 0.05, chartLengthPx: 1, chartLengthRatio: 0.01, chartAreaPx: 2, chartAreaRatio: 0.02 }),
});

const PROBE_KEYS = ["id", "kind", "viewports", "thresholds", "declare", "stress", "layoutShift", "formErrors", "views"];
const NUMBER_THRESHOLDS = ["minFontPx", "minTargetPx", "minControlGapPx", "minControlInsetPx", "minLayoutGapPx", "contrastNormal", "contrastLarge", "contrastFocus", "contrastBoundary", "contrastMax", "maxLineCh", "minLineHeight", "maxCategoryHues"];
const THRESHOLD_KEYS = [...NUMBER_THRESHOLDS, "fonts", "fontSizes"];
const SELECTOR_LISTS = ["numbers", "stacks", "controlContainers", "contentBoxes", "bodyText"];
const DECLARE_KEYS = ["numbers", "stacks", "controlContainers", "alignGroups", "radiusPairs", "contentBoxes", "bodyText", "stateRooms", "feedbackEntry", "overlays", "scales", "primaryZones", "neutralSurfaces", "wrapText", "headings", "touch", "transitions", "metamorphic", "metadata", "hoverLists", "boundaries", "scrollers", "fieldGroups", "cursors", "evenBoxes", "typeCurve", "skeletons", "keyboard", "a11yTree", "announce", "charts"];
const MIN_ROOM_STATES = 2;
const MAX_ROOM_STATES = 8;
const MAX_STATE_ROOMS = 20;
const MAX_SKELETONS = 20;
const MAX_ANNOUNCE = 20;
const ANNOUNCE_STATES = ["expanded", "checked", "pressed", "selected", "busy", "disabled"];
const ANNOUNCE_TRISTATES = ["checked", "pressed"];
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
// audit.type-curve: how far the computed value may sit from the curve (em of tracking, ratio of leading).
const TYPE_CURVE_TOLERANCE = Object.freeze({ trackingEm: 0.005, leading: 0.02 });
const TAP_HIGHLIGHT_EXPECTS = ["none"];
const ATTRIBUTE_NAME = /^[A-Za-z_:][\w:.-]*$/;
const EDGES = ["start", "center", "end"];
const ALIGN_MEASURES = ["box", "text"];
const MAX_SCROLLER_COVERS = 6;
const CHART_ENCODINGS = ["length", "area", "position"];
const CHART_AXES = ["x", "y"];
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
  "audit.type-curve": "Declare the text whose letter-spacing and line-height follow the size in declare.typeCurve as {\"selector\", \"tracking\": {a, b, c, floor?}, \"leading\": {body: {size, ratio}, display: {size, ratio}}} (one or both curves, from tools/scale-model).",
  "audit.skeleton-match": "Declare the elements that show a skeleton while data loads in declare.skeletons as {\"selector\", \"loading\": {\"classes\", \"attributes\"}}; loaded, with the same keys, is optional and sets the loaded state when the page rests in another.",
  "audit.keyboard-walk": "Declare that every control must be reachable with Tab in declare.keyboard as {\"within\": selector} for one region, or true for the whole page.",
  "audit.accessible-name": "Declare that every control a screen reader reaches must have a name in declare.a11yTree as {\"within\": selector} for one region, or true for the whole page.",
  "audit.role-match": "Declare that every element that behaves like a control must have the role of one in declare.a11yTree as {\"within\": selector} for one region, or true for the whole page.",
  "audit.state-announced": "Declare the state changes a screen reader must hear in declare.announce as {\"selector\", \"states\": [{\"name\"}, {\"name\", \"attributes\", \"classes\"}], \"expect\": {\"expanded\": true}} (expanded, checked, pressed, selected, busy or disabled), or a message as {\"message\": selector, \"live\": true} with the selector and states that show it, optional.",
  "audit.chart-scale": "Declare the charts whose bars, bubbles or tiles encode a number in declare.charts as {\"selector\": the chart, \"marks\": the marks inside it, \"encoding\": \"length\", \"axis\": \"x\" | \"y\", \"value\": the attribute holding each mark's number} or with \"encoding\": \"area\" and no axis.",
  "audit.chart-hues": "Declare the charts whose marks take a colour per category in declare.charts with \"category\": the attribute holding each mark's category; \"encoding\": \"position\" declares lines and dots that encode no length or area.",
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
const PASS_KINDS = ["audit", "reduced-motion", "rest", "state", "view"];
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
      if (Object.hasOwn(declare, "skeletons")) validateSkeletons(declare.skeletons, error, selector, unknown);
      if (Object.hasOwn(declare, "keyboard")) validateKeyboard(declare.keyboard, error, selector, unknown);
      if (Object.hasOwn(declare, "a11yTree")) validateA11yTree(declare.a11yTree, error, selector, unknown);
      if (Object.hasOwn(declare, "announce")) validateAnnounce(declare.announce, error, selector, unknown);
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
      if (Object.hasOwn(declare, "charts")) validateCharts(declare.charts, error, selector, unknown);
      if (Object.hasOwn(declare, "typeCurve")) validateTypeCurve(declare.typeCurve, error, selector, unknown);
    } else error(".declare", "must be an object");
  }
  // The long-content stress pass (interaction/stress.cjs): evidence for long-content and overflow.
  if (probe.stress !== undefined) validateStress(probe.stress, error);
  // The cold-load layout-shift pass (interaction/layout-shift.cjs).
  if (probe.layoutShift !== undefined) validateLayoutShift(probe.layoutShift, error);
  // The form-error pass (interaction/form-errors.cjs).
  if (probe.formErrors !== undefined) validateFormErrors(probe.formErrors, error);
  // The view pass runs on every audit; `views` declares its switches and tiles (interaction/views.cjs).
  if (probe.views !== undefined) validateViews(probe.views, error);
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
    if (Object.hasOwn(room, "states")) validateRoomStates(room.states, `${path}.states`, error, unknown);
  });
}

// The 2 to 8 named states of a declaration; the first is the baseline and sets nothing.
function validateRoomStates(states, path, error, unknown) {
  if (!Array.isArray(states) || states.length < MIN_ROOM_STATES || states.length > MAX_ROOM_STATES) return error(path, `must list ${MIN_ROOM_STATES} to ${MAX_ROOM_STATES} states`);
  const names = new Set();
  states.forEach((state, at) => {
    const where = `${path}[${at}]`;
    if (!isObject(state)) return error(where, "must be { \"name\", \"attributes\", \"classes\" }");
    unknown(state, ["name", "attributes", "classes"], where);
    if (!nonEmpty(state.name)) error(`${where}.name`, "must be a non-empty string");
    else if (names.has(state.name)) error(`${where}.name`, `repeats the state name ${state.name}`);
    else names.add(state.name);
    if (at === 0 && (Object.hasOwn(state, "attributes") || Object.hasOwn(state, "classes"))) error(where, "is the baseline and sets nothing: move attributes and classes to a later state");
    validateStateChange(state, where, error);
  });
}

// The attributes and classes a state sets, as declare.stateRooms and declare.skeletons write them.
function validateStateChange(state, where, error) {
  if (Object.hasOwn(state, "attributes")) {
    if (!isObject(state.attributes)) error(`${where}.attributes`, "must be an object of attribute names to string values");
    else for (const [name, value] of Object.entries(state.attributes)) {
      if (!ATTRIBUTE_NAME.test(name)) error(`${where}.attributes.${name}`, "is not an attribute name");
      else if (typeof value !== "string") error(`${where}.attributes.${name}`, "must be a string (write \"true\", not true)");
    }
  }
  if (Object.hasOwn(state, "classes") && (!Array.isArray(state.classes) || !state.classes.every((name) => nonEmpty(name) && !/\s/.test(name)))) error(`${where}.classes`, "must be a list of class names without spaces");
}

// declare.skeletons: { selector, loading, loaded } entries; loading must set something, or nothing is compared.
function validateSkeletons(skeletons, error, selector, unknown) {
  if (!Array.isArray(skeletons) || !skeletons.length || skeletons.length > MAX_SKELETONS) return error(".declare.skeletons", `must be a list of 1 to ${MAX_SKELETONS} { "selector", "loading" }`);
  skeletons.forEach((entry, index) => {
    const path = `.declare.skeletons[${index}]`;
    if (!isObject(entry)) return error(path, "must be { \"selector\", \"loading\": { \"classes\", \"attributes\" } }");
    for (const key of ["selector", "loading"]) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key}`);
    unknown(entry, ["selector", "loading", "loaded"], path);
    if (Object.hasOwn(entry, "selector")) selector(entry.selector, `${path}.selector`);
    for (const key of ["loading", "loaded"]) {
      if (!Object.hasOwn(entry, key)) continue;
      const where = `${path}.${key}`;
      if (!isObject(entry[key])) { error(where, "must be { \"classes\", \"attributes\" }"); continue; }
      unknown(entry[key], ["attributes", "classes"], where);
      validateStateChange(entry[key], where, error);
    }
    if (isObject(entry.loading) && !(Object.keys(entry.loading.attributes || {}).length || (entry.loading.classes || []).length)) error(`${path}.loading`, "sets nothing: give the classes or attributes that put the element in its loading state");
  });
}

// declare.keyboard: true for the whole page, or { within } for one region.
function validateKeyboard(keyboard, error, selector, unknown) {
  if (keyboard === true) return;
  if (!isObject(keyboard)) return error(".declare.keyboard", "must be true or { \"within\": selector }");
  unknown(keyboard, ["within"], ".declare.keyboard");
  if (Object.hasOwn(keyboard, "within")) selector(keyboard.within, ".declare.keyboard.within");
}

// declare.a11yTree: true for the whole page, or { within } for one region.
function validateA11yTree(tree, error, selector, unknown) {
  if (tree === true) return;
  if (!isObject(tree)) return error(".declare.a11yTree", "must be true or { \"within\": selector }");
  unknown(tree, ["within"], ".declare.a11yTree");
  if (Object.hasOwn(tree, "within")) selector(tree.within, ".declare.a11yTree.within");
}

// declare.announce: { selector, states, expect } entries (the states the accessibility tree must show
// after the change) or { message, live: true } entries (a message that must land in a live region),
// which take selector and states together when something must be done to show the message.
function validateAnnounce(entries, error, selector, unknown) {
  if (!Array.isArray(entries) || !entries.length || entries.length > MAX_ANNOUNCE) return error(".declare.announce", `must be a list of 1 to ${MAX_ANNOUNCE} { "selector", "states", "expect" } or { "message", "live" }`);
  entries.forEach((entry, index) => {
    const path = `.declare.announce[${index}]`;
    if (!isObject(entry)) return error(path, "must be { \"selector\", \"states\", \"expect\" } or { \"message\", \"live\": true }");
    unknown(entry, ["selector", "states", "expect", "message", "live"], path);
    const state = Object.hasOwn(entry, "expect");
    if (state === Object.hasOwn(entry, "message")) return error(path, "needs expect (with selector and states) or message (with live), and not both");
    if (Object.hasOwn(entry, "selector")) selector(entry.selector, `${path}.selector`);
    if (Object.hasOwn(entry, "states")) validateRoomStates(entry.states, `${path}.states`, error, unknown);
    if (state) {
      for (const key of ["selector", "states"]) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key}`);
      if (Object.hasOwn(entry, "live")) error(`${path}.live`, "belongs to a message entry");
      if (!isObject(entry.expect) || !Object.keys(entry.expect).length) return error(`${path}.expect`, `must be an object of one or more of ${ANNOUNCE_STATES.join(", ")}`);
      unknown(entry.expect, ANNOUNCE_STATES, `${path}.expect`);
      for (const [name, value] of Object.entries(entry.expect)) {
        if (!ANNOUNCE_STATES.includes(name)) continue;
        const allowed = ANNOUNCE_TRISTATES.includes(name) ? "true, false or \"mixed\"" : "true or false";
        if (typeof value !== "boolean" && !(ANNOUNCE_TRISTATES.includes(name) && value === "mixed")) error(`${path}.expect.${name}`, `must be ${allowed}`);
      }
    } else {
      selector(entry.message, `${path}.message`);
      if (entry.live !== true) error(`${path}.live`, "must be true: the message must land in a live region");
      if (Object.hasOwn(entry, "selector") !== Object.hasOwn(entry, "states")) error(path, "needs selector and states together: the element to change and the states that show the message");
    }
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

// declare.typeCurve: 1 to MAX_STYLE_ENTRIES entries, each a selector and one or both curves, in the
// domain of scale-model's tracking (b >= 0, c < 0) and leading (a larger, tighter display). The domain
// is written here so the audit runs without the scale-model tool; a test holds the two equal.
const finiteNumber = (value) => typeof value === "number" && Number.isFinite(value);
function trackingCurveValid(curve) {
  if (!isObject(curve)) return false;
  const { a, b, c, floor } = curve;
  return finiteNumber(a) && finiteNumber(b) && b >= 0 && finiteNumber(c) && c < 0 && (floor === undefined || floor === null || (typeof floor === "number" && !Number.isNaN(floor) && floor !== Infinity));
}
function leadingCurveValid(curve) {
  const point = (p) => isObject(p) && finiteNumber(p.size) && p.size > 0 && finiteNumber(p.ratio) && p.ratio > 0;
  return isObject(curve) && point(curve.body) && point(curve.display) && curve.display.size > curve.body.size && curve.display.ratio <= curve.body.ratio;
}
function validateTypeCurve(entries, error, selector, unknown) {
  const shape = '{ "selector", "tracking"?, "leading"?, "trackingTolerance"?, "leadingTolerance"? }';
  if (!Array.isArray(entries) || !entries.length || entries.length > MAX_STYLE_ENTRIES) return error(".declare.typeCurve", `must be a list of 1 to ${MAX_STYLE_ENTRIES} ${shape}`);
  entries.forEach((entry, index) => {
    const path = `.declare.typeCurve[${index}]`;
    if (!isObject(entry)) return error(path, `must be ${shape}`);
    unknown(entry, ["selector", "tracking", "leading", "trackingTolerance", "leadingTolerance"], path);
    if (!Object.hasOwn(entry, "selector")) error(path, "is missing selector");
    else selector(entry.selector, `${path}.selector`);
    if (!Object.hasOwn(entry, "tracking") && !Object.hasOwn(entry, "leading")) error(path, "needs tracking, leading or both");
    if (Object.hasOwn(entry, "tracking")) {
      if (isObject(entry.tracking)) unknown(entry.tracking, ["a", "b", "c", "floor"], `${path}.tracking`);
      if (!trackingCurveValid(entry.tracking)) error(`${path}.tracking`, "must be {a, b, c, floor?} with b >= 0 and c < 0 (scale-model tracking)");
    }
    if (Object.hasOwn(entry, "leading")) {
      if (isObject(entry.leading)) unknown(entry.leading, ["body", "display"], `${path}.leading`);
      if (!leadingCurveValid(entry.leading)) error(`${path}.leading`, "must be {body: {size, ratio}, display: {size, ratio}} with a larger display size and a ratio no larger than the body's (scale-model leading)");
    }
    for (const key of ["trackingTolerance", "leadingTolerance"]) {
      if (Object.hasOwn(entry, key) && (typeof entry[key] !== "number" || !Number.isFinite(entry[key]) || entry[key] < 0)) error(`${path}.${key}`, "must be a number of 0 or more");
    }
  });
}

// declare.charts: 1 to MAX_STYLE_ENTRIES charts. What an encoding needs is required and what it cannot
// use is refused, so a chart is never declared in a way that measures nothing.
function validateCharts(entries, error, selector, unknown) {
  const shape = '{ "selector", "marks", "encoding", "axis"?, "value"?, "category"? }';
  if (!Array.isArray(entries) || !entries.length || entries.length > MAX_STYLE_ENTRIES) return error(".declare.charts", `must be a list of 1 to ${MAX_STYLE_ENTRIES} ${shape}`);
  entries.forEach((entry, index) => {
    const path = `.declare.charts[${index}]`;
    if (!isObject(entry)) return error(path, `must be ${shape}`);
    unknown(entry, ["selector", "marks", "encoding", "axis", "value", "category"], path);
    for (const key of ["selector", "marks", "encoding"]) if (!Object.hasOwn(entry, key)) error(path, `is missing ${key}`);
    for (const key of ["selector", "marks"]) if (Object.hasOwn(entry, key)) selector(entry[key], `${path}.${key}`);
    for (const key of ["value", "category"]) if (Object.hasOwn(entry, key) && !(typeof entry[key] === "string" && ATTRIBUTE_NAME.test(entry[key]))) error(`${path}.${key}`, "must be an attribute name, for example data-value");
    if (!Object.hasOwn(entry, "encoding")) return;
    if (!CHART_ENCODINGS.includes(entry.encoding)) return error(`${path}.encoding`, `must be one of ${CHART_ENCODINGS.join(", ")}`);
    if (entry.encoding === "length" && !CHART_AXES.includes(entry.axis)) error(`${path}.axis`, `must be one of ${CHART_AXES.join(", ")} when encoding is length: the direction the bars grow in`);
    if (entry.encoding !== "length" && Object.hasOwn(entry, "axis")) error(`${path}.axis`, "belongs to encoding length only");
    if (entry.encoding === "position") {
      if (Object.hasOwn(entry, "value")) error(`${path}.value`, "belongs to encoding length or area: a position is not checked against its value");
      if (!Object.hasOwn(entry, "category")) error(path, "is missing category: with encoding position only the category colours are measured");
    } else if (!Object.hasOwn(entry, "value")) error(path, `is missing value: the attribute with each mark's number, which encoding ${entry.encoding} is checked against`);
  });
}

// The probe's own viewports, or the probe file's single viewport.
function auditViewports(probe, fileViewport) {
  const list = Array.isArray(probe?.viewports) && probe.viewports.length ? probe.viewports : [fileViewport];
  return list.map(({ width, height }) => ({ width, height }));
}

const stateChange = (state) => ({ attributes: { ...state?.attributes }, classes: [...(state?.classes || [])] });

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
      typeCurve: (Array.isArray(declare.typeCurve) ? declare.typeCurve : []).map(({ selector, tracking, leading, trackingTolerance, leadingTolerance }) => ({
        selector, tracking: tracking ? { a: tracking.a, b: tracking.b, c: tracking.c, floor: tracking.floor ?? null } : null,
        leading: leading ? { body: { size: leading.body.size, ratio: leading.body.ratio }, display: { size: leading.display.size, ratio: leading.display.ratio } } : null,
        trackingTolerance: trackingTolerance ?? TYPE_CURVE_TOLERANCE.trackingEm, leadingTolerance: leadingTolerance ?? TYPE_CURVE_TOLERANCE.leading,
      })),
      charts: (Array.isArray(declare.charts) ? declare.charts : []).map(({ selector, marks, encoding, axis, value, category }) => ({ selector, marks, encoding, axis: axis ?? null, value: value ?? null, category: category ?? null })),
      skeletons: (Array.isArray(declare.skeletons) ? declare.skeletons : []).map(({ selector, loading, loaded }) => ({
        selector,
        states: [{ name: "loaded", ...stateChange(loaded) }, { name: "loading", ...stateChange(loading) }],
      })),
      a11yTree: declare.a11yTree === true ? { within: null } : isObject(declare.a11yTree) ? { within: declare.a11yTree.within ?? null } : null,
      announce: (Array.isArray(declare.announce) ? declare.announce : []).map(({ selector, states, expect, message }) => ({
        selector: selector ?? null, message: message ?? null, expect: expect ? { ...expect } : null,
        states: (states || []).map(({ name, attributes, classes }) => ({ name, attributes: { ...attributes }, classes: [...(classes || [])] })),
      })),
      keyboard: declare.keyboard === true ? { within: null } : isObject(declare.keyboard) ? { within: declare.keyboard.within ?? null } : null,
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
    ...(kind === "view" ? { codes: [...VIEW_CODES], tiles: [] } : {}),
    ...extra,
    contract: { codes: AUDIT_CODES, optional: OPTIONAL_CODES, maxItems: MAX_STATE_ITEMS },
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
    // newly breaks in the overflow checks is reported (interaction/stress.cjs).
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
    // A probe that declares formErrors carries one pass over the page's fields per viewport.
    let formErrors = null;
    if (options.formErrors) {
      const summary = summarizeFormErrors(probeId, where, entry.formErrors);
      formErrors = summary.coverage;
      findings.push(...summary.findings);
    }
    // Every audit opens the page's tabs and scroll regions; only what they newly show is reported.
    // `options.views: false` is for a caller that scores one still screen (evals/ablation); native
    // completion refuses a row without views.
    const viewed = options.views === false ? { findings: [], coverage: null } : summarizeViews(probeId, where, result.checks, entry.views, viewOptions(options));
    if (viewed.contractErrors) {
      for (const message of viewed.contractErrors) if (!contractErrors.includes(message)) contractErrors.push(message);
      continue;
    }
    findings.push(...viewed.findings);
    coverage.push({ viewport, elements: result.elements, checks, ...(viewed.coverage ? { views: viewed.coverage } : {}), ...(stress ? { stress } : {}), ...(layoutShift ? { layoutShift } : {}), ...(formErrors ? { formErrors } : {}) });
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
  const status = !contractErrors.length && !unbound.length && coverage.length === viewportResults.length && coverage.every((entry) => entry.checks.every(settled) && (!entry.stress || PASSING.includes(entry.stress.status)) && (!entry.layoutShift || entry.layoutShift.status === "passed") && (!entry.formErrors || entry.formErrors.status === "passed") && (!entry.views || PASSING.includes(entry.views.status))) ? "passed" : "failed";
  return { status, coverage, findings, contractErrors };
}

module.exports = { AUDIT_CODES, OPTIONAL_CODES, AUDIT_DEFAULTS, TYPE_CURVE_TOLERANCE, trackingCurveValid, leadingCurveValid, EXTERNAL_FIX, CONTROL_SELECTOR, STATE_PSEUDO_CLASSES, REDUCED_MOTION_SETTLE_MS, STILL_MOVING, MOTION_PROPERTIES, validateAuditProbe, auditOptions, auditViewports, auditPass, auditPage, bindable, combineStateChecks, summarizeAudit };
