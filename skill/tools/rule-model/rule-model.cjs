"use strict";

// Selection and intent rules as pure functions. Each one answers from a few inputs and names the
// rule that produced the answer. No dependencies beyond room-model; an input outside a function's
// domain returns its neutral value ({ kind: null, rule: "none" }, null delays, null rect), never
// throws, and never guesses. A number is copied from the cited note, with the sentence it comes from
// quoted in a comment. "Undecided" lists what the note leaves open: those inputs return the neutral
// value or are marked as an overridable default; they are not resolved silently.
// Definitions and result classes: skill/references/math-first-rules.md.

const { insidePolygon } = require("../room-model/room-model.cjs");

const finite = (value) => typeof value === "number" && Number.isFinite(value);
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const oneOf = (value, list) => typeof value === "string" && list.includes(value);
const yes = (value) => value === true;
const point = (value) => isObject(value) && finite(value.x) && finite(value.y);
const rect = (value) => isObject(value) && finite(value.x) && finite(value.y) && finite(value.width) && finite(value.height) && value.width >= 0 && value.height >= 0;
const nothing = (extra = {}) => ({ kind: null, rule: "none", ...extra });

// ---------------------------------------------------------------------------------------------
// chooseOverlay(input): which floating surface. Source: 009-overlays.md.
//   { about: "info", target: "element" | "area", needsClick, touch }
//   { about: "action", reversible, scope: "item" | "large", anchored }
//   { about: "form", length: "short" | "long", needsPage, wantsWidth, mainTask, ownUrl }
// Result { kind, rule }; an info result also carries trigger "hover" | "tap" | "click".
// scope "large" stands for the note's "large impact, other people, a bulk selection, or a decision
// still to make": the note gives them one answer, so the input does not tell them apart.
// Undecided: the design lists "interruption level" and "trigger source" as axes; note 009 has
// neither, only the questions above, so they are not inputs. Not decided by the note: an irreversible
// single item with no button to anchor to; a form that is short but wants width, or that is both
// short and a main task; a touch tap on a popover (it is a click already).
function chooseOverlay(input) {
  if (!isObject(input)) return nothing();
  if (input.about === "info") {
    // "One element: tooltip. An area: tooltip that follows the pointer."
    if (!oneOf(input.target, ["element", "area"])) return nothing();
    // "Does it need anything to click? Then it is a popover."
    if (yes(input.needsClick)) return { kind: "popover", rule: "009.needs-click", trigger: "click" };
    // "On touch screens there is no hover: anything shown on hover must also be reachable by a tap."
    const trigger = yes(input.touch) ? "tap" : "hover";
    return input.target === "element" ? { kind: "tooltip", rule: "009.one-element", trigger } : { kind: "cursor-tip", rule: "009.area", trigger };
  }
  if (input.about === "action") {
    if (typeof input.reversible !== "boolean") return nothing();
    // "Can the action be undone? Then don't confirm: do it at once and offer Undo."
    if (input.reversible) return { kind: "direct-undo", rule: "009.reversible" };
    if (!oneOf(input.scope, ["item", "large"])) return nothing();
    if (input.scope === "large") return { kind: "dialog", rule: "009.large-impact" };
    // "One item of the user's own, with a button to anchor to? Popconfirm."
    return yes(input.anchored) ? { kind: "popconfirm", rule: "009.item-anchored" } : nothing();
  }
  if (input.about === "form") {
    if (input.length !== undefined && !oneOf(input.length, ["short", "long"])) return nothing();
    // "The main task, or needs its own URL: a page."
    const page = yes(input.mainTask) || yes(input.ownUrl);
    // "Long, needs the page in view, or wants the width: drawer."
    const drawer = input.length === "long" || yes(input.needsPage) || yes(input.wantsWidth);
    // "Short, and nothing on the page is needed for reference: dialog."
    const dialog = input.length === "short" && !yes(input.needsPage);
    const hits = [page && ["page", "009.form-page"], drawer && ["drawer", "009.form-drawer"], dialog && ["dialog", "009.form-dialog"]].filter(Boolean);
    return hits.length === 1 ? { kind: hits[0][0], rule: hits[0][1] } : nothing();
  }
  return nothing();
}

// ---------------------------------------------------------------------------------------------
// chooseFeedback(input): toast, notification or neither. Source: 016-toast-or-notification.md.
//   { cause: "own-now" | "other" | "system" | "own-earlier", need: "none" | "step" | "decision" | "fix",
//     irreversible, running, fieldError, lookOnly, matters }
// Result { kind, rule, dismiss }: kind "toast-status" | "toast-action" | "toast-progress" |
// "notification" | "inline" (neither: next to the field or on the item) | "confirm-before" | "badge".
// dismiss is { minMs, maxMs } for a toast and null otherwise; maxMs null is "no upper limit".
// Undecided: a toast cause with a real decision to make ("own-now" + "decision"): question 1 says
// toast, question 2 says notification. Someone else's news that would not matter if missed
// (matters === false): question 1 says notification, the "would it matter" question says toast.
// Both return none. How long a notification stays is "until handled": dismiss null.
function chooseFeedback(input) {
  const result = (kind, rule, dismiss = null) => ({ kind, rule, dismiss });
  if (!isObject(input)) return nothing({ dismiss: null });
  const none = () => nothing({ dismiss: null });
  if (!oneOf(input.cause, ["own-now", "other", "system", "own-earlier"])) return none();
  if (input.need !== undefined && !oneOf(input.need, ["none", "step", "decision", "fix"])) return none();
  const need = input.need ?? "none";
  // "A form error or a problem with one field: show it next to the field."
  if (yes(input.fieldError)) return result("inline", "016.field-error");
  // "A badge, a dot or a change of state in place, with no message at all."
  if (yes(input.lookOnly)) return result("badge", "016.look-only");
  // "An action that cannot be undone: ask before doing it."
  if (yes(input.irreversible) && input.cause === "own-now") return result("confirm-before", "016.irreversible");
  // "Keep it on the item, with a way to fix it, until it is fixed."
  if (need === "fix") return result("inline", "016.fix-on-item");
  if (input.cause === "own-now") {
    // "Status ... 3 to 5 seconds"; "an action toast at least 5 seconds"; progress "then 3 seconds".
    if (yes(input.running)) return need === "none" ? result("toast-progress", "016.own-progress", { minMs: 3000, maxMs: 3000 }) : none();
    if (need === "none") return result("toast-status", "016.own-status", { minMs: 3000, maxMs: 5000 });
    if (need === "step") return result("toast-action", "016.own-action", { minMs: 5000, maxMs: null });
    return none();
  }
  // "Someone else, the system, or the person a while ago in another place: notification."
  if (input.matters === false) return none();
  return result("notification", "016.not-own-now");
}

// ---------------------------------------------------------------------------------------------
// chooseWait(input): which loading state. Source: 017-loading-states.md.
//   { shape: "action" | "content" | "stream" | "hidden", durationMs, layoutKnown, hasData,
//     iconMeansAction, highSuccess, easyToReverse, highCost, countable }
// Result { kind, rule, timing }: kind "none" | "spinner" | "skeleton" | "progress" | "optimistic" |
// "ai-answer" | "background" | "keep-previous". timing is { showAfterMs, minShownMs } for a spinner
// or skeleton and null otherwise.
// Undecided: whether a duration of exactly 300 ms shows a loader (the prose says "under 300ms",
// the summary table "within 300ms"; here 300 shows it, as in "about 0.3 to 3s"); how a counted
// job between 0.3 and 3 s is told from a short action (the note shows progress after 300 to 500 ms
// and also "over about 3s"; here progress starts above 3000 ms); a content wait whose layout is not
// known (none); the show delay of a progress indicator (null).
function chooseWait(input) {
  const result = (kind, rule, timing = null) => ({ kind, rule, timing });
  const none = () => nothing({ timing: null });
  if (!isObject(input)) return none();
  // "Never block the page for them."
  if (input.shape === "hidden") return result("background", "017.hidden");
  // "First say what it is doing, as steps ... then write the answer as the words arrive."
  if (input.shape === "stream") return result("ai-answer", "017.stream");
  if (input.shape !== "action" && input.shape !== "content") return none();
  const d = input.durationMs;
  const waits = { showAfterMs: 300, minShownMs: 500 }; // "what appears after 300ms stays at least 500ms"
  if (input.shape === "action") {
    // "Not for payments, deleting for good, sending something to other people."
    if (yes(input.highSuccess) && yes(input.easyToReverse) && !yes(input.highCost)) return result("optimistic", "017.optimistic");
    if (!finite(d) || d < 0) return none();
    if (d < 300) return yes(input.iconMeansAction) ? result("spinner", "017.icon-turns") : result("none", "017.under-300");
    if (d <= 3000) return result("spinner", "017.short-action", waits);
    return result("progress", yes(input.countable) ? "017.progress-counted" : "017.progress-stage");
  }
  // content: "Keep what is known: ... keep showing the old data with a quiet refresh state".
  if (yes(input.hasData)) return result("keep-previous", "017.keep-known");
  if (!finite(d) || d < 0 || !yes(input.layoutKnown)) return none();
  return d < 300 ? result("none", "017.under-300") : result("skeleton", "017.known-layout", waits);
}

// ---------------------------------------------------------------------------------------------
// chooseChoice(input): which control. Source: 020-choice-controls.md.
//   { question: "toggle", effect: "immediate" | "on-submit", bothSidesNamed, count, short, needsLine, dynamic, huge }
//   { question: "value" }  { question: "action", hasPrimary }  { question: "many-of" }
//   { question: "one-of", count, short, needsLine, dynamic, huge }
// Result { kind, rule }: "switch" | "checkbox" | "select" | "dropdown-menu" | "split-button" |
// "segmented" | "radio"; a select also carries search (true for hundreds of options).
// Undecided: 2 to 5 options that are neither short nor in need of a line; a dynamic list that
// also needs a line (dynamic wins here: the note says "even when there are only a few");
// a survey question with short options (segmented by the count rule, radio by "read before
// answering"); "hundreds" has no number, so the caller says it with huge; tabs against segmented.
function chooseChoice(input) {
  if (!isObject(input)) return nothing();
  switch (input.question) {
    case "toggle": {
      if (yes(input.bothSidesNamed)) return chooseChoice({ ...input, question: "one-of", count: 2 });
      // "Switch: it takes effect the moment it is flipped." "Checkbox: ... when the form is submitted."
      if (input.effect === "immediate") return { kind: "switch", rule: "020.a-immediate" };
      if (input.effect === "on-submit") return { kind: "checkbox", rule: "020.a-on-submit" };
      return nothing();
    }
    case "value": return { kind: "select", rule: "020.b-value", search: false };
    case "action": return yes(input.hasPrimary) ? { kind: "split-button", rule: "020.b-split" } : { kind: "dropdown-menu", rule: "020.b-actions" };
    case "many-of": return { kind: "checkbox", rule: "020.d-many" };
    case "one-of": {
      const { count } = input;
      if (!Number.isInteger(count) || count < 2) return nothing();
      // "A select with a search field at the top of its list" for hundreds.
      if (yes(input.dynamic)) return { kind: "select", rule: "020.c-dynamic", search: yes(input.huge) };
      if (yes(input.huge)) return { kind: "select", rule: "020.c-hundreds", search: true };
      if (count >= 6) return { kind: "select", rule: "020.c-six-or-more", search: false };
      // "2 to 5 options that each need a line: radio buttons"; "2 to 5 short options: segmented control."
      if (yes(input.needsLine)) return { kind: "radio", rule: "020.c-lines" };
      return yes(input.short) ? { kind: "segmented", rule: "020.c-short" } : nothing();
    }
    default: return nothing();
  }
}

// ---------------------------------------------------------------------------------------------
// hoverIntent(input): timing and pointer intent. Sources: 025-hover-timing.md, 002-cascade-menu.md.
//   { type: "delay", size: "label" | "card" | "preview" | "cascade", warm }
//     -> { openMs, closeMs, rule } plus cooldownMs for a label, dwellMs and dragOpenMs for a cascade.
//   { type: "safe-zone", previous, pointer, parent, submenu, side: "right" | "left", hoveredMs }
//     -> { safe, switchNow, rule }.
// Delay numbers: label 500 open and 0 close; "Leaving the group hides it at once." warm label 0.
// Card 700/300 and preview 900/400 are the prompt's defaults ("Opens after 700ms", "300ms grace").
// Cascade 220/360 with a 1200 ms dwell cap and 420 ms when dragging an item over a folder.
// Undecided: a warm card or preview ("swaps ... in place", after a 60 ms slow pointer, not a delay:
// none); a touch input; whether a warm label's 400 ms cooldown is inclusive (the caller owns the
// clock; cooldownMs only reports the number); the safe zone for a submenu that opens up or down.
// Safe zone: the triangle runs from the pointer's previous position to the two corners of the
// submenu's near edge; "Track the last two pointermove positions and use the older one as the apex".
// The pointer must be within the parent's last min(90, max(56, 43% of its width)) toward the submenu,
// and "The pointer inside an open submenu ends all protection." After 1200 ms a hover switches anyway.
function hoverIntent(input) {
  const none = () => ({ openMs: null, closeMs: null, rule: "none" });
  if (!isObject(input)) return none();
  if (input.type === "delay") {
    if (input.warm !== undefined && typeof input.warm !== "boolean") return none();
    switch (input.size) {
      case "label": return { openMs: input.warm ? 0 : 500, closeMs: 0, cooldownMs: 400, rule: input.warm ? "025.label-warm" : "025.label-cold" };
      case "card": return input.warm ? none() : { openMs: 700, closeMs: 300, rule: "025.card" };
      case "preview": return input.warm ? none() : { openMs: 900, closeMs: 400, rule: "025.preview" };
      case "cascade": return { openMs: 220, closeMs: 360, dwellMs: 1200, dragOpenMs: 420, rule: "002.cascade" };
      default: return none();
    }
  }
  if (input.type === "safe-zone") return safeZone(input);
  return none();
}

function safeZone({ previous, pointer, parent, submenu, side, hoveredMs }) {
  const neutral = { safe: false, switchNow: true, rule: "none" };
  if (!point(previous) || !point(pointer) || !rect(parent) || !rect(submenu) || !oneOf(side, ["right", "left"]) || !finite(hoveredMs) || hoveredMs < 0) return neutral;
  const right = side === "right";
  const edgeX = right ? submenu.x : submenu.x + submenu.width; // the submenu's near edge
  const triangle = [previous, { x: edgeX, y: submenu.y }, { x: edgeX, y: submenu.y + submenu.height }];
  const reach = Math.min(90, Math.max(56, 0.43 * parent.width));
  const inReach = right ? pointer.x >= parent.x + parent.width - reach : pointer.x <= parent.x + reach;
  const inSubmenu = pointer.x >= submenu.x && pointer.x <= submenu.x + submenu.width && pointer.y >= submenu.y && pointer.y <= submenu.y + submenu.height;
  const safe = !inSubmenu && inReach && insidePolygon(pointer, triangle, 0.5);
  // "switch once the pointer leaves the zone, or when 1200ms have passed since the hover began"
  const switchNow = !safe || hoveredMs >= 1200;
  return { safe, switchNow, rule: safe ? (switchNow ? "002.safe-zone-dwell" : "002.safe-zone") : "002.outside-zone" };
}

// ---------------------------------------------------------------------------------------------
// stagger(n, params): when and how far item n starts. Sources: 006-book-cards.md, 027-elastic-entrances.md.
//   { kind: "book", intensity: "subtle" | "book" | "dramatic" | degrees, pages, closing }
//     layer n = 0 is the cover, 1..pages the pages, pages + 1 the back board (never moves).
//     "angle(n) = A x 0.7^n", "delay(n) = 28ms x n"; A = 24, 42 or 60 degrees;
//     "Close in reverse: the innermost page first, delay = 28ms x (N - n)".
//   { kind: "list", stepMs = 30, cap = 8 }
//     "items rise 8px and fade in, 30ms apart, about eight at most, the rest together".
// Result { delayMs, angleDeg, rule }. Opening delays do not decrease with n; closing delays do not
// increase with n (reverse order). Neutral value { delayMs: 0, angleDeg: 0, rule: "none" }.
// Undecided: "the rest together" (here the items past the cap share the last staggered delay, which
// keeps the order; the note could also mean no delay); "about eight" (cap is a named default);
// the back board's own delay (it does not move, so its delay only continues the series);
// a closing delay of the back board (clamped to 0, the formula gives a negative number);
// the spring and CSS-transition variants of the book fan.
function stagger(n, params) {
  const none = { delayMs: 0, angleDeg: 0, rule: "none" };
  if (!Number.isInteger(n) || n < 0 || !isObject(params)) return none;
  if (params.kind === "book") {
    const named = { subtle: 24, book: 42, dramatic: 60 };
    const A = typeof params.intensity === "number" ? params.intensity : named[params.intensity ?? "book"];
    const pages = params.pages ?? 4; // "Pages: 2 | 3 | 4* | 6"
    if (!finite(A) || A < 0 || !Number.isInteger(pages) || pages < 1 || n > pages + 1) return none;
    const closing = yes(params.closing);
    const delayMs = closing ? Math.max(0, 28 * (pages - n)) : 28 * n;
    return { delayMs, angleDeg: n === pages + 1 ? 0 : A * 0.7 ** n, rule: closing ? "006.book-close" : "006.book-open" };
  }
  if (params.kind === "list") {
    const step = params.stepMs ?? 30;
    const cap = params.cap ?? 8;
    if (!finite(step) || step < 0 || !Number.isInteger(cap) || cap < 1) return none;
    return { delayMs: step * Math.min(n, cap - 1), angleDeg: 0, rule: "027.list" };
  }
  return none;
}

// ---------------------------------------------------------------------------------------------
// placeOverlay(anchor, overlay, viewport, { stickyTop, stickyBottom, gap, edge, side, align }): where a
// menu-like overlay lands. Source: 026-overlay-avoidance.md. anchor is { x, y, width, height },
// overlay { width, height }, viewport { width, height }, all in px.
// The room is the viewport less 16 px on every side ("Every overlay stays inside the window less 16px
// on each side"), and also less the sticky bars ("In the page, also less the sticky header and any
// fixed bottom bar"): top = edge + stickyTop, bottom = height - edge - stickyBottom. The gap to the
// trigger is 8 ("8px from the trigger"). Order: flip, then shift, then limit height ("flip to the
// other side, then shift along it into the room"; "cap it to the room and let it scroll inside").
// Result { rect, side, steps: { flipped, shifted, limited }, hidden, rule }; rect is null when no
// rect exists (bad input, the overlay is wider than the room, or no room on the chosen side).
// hidden is true when the anchor lies wholly under the sticky top bar or the sticky bottom bar
// ("An overlay whose trigger scrolls under the header hides with it").
// Undecided: when neither side fits, the note does not say which to take (here the preferred side
// stays and its height is limited); the alignment along the anchor (align defaults to "start", an
// overridable default); "wholly" against "partly" under the bar; a sideways flip for a submenu;
// the tooltip's eight placements and the 24 px return hysteresis of a pointer-following tip;
// the Toast's 16 px above a bottom bar; a dialog's fixed header and footer.
function placeOverlay(anchor, overlay, viewport, options = {}) {
  const none = { rect: null, side: null, steps: { flipped: false, shifted: false, limited: false }, hidden: false, rule: "none" };
  const opts = isObject(options) ? options : null;
  if (!opts || !rect(anchor) || !isObject(overlay) || !finite(overlay.width) || !finite(overlay.height) || overlay.width < 0 || overlay.height < 0) return none;
  if (!isObject(viewport) || !finite(viewport.width) || !finite(viewport.height)) return none;
  const { stickyTop = 0, stickyBottom = 0, gap = 8, edge = 16, side: preferred = "bottom", align = "start" } = opts;
  if (![stickyTop, stickyBottom, gap, edge].every((v) => finite(v) && v >= 0) || !oneOf(preferred, ["bottom", "top"]) || !oneOf(align, ["start", "center"])) return none;
  const room = { left: edge, right: viewport.width - edge, top: edge + stickyTop, bottom: viewport.height - edge - stickyBottom };
  if (room.right - room.left < overlay.width || room.bottom <= room.top) return none;

  // The side's room starts at the gap from the trigger, and never outside the room itself.
  const start = Math.max(anchor.y + anchor.height + gap, room.top);
  const end = Math.min(anchor.y - gap, room.bottom);
  const space = { bottom: room.bottom - start, top: end - room.top };
  const other = preferred === "bottom" ? "top" : "bottom";
  // Flip only when the preferred side cannot hold the overlay and the other side can.
  const flipped = space[preferred] < overlay.height && space[other] >= overlay.height;
  const side = flipped ? other : preferred;

  const wanted = align === "center" ? anchor.x + anchor.width / 2 - overlay.width / 2 : anchor.x;
  const x = Math.min(Math.max(wanted, room.left), room.right - overlay.width);
  const shifted = x !== wanted;

  const available = space[side];
  if (available <= 0) return none;
  const limited = overlay.height > available;
  const height = limited ? available : overlay.height;
  const y = side === "bottom" ? start : end - height;

  const underTop = stickyTop > 0 && anchor.y + anchor.height <= stickyTop;
  const underBottom = stickyBottom > 0 && anchor.y >= viewport.height - stickyBottom;
  const hidden = underTop || underBottom;
  return { rect: { x, y, width: overlay.width, height }, side, steps: { flipped, shifted, limited }, hidden, rule: "026.flip-shift-limit" };
}

module.exports = { chooseOverlay, chooseFeedback, chooseWait, chooseChoice, hoverIntent, stagger, placeOverlay };
