"use strict";

// Properties of skill/tools/rule-model/rule-model.cjs and mutants of each function, in the shape of
// room-model.test.cjs: a property that no mutant can fail proves nothing, so every mutant must be
// rejected by at least one property of its function, and a mutant that passes them all fails the test
// and is named. A "domain: ..." mutant is told apart only by the properties whose name starts with
// "returns" (the neutral value where a note decides nothing or the input is outside the domain).
// The run is seeded; ROOM_MODEL_REJECTIONS=1 prints which property rejects which mutant.

const assert = require("node:assert/strict");
const test = require("node:test");
const fc = require("fast-check");
const real = require("../skill/tools/rule-model/rule-model.cjs");

const RUN = { seed: 420, numRuns: 300, verbose: 0 };
const assertProperty = (property) => fc.assert(property, RUN);
const bool = fc.boolean();
const maybe = (arbitrary) => fc.option(arbitrary, { nil: undefined });
const maybeBool = maybe(bool);

// ---------- generators ----------

const overlayInfo = fc.record({ about: fc.constant("info"), target: fc.constantFrom("element", "area"), needsClick: maybeBool, touch: maybeBool });
const overlayAction = fc.record({ about: fc.constant("action"), reversible: bool, scope: fc.constantFrom("item", "large"), anchored: maybeBool });
const overlayForm = fc.record({ about: fc.constant("form"), length: maybe(fc.constantFrom("short", "long")), needsPage: maybeBool, wantsWidth: maybeBool, mainTask: maybeBool, ownUrl: maybeBool });
const overlayInput = fc.oneof(overlayInfo, overlayAction, overlayForm);

const feedbackInput = fc.record({
  cause: fc.constantFrom("own-now", "other", "system", "own-earlier"),
  need: maybe(fc.constantFrom("none", "step", "decision", "fix")),
  irreversible: maybeBool, running: maybeBool, fieldError: maybeBool, lookOnly: maybeBool, matters: maybeBool,
});
// No flag that decides by itself: the cases the note's two questions settle.
const plainFeedback = fc.record({ cause: fc.constantFrom("own-now", "other", "system", "own-earlier"), need: fc.constantFrom("none", "step", "decision") });

const waitInput = fc.record({
  shape: fc.constantFrom("action", "content", "stream", "hidden"),
  durationMs: fc.double({ min: 0, max: 60000, noNaN: true }),
  layoutKnown: maybeBool, hasData: maybeBool, iconMeansAction: maybeBool,
  highSuccess: maybeBool, easyToReverse: maybeBool, highCost: maybeBool, countable: maybeBool,
});
const actionWait = fc.record({ shape: fc.constant("action"), durationMs: fc.double({ min: 0, max: 60000, noNaN: true }), countable: maybeBool, iconMeansAction: fc.constant(false) });
const actionWaitIn = (min, max) => fc.record({ shape: fc.constant("action"), durationMs: fc.double({ min, max, noNaN: true }), countable: maybeBool, iconMeansAction: fc.constant(false) });

const oneOfInput = fc.record({ question: fc.constant("one-of"), count: fc.integer({ min: 2, max: 400 }), short: maybeBool, needsLine: maybeBool, dynamic: maybeBool, huge: maybeBool });
const choiceInput = fc.oneof(
  oneOfInput,
  fc.record({ question: fc.constant("toggle"), effect: fc.constantFrom("immediate", "on-submit"), bothSidesNamed: maybeBool, count: fc.constant(2), short: maybeBool }),
  fc.record({ question: fc.constantFrom("value", "action", "many-of"), hasPrimary: maybeBool }),
);

const number = fc.integer({ min: -400, max: 400 });
const pt = fc.record({ x: number, y: number });
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
const cornersOf = (r) => [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y }, { x: r.x + r.width, y: r.y + r.height }, { x: r.x, y: r.y + r.height }];
// A popover on any side of the pointer, and a pointer part of the way along a straight line from its
// previous position to any point of the popover.
const zone = fc.record({
  x: fc.integer({ min: -300, max: 300 }), y: fc.integer({ min: -300, max: 300 }),
  width: fc.integer({ min: 20, max: 300 }), height: fc.integer({ min: 20, max: 400 }),
  from: pt, toX: fc.double({ min: 0, max: 1, noNaN: true }), toY: fc.double({ min: 0, max: 1, noNaN: true }),
  along: fc.double({ min: 0, max: 1, noNaN: true }),
}).map((z) => {
  const popover = { x: z.x, y: z.y, width: z.width, height: z.height };
  const target = { x: popover.x + z.toX * popover.width, y: popover.y + z.toY * popover.height };
  const pointer = { x: z.from.x + (target.x - z.from.x) * z.along, y: z.from.y + (target.y - z.from.y) * z.along };
  return { popover, previous: z.from, pointer };
}).filter((z) => !inRect(z.previous, z.popover) && !inRect(z.pointer, z.popover));
// The eight symmetries of the square, applied to a whole scene.
const SYMMETRIES = [
  (p) => ({ x: p.x, y: p.y }), (p) => ({ x: -p.y, y: p.x }), (p) => ({ x: -p.x, y: -p.y }), (p) => ({ x: p.y, y: -p.x }),
  (p) => ({ x: -p.x, y: p.y }), (p) => ({ x: p.x, y: -p.y }), (p) => ({ x: p.y, y: p.x }), (p) => ({ x: -p.y, y: -p.x }),
];
function transformed(z, move) {
  const corners = cornersOf(z.popover).map(move);
  const xs = corners.map((c) => c.x);
  const ys = corners.map((c) => c.y);
  const popover = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  return { popover, previous: move(z.previous), pointer: move(z.pointer) };
}

// ---------- the source's three pointer paths (Haz, x.com/diegohaz/status/2128298193737965651) ----------
// "1. Diagonal. From the item that opens a submenu, straight to the last item of the submenu. The
// pointer crosses the next item on the way. 2. Stop. The same move, but the pointer stops on that next
// item. Now that item must respond. 3. Hover card. From the end of a wide link, straight to the button
// in its hover card." A pointer moves 1 px/ms and reports every 8 ms; time is stepped 1 ms at a time.
// The item under a stopped pointer must respond within 55 ms, the drag latency Deber et al. (CHI 2015)
// found noticeable on indirect touch input.
const MENU = {
  owner: "A",
  items: { A: { x: 0, y: 0, width: 200, height: 32 }, B: { x: 0, y: 32, width: 200, height: 32 }, C: { x: 0, y: 64, width: 200, height: 32 } },
  popover: { x: 204, y: 0, width: 200, height: 160 },
};
const CARD = { owner: "link", items: { link: { x: 0, y: 0, width: 400, height: 20 } }, popover: { x: 0, y: 28, width: 360, height: 120 } };
function line(from, to, stopAt = 1) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const samples = [];
  for (let t = 0; t <= length * stopAt; t += 8) samples.push({ t, x: from.x + ((to.x - from.x) * t) / length, y: from.y + ((to.y - from.y) * t) / length });
  return samples;
}
const PATHS = {
  diagonal: { scene: MENU, samples: line({ x: 150, y: 16 }, { x: 300, y: 144 }), restMs: 0 },
  stop: { scene: MENU, samples: line({ x: 150, y: 16 }, { x: 300, y: 144 }, 0.18), restMs: 300 },
  "hover card": { scene: CARD, samples: line({ x: 390, y: 10 }, { x: 40, y: 130 }), restMs: 0 },
};
// keep({ previous, pointer, popover, restMs, outsideMs }) -> whether the open popover stays while the
// pointer is over something else; the popover and its owner always keep it.
function simulate(path, keep) {
  const { scene, samples, restMs } = path;
  const end = samples[samples.length - 1].t + restMs;
  const under = (p) => (inRect(p, scene.popover) ? "popover" : Object.keys(scene.items).find((id) => inRect(p, scene.items[id])) ?? null);
  let active = scene.owner;
  let leftAt = null;
  let at = 0;
  const timeline = [];
  for (let t = 0; t <= end; t += 1) {
    while (at + 1 < samples.length && samples[at + 1].t <= t) at += 1;
    const pointer = samples[at];
    const previous = samples[Math.max(0, at - 1)];
    const over = under(pointer);
    if (active === scene.owner) {
      if (over === "popover" || over === scene.owner) leftAt = null;
      else {
        leftAt ??= t;
        if (!keep({ previous, pointer, popover: scene.popover, restMs: t - pointer.t, outsideMs: t - leftAt })) active = over;
      }
    }
    timeline.push({ t, over, open: active === scene.owner, active });
  }
  return timeline;
}
function passes(name, keep) {
  const path = PATHS[name];
  const timeline = simulate(path, keep);
  if (name === "stop") {
    const stoppedAt = path.samples[path.samples.length - 1].t;
    const at = timeline[stoppedAt + 55];
    return at.over === "B" && at.active === "B";
  }
  const reached = timeline.findIndex((step) => step.over === "popover");
  return reached > 0 && timeline.slice(0, reached + 1).every((step) => step.open) && timeline[timeline.length - 1].open;
}
const viaHoverIntent = (f) => (s) => !f({ type: "safe-zone", previous: s.previous, pointer: s.pointer, popover: s.popover, restMs: s.restMs }).switchNow;

const bookParams = fc.record({ kind: fc.constant("book"), intensity: fc.constantFrom("subtle", "book", "dramatic"), pages: fc.constantFrom(2, 3, 4, 6), closing: maybeBool });
const listParams = fc.record({ kind: fc.constant("list"), stepMs: maybe(fc.integer({ min: 0, max: 100 })), cap: maybe(fc.integer({ min: 1, max: 20 })) });

const placeCase = fc.record({
  anchor: fc.record({ x: fc.integer({ min: -50, max: 1100 }), y: fc.integer({ min: -50, max: 900 }), width: fc.integer({ min: 0, max: 200 }), height: fc.integer({ min: 0, max: 80 }) }),
  overlay: fc.record({ width: fc.integer({ min: 1, max: 400 }), height: fc.integer({ min: 1, max: 900 }) }),
  viewport: fc.record({ width: fc.integer({ min: 420, max: 1200 }), height: fc.integer({ min: 300, max: 1000 }) }),
  options: fc.record({ stickyTop: maybe(fc.integer({ min: 0, max: 80 })), stickyBottom: maybe(fc.integer({ min: 0, max: 80 })) }),
}).map((c) => ({ ...c, options: Object.fromEntries(Object.entries(c.options).filter(([, v]) => v !== undefined)) }));
const room = (c) => {
  const { stickyTop = 0, stickyBottom = 0 } = c.options;
  return { left: 16, right: c.viewport.width - 16, top: 16 + stickyTop, bottom: c.viewport.height - 16 - stickyBottom };
};
const place = (f, c) => f(c.anchor, c.overlay, c.viewport, c.options);

// A row or list of items along an axis, with gaps of 0 or more between them.
const itemsCase = fc.record({
  axis: fc.constantFrom("x", "y"),
  start: fc.integer({ min: -200, max: 200 }),
  items: fc.array(fc.record({ size: fc.integer({ min: 1, max: 80 }), gap: fc.integer({ min: 0, max: 40 }), cross: fc.integer({ min: -50, max: 50 }), crossSize: fc.integer({ min: 1, max: 60 }) }), { minLength: 1, maxLength: 8 }),
  pointer: fc.record({ x: fc.integer({ min: -300, max: 700 }), y: fc.integer({ min: -300, max: 700 }) }),
  dragIndex: fc.nat({ max: 7 }),
}).map((c) => {
  let at = c.start;
  const rects = c.items.map((item) => {
    const r = c.axis === "x" ? { x: at, y: item.cross, width: item.size, height: item.crossSize } : { x: item.cross, y: at, width: item.crossSize, height: item.size };
    at += item.size + item.gap;
    return r;
  });
  return { axis: c.axis, rects, pointer: c.pointer, dragIndex: c.dragIndex % rects.length };
});
const startOf = (axis, r) => (axis === "x" ? r.x : r.y);
const endOf = (axis, r) => (axis === "x" ? r.x + r.width : r.y + r.height);
// The line of every gap, written once more here as the oracle.
const gapLines = (c) => [startOf(c.axis, c.rects[0]), ...c.rects.slice(1).map((r, i) => (endOf(c.axis, c.rects[i]) + startOf(c.axis, r)) / 2), endOf(c.axis, c.rects.at(-1))];

const amplitudeGen = fc.constantFrom(8, 10, 5, 3.5);
const tiltBox = fc.record({ x: fc.integer({ min: -200, max: 200 }), y: fc.integer({ min: -200, max: 200 }), width: fc.integer({ min: 1, max: 600 }), height: fc.integer({ min: 1, max: 600 }) });
const tiltCase = fc.record({ box: tiltBox, fx: fc.double({ min: -1, max: 2, noNaN: true }), fy: fc.double({ min: -1, max: 2, noNaN: true }), maxDeg: fc.double({ min: 0, max: 45, noNaN: true }) })
  .map((c) => ({ ...c, pointer: { x: c.box.x + c.fx * c.box.width, y: c.box.y + c.fy * c.box.height } }));

const PLACEMENTS = ["top", "bottom", "left", "right", "top-left", "top-right", "bottom-left", "bottom-right"];
const tipCase = fc.record({
  anchor: fc.record({ x: fc.integer({ min: -50, max: 1100 }), y: fc.integer({ min: -50, max: 900 }), width: fc.constantFrom(0, 0, 24, 120), height: fc.constantFrom(0, 0, 24, 60) }),
  size: fc.record({ width: fc.integer({ min: 20, max: 300 }), height: fc.integer({ min: 20, max: 200 }) }),
  viewport: fc.record({ width: fc.integer({ min: 420, max: 1200 }), height: fc.integer({ min: 300, max: 1000 }) }),
  gap: fc.integer({ min: 0, max: 24 }),
  hysteresis: fc.integer({ min: 0, max: 60 }),
  preferred: fc.constantFrom(...PLACEMENTS),
  previous: maybe(fc.constantFrom(...PLACEMENTS)),
}).map((c) => ({ ...c, options: Object.fromEntries(Object.entries({ gap: c.gap, hysteresis: c.hysteresis, preferred: c.preferred, previous: c.previous }).filter(([, v]) => v !== undefined)) }));
const tip = (f, c, patch = {}) => f(c.anchor, c.size, c.viewport, { ...c.options, ...patch });
// The rect of a placement before any fitting, written once more here as the oracle.
const tipRect = (c, p, gap = c.gap) => {
  const { anchor: a, size: z } = c;
  const x = p.includes("left") ? a.x - gap - z.width : p.includes("right") ? a.x + a.width + gap : a.x + a.width / 2 - z.width / 2;
  const y = p.includes("top") ? a.y - gap - z.height : p.includes("bottom") ? a.y + a.height + gap : a.y + a.height / 2 - z.height / 2;
  return { x, y, width: z.width, height: z.height };
};
const insideRoom = (c, r, edge = 16) => r.x >= edge && r.y >= edge && r.x + r.width <= c.viewport.width - edge && r.y + r.height <= c.viewport.height - edge;

const lengthGen = fc.integer({ min: 0, max: 5000 });
const limitGen = fc.integer({ min: 1, max: 2000 });
const freshGen = fc.record({ ageMs: fc.integer({ min: 0, max: 100000 }), maxAgeMs: fc.integer({ min: 0, max: 100000 }), connected: bool, retries: fc.integer({ min: 0, max: 20 }), maxRetries: fc.integer({ min: 0, max: 20 }) });

const garbage = fc.anything();
const { finite, isObject, point, rect } = { finite: (v) => typeof v === "number" && Number.isFinite(v), isObject: (v) => v !== null && typeof v === "object" && !Array.isArray(v), point: (v) => isObject(v) && finite(v.x) && finite(v.y), rect: (v) => isObject(v) && finite(v.x) && finite(v.y) && finite(v.width) && finite(v.height) && v.width >= 0 && v.height >= 0 };
// ---------- properties, by function ----------

const properties = {
  chooseOverlay: {
    "a reversible action is done at once with an undo, whatever its scope": (f) => assertProperty(fc.property(overlayAction, (input) => {
      fc.pre(input.reversible);
      assert.equal(f(input).kind, "direct-undo");
    })),
    "an irreversible action is a popconfirm on its own anchored item and a dialog when large": (f) => assertProperty(fc.property(overlayAction, (input) => {
      fc.pre(!input.reversible);
      const kind = f(input).kind;
      if (input.scope === "large") assert.equal(kind, "dialog");
      else assert.equal(kind, input.anchored === true ? "popconfirm" : null);
    })),
    "a drawer never confirms an action": (f) => assertProperty(fc.property(overlayAction, (input) => f(input).kind !== "drawer")),
    "information is a tooltip for an element, a pointer tip for an area, a popover when it needs a click": (f) => assertProperty(fc.property(overlayInfo, (input) => {
      const expected = input.needsClick === true ? "popover" : input.target === "element" ? "tooltip" : "cursor-tip";
      assert.equal(f(input).kind, expected);
    })),
    "what shows on hover is reachable by a tap on touch": (f) => assertProperty(fc.property(overlayInfo, (input) => {
      const result = f(input);
      if (result.kind === "popover") return assert.equal(result.trigger, "click");
      assert.equal(result.trigger, input.touch === true ? "tap" : "hover");
    })),
    "a form is a dialog when short, a drawer when long or needing the page, a page when it is the task": (f) => {
      const form = (extra) => f({ about: "form", ...extra }).kind;
      assert.equal(form({ length: "short" }), "dialog");
      assert.equal(form({ length: "long" }), "drawer");
      assert.equal(form({ length: "short", needsPage: true }), "drawer");
      assert.equal(form({ needsPage: true }), "drawer");
      assert.equal(form({ mainTask: true }), "page");
      assert.equal(form({ ownUrl: true }), "page");
      assert.equal(form({ length: "long", needsPage: true }), "drawer");
    },
    "every answer names its rule, and a null kind names none": (f) => assertProperty(fc.property(overlayInput, (input) => {
      const result = f(input);
      assert.equal(typeof result.rule, "string");
      assert.equal(result.kind === null, result.rule === "none");
      if (result.kind !== null) assert.match(result.rule, /^009\.[a-z-]+$/, "a rule names its note");
    })),
    "returns the neutral value where the note decides nothing": (f) => {
      assert.deepEqual(f({ about: "action", reversible: false, scope: "item" }), { kind: null, rule: "none" }, "an irreversible item with no button to anchor to");
      assert.equal(f({ about: "form", length: "short", mainTask: true }).kind, null, "short and the main task");
      assert.equal(f({ about: "form", length: "short", wantsWidth: true }).kind, null, "short but wants width");
      assert.equal(f({ about: "form" }).kind, null);
    },
    "returns the neutral value outside the domain": (f) => {
      for (const bad of [undefined, null, 3, "info", [], {}, { about: "toast" }, { about: "info", target: "page" }, { about: "action", reversible: "yes", scope: "item" }, { about: "action", reversible: false, scope: "huge" }, { about: "form", length: "medium" }]) {
        assert.deepEqual(f(bad), { kind: null, rule: "none" }, JSON.stringify(bad));
      }
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  chooseFeedback: {
    "a toast follows the person's own action and a notification follows anyone else's": (f) => assertProperty(fc.property(plainFeedback, (input) => {
      const { kind } = f(input);
      if (input.cause !== "own-now") assert.equal(kind, "notification");
      else assert.equal(kind, { none: "toast-status", step: "toast-action", decision: null }[input.need]);
    })),
    "something that must be fixed stays on the item, for every cause": (f) => assertProperty(fc.property(feedbackInput, (input) => {
      fc.pre(input.need === "fix" && input.fieldError !== true && input.lookOnly !== true && !(input.irreversible === true && input.cause === "own-now"));
      assert.equal(f(input).kind, "inline");
    })),
    "an irreversible action of one's own is confirmed before, not told after": (f) => assertProperty(fc.property(feedbackInput, (input) => {
      fc.pre(input.irreversible === true && input.cause === "own-now" && input.fieldError !== true && input.lookOnly !== true);
      assert.equal(f(input).kind, "confirm-before");
    })),
    "a field error is shown next to the field and a glance-only change is a badge": (f) => {
      assert.equal(f({ cause: "own-now", fieldError: true }).kind, "inline");
      assert.equal(f({ cause: "system", lookOnly: true }).kind, "badge");
    },
    "a toast times out at the note's numbers and a notification stays": (f) => assertProperty(fc.property(feedbackInput, (input) => {
      const result = f(input);
      if (result.kind === "toast-status") assert.deepEqual(result.dismiss, { minMs: 3000, maxMs: 5000 });
      else if (result.kind === "toast-action") assert.deepEqual(result.dismiss, { minMs: 5000, maxMs: null });
      else if (result.kind === "toast-progress") assert.deepEqual(result.dismiss, { minMs: 3000, maxMs: 3000 });
      else assert.equal(result.dismiss, null, `${result.kind} does not time out`);
    })),
    "only the person's own action can raise a toast": (f) => assertProperty(fc.property(feedbackInput, (input) => {
      fc.pre(input.cause !== "own-now");
      assert.ok(!String(f(input).kind).startsWith("toast"));
    })),
    "running work of one's own is a progress toast": (f) => {
      assert.equal(f({ cause: "own-now", need: "none", running: true }).kind, "toast-progress");
      assert.equal(f({ cause: "own-now", need: "none", running: false }).kind, "toast-status");
    },
    "returns the neutral value where the notes disagree": (f) => {
      assert.equal(f({ cause: "own-now", need: "decision" }).kind, null);
      assert.equal(f({ cause: "other", need: "none", matters: false }).kind, null);
      assert.equal(f({ cause: "other", need: "none", matters: true }).kind, "notification");
    },
    "returns the neutral value outside the domain": (f) => {
      for (const bad of [undefined, null, 1, {}, { cause: "me" }, { cause: "own-now", need: "later" }]) assert.deepEqual(f(bad), { kind: null, rule: "none", dismiss: null }, JSON.stringify(bad));
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  chooseWait: {
    "under 300 ms an action shows no loader of its own": (f) => assertProperty(fc.property(actionWaitIn(0, 299.999), (input) => {
      assert.equal(f(input).kind, "none");
    })),
    "a button whose icon means the action turns it even when the answer is quick": (f) => assert.equal(f({ shape: "action", durationMs: 100, iconMeansAction: true }).kind, "spinner"),
    "from 300 ms to 3 s an action gets a spinner that waits 300 ms and stays 500": (f) => assertProperty(fc.property(actionWaitIn(300, 3000), (input) => {
      const result = f(input);
      assert.equal(result.kind, "spinner");
      assert.deepEqual(result.timing, { showAfterMs: 300, minShownMs: 500 });
    })),
    "past 3 s an action gets progress, by count when it can be counted": (f) => assertProperty(fc.property(actionWaitIn(3000.001, 60000), (input) => {
      const result = f(input);
      assert.equal(result.kind, "progress");
      assert.equal(result.rule, input.countable === true ? "017.progress-counted" : "017.progress-stage");
      assert.equal(result.timing, null);
    })),
    "a longer wait never shows a lighter indicator": (f) => assertProperty(fc.property(actionWait, fc.double({ min: 0, max: 60000, noNaN: true }), (input, other) => {
      const rank = { none: 0, spinner: 1, progress: 2 };
      const [short, long] = input.durationMs <= other ? [input.durationMs, other] : [other, input.durationMs];
      assert.ok(rank[f({ ...input, durationMs: short }).kind] <= rank[f({ ...input, durationMs: long }).kind]);
    })),
    "an easily reversed, likely action is optimistic unless it costs something": (f) => assertProperty(fc.property(waitInput, (input) => {
      fc.pre(input.shape === "action");
      const optimistic = input.highSuccess === true && input.easyToReverse === true && input.highCost !== true;
      assert.equal(f(input).kind === "optimistic", optimistic);
    })),
    "content of a known layout is a skeleton from 300 ms, and old data is kept while refreshing": (f) => assertProperty(fc.property(fc.double({ min: 0, max: 60000, noNaN: true }), bool, (durationMs, hasData) => {
      const result = f({ shape: "content", durationMs, layoutKnown: true, hasData });
      if (hasData) return assert.equal(result.kind, "keep-previous");
      assert.equal(result.kind, durationMs < 300 ? "none" : "skeleton");
      if (durationMs >= 300) assert.deepEqual(result.timing, { showAfterMs: 300, minShownMs: 500 });
    })),
    "a streamed answer and a wait nobody needs to see do not depend on the duration": (f) => assertProperty(fc.property(waitInput, (input) => {
      if (input.shape === "stream") assert.equal(f(input).kind, "ai-answer");
      if (input.shape === "hidden") assert.equal(f(input).kind, "background");
    })),
    "only a spinner or a skeleton carries a delay": (f) => assertProperty(fc.property(waitInput, (input) => {
      const result = f(input);
      assert.equal(result.timing !== null, result.kind === "spinner" && input.shape === "action" && input.durationMs >= 300 || result.kind === "skeleton");
    })),
    "returns the neutral value where the note decides nothing": (f) => {
      assert.equal(f({ shape: "content", durationMs: 800 }).kind, null, "a layout that is not known");
      assert.equal(f({ shape: "content", durationMs: 800, layoutKnown: false }).kind, null);
    },
    "returns the neutral value outside the domain": (f) => {
      for (const bad of [undefined, null, 5, {}, { shape: "page" }, { shape: "action" }, { shape: "action", durationMs: NaN }, { shape: "action", durationMs: -1 }, { shape: "content", durationMs: Infinity, layoutKnown: true }]) {
        assert.deepEqual(f(bad), { kind: null, rule: "none", timing: null }, JSON.stringify(bad));
      }
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  chooseChoice: {
    "one thing on or off is never a radio": (f) => assertProperty(fc.property(choiceInput, (input) => {
      fc.pre(input.question === "toggle" && input.bothSidesNamed !== true);
      assert.ok(["switch", "checkbox"].includes(f(input).kind));
    })),
    "a switch takes effect at once and a checkbox on submit": (f) => {
      assert.equal(f({ question: "toggle", effect: "immediate" }).kind, "switch");
      assert.equal(f({ question: "toggle", effect: "on-submit" }).kind, "checkbox");
    },
    "a toggle whose both sides have names is a choice of one of two": (f) => assertProperty(fc.property(bool, maybeBool, (short, needsLine) => {
      assert.deepEqual(f({ question: "toggle", effect: "immediate", bothSidesNamed: true, short, needsLine }), f({ question: "one-of", count: 2, short, needsLine }));
    })),
    "two to five short options are segmented, six or more a select": (f) => assertProperty(fc.property(oneOfInput, (input) => {
      fc.pre(input.dynamic !== true && input.huge !== true && input.needsLine !== true);
      const { kind } = f(input);
      if (input.count >= 6) assert.equal(kind, "select");
      else assert.equal(kind, input.short === true ? "segmented" : null);
    })),
    "two to five options that each need a line are radio buttons": (f) => assertProperty(fc.property(oneOfInput, fc.integer({ min: 2, max: 5 }), (input, count) => {
      assert.equal(f({ ...input, count, needsLine: true, dynamic: false, huge: false }).kind, "radio");
    })),
    "options that change or can grow are a select, however few": (f) => assertProperty(fc.property(oneOfInput, (input) => {
      const result = f({ ...input, dynamic: true });
      assert.equal(result.kind, "select");
    })),
    "hundreds of options get a search field, fewer do not": (f) => assertProperty(fc.property(oneOfInput, (input) => {
      const result = f(input);
      if (result.kind === "select") assert.equal(result.search, input.huge === true);
      else assert.equal(Object.hasOwn(result, "search"), false);
    })),
    "a longer list never turns back into a lighter control": (f) => assertProperty(fc.property(fc.integer({ min: 2, max: 40 }), fc.integer({ min: 0, max: 40 }), bool, (count, extra, short) => {
      const input = (n) => ({ question: "one-of", count: n, short });
      if (f(input(count)).kind === "select") assert.equal(f(input(count + extra)).kind, "select");
    })),
    "a value is a select, an action a menu, and a main action with its siblings a split button": (f) => {
      assert.equal(f({ question: "value" }).kind, "select");
      assert.equal(f({ question: "action" }).kind, "dropdown-menu");
      assert.equal(f({ question: "action", hasPrimary: true }).kind, "split-button");
      assert.equal(f({ question: "many-of" }).kind, "checkbox");
    },
    "returns the neutral value where the note decides nothing": (f) => {
      assert.equal(f({ question: "one-of", count: 3 }).kind, null, "three options that are neither short nor in need of a line");
      assert.equal(f({ question: "toggle" }).kind, null, "a toggle that does not say when it takes effect");
    },
    "returns the neutral value outside the domain": (f) => {
      for (const bad of [undefined, null, 4, {}, { question: "slider" }, { question: "one-of" }, { question: "one-of", count: 1 }, { question: "one-of", count: 2.5 }, { question: "one-of", count: NaN }]) {
        assert.deepEqual(f(bad), { kind: null, rule: "none" }, JSON.stringify(bad));
      }
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  hoverIntent: {
    "a label waits 500 ms cold, shows at once warm and hides at once": (f) => {
      assert.deepEqual(f({ type: "delay", size: "label" }), { openMs: 500, closeMs: 0, cooldownMs: 400, rule: "025.label-cold" });
      assert.deepEqual(f({ type: "delay", size: "label", warm: true }), { openMs: 0, closeMs: 0, cooldownMs: 400, rule: "025.label-warm" });
    },
    "the larger the overlay the longer it waits to open and to close": (f) => {
      const at = (size) => f({ type: "delay", size });
      assert.ok(at("label").openMs < at("card").openMs && at("card").openMs < at("preview").openMs);
      assert.ok(at("label").closeMs < at("card").closeMs && at("card").closeMs < at("preview").closeMs);
      assert.deepEqual([at("card").openMs, at("card").closeMs, at("preview").openMs, at("preview").closeMs], [700, 300, 900, 400]);
    },
    "a cascade opens in 220 ms, closes in 360 and opens a dragged-over folder in 420": (f) => {
      assert.deepEqual(f({ type: "delay", size: "cascade" }), { openMs: 220, closeMs: 360, dragOpenMs: 420, rule: "002.cascade" });
      assert.deepEqual(f({ type: "delay", size: "cascade", warm: true }), f({ type: "delay", size: "cascade" }));
    },
    "a pointer on its way to any point of the popover is safe until it rests 50 ms": (f) => assertProperty(fc.property(zone, fc.integer({ min: 0, max: 49 }), (z, restMs) => {
      const result = f({ type: "safe-zone", ...z, restMs });
      assert.equal(result.safe, true);
      assert.equal(result.switchNow, false);
      const rested = f({ type: "safe-zone", ...z, restMs: 50 });
      assert.equal(rested.switchNow, true, "the item under a pointer that stops responds");
    })),
    "a pointer that turns away is out at once": (f) => assertProperty(fc.property(zone, fc.integer({ min: -60, max: 60 }), fc.integer({ min: -60, max: 60 }), (z, dx, dy) => {
      fc.pre(Math.hypot(dx, dy) >= 1 && cornersOf(z.popover).every((c) => dx * (c.x - z.previous.x) + dy * (c.y - z.previous.y) < 0));
      const pointer = { x: z.previous.x + dx, y: z.previous.y + dy };
      const result = f({ type: "safe-zone", ...z, pointer, restMs: 0 });
      assert.equal(result.safe, false);
      assert.equal(result.switchNow, true);
    })),
    "a pointer that is not safe switches at once": (f) => assertProperty(fc.property(zone, pt, fc.integer({ min: 0, max: 5000 }), (z, pointer, restMs) => {
      const result = f({ type: "safe-zone", ...z, pointer, restMs });
      if (!result.safe) assert.equal(result.switchNow, true);
    })),
    "a pointer inside the popover ends the protection": (f) => assertProperty(fc.property(zone, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (z, a, b) => {
      const pointer = { x: z.popover.x + a * z.popover.width, y: z.popover.y + b * z.popover.height };
      assert.equal(f({ type: "safe-zone", ...z, pointer, restMs: 0 }).safe, false);
    })),
    "the answer is the same wherever the popover opens": (f) => assertProperty(fc.property(zone, pt, fc.integer({ min: 0, max: 100 }), (z, pointer, restMs) => {
      const scene = { ...z, pointer };
      const answer = f({ type: "safe-zone", ...scene, restMs });
      for (const move of SYMMETRIES) assert.deepEqual(f({ type: "safe-zone", ...transformed(scene, move), restMs }), answer);
    })),
    "the shape keeps a 0.5 px buffer at its edge": (f) => {
      // From (0, 50) to the corner (100, 0): at x = 50 the edge is at y = 25, and 1 px of y is 0.894 px from it.
      const at = (y) => f({ type: "safe-zone", previous: { x: 0, y: 50 }, pointer: { x: 50, y }, popover: { x: 100, y: 0, width: 100, height: 100 }, restMs: 0 }).safe;
      assert.equal(at(24.6), true);
      assert.equal(at(24.3), false);
    },
    "passes the source's three pointer paths: diagonal, stop and hover card": (f) => {
      for (const name of Object.keys(PATHS)) assert.equal(passes(name, viaHoverIntent(f)), true, name);
    },
    "returns the neutral value where the note decides nothing": (f) => {
      assert.equal(f({ type: "delay", size: "card", warm: true }).rule, "none");
      assert.equal(f({ type: "delay", size: "preview", warm: true }).rule, "none");
    },
    "returns the neutral value outside the domain": (f) => {
      const none = { openMs: null, closeMs: null, rule: "none" };
      for (const bad of [undefined, null, 1, {}, { type: "hover" }, { type: "delay" }, { type: "delay", size: "page" }, { type: "delay", size: "label", warm: "yes" }]) assert.deepEqual(f(bad), none, JSON.stringify(bad));
      const zoneBase = { type: "safe-zone", popover: { x: 92, y: 0, width: 100, height: 100 }, previous: { x: 50, y: 50 }, pointer: { x: 60, y: 50 }, restMs: 0 };
      assert.equal(f(zoneBase).safe, true);
      for (const patch of [{ previous: null }, { pointer: { x: NaN, y: 1 } }, { popover: { x: 0, y: 0, width: -1, height: 1 } }, { popover: { x: 92, y: 0, width: 0, height: 100 } }, { popover: { x: 92, y: 0, width: 100, height: 0 } }, { restMs: -1 }, { restMs: NaN }, { popover: null }]) {
        assert.deepEqual(f({ ...zoneBase, ...patch }), { safe: false, switchNow: true, rule: "none" }, JSON.stringify(patch));
      }
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  stagger: {
    "opening delays are 28 ms times the layer and never decrease": (f) => assertProperty(fc.property(bookParams, (params) => {
      fc.pre(params.closing !== true);
      let last = -1;
      for (let n = 0; n <= params.pages + 1; n++) {
        const { delayMs } = f(n, params);
        assert.equal(delayMs, 28 * n);
        assert.ok(delayMs >= last);
        last = delayMs;
      }
    })),
    "closing runs in reverse: the innermost page first, the cover last, never increasing": (f) => assertProperty(fc.property(bookParams, (params) => {
      const closing = { ...params, closing: true };
      assert.equal(f(params.pages, closing).delayMs, 0);
      assert.equal(f(0, closing).delayMs, 28 * params.pages);
      let last = Infinity;
      for (let n = 0; n <= params.pages + 1; n++) {
        const { delayMs } = f(n, closing);
        assert.ok(delayMs <= last && delayMs >= 0);
        last = delayMs;
      }
      for (let n = 0; n <= params.pages; n++) assert.equal(f(n, closing).delayMs, f(params.pages - n, { ...params, closing: false }).delayMs, "closing is the opening order reversed");
    })),
    "the angle is the intensity times 0.7 to the layer, and falls with the layer": (f) => assertProperty(fc.property(bookParams, (params) => {
      const A = { subtle: 24, book: 42, dramatic: 60 }[params.intensity];
      assert.equal(f(0, params).angleDeg, A);
      for (let n = 0; n <= params.pages; n++) {
        const { angleDeg } = f(n, params);
        assert.ok(Math.abs(angleDeg - A * 0.7 ** n) < 1e-9);
        if (n > 0) assert.ok(angleDeg < f(n - 1, params).angleDeg);
      }
    })),
    "the back board never turns": (f) => assertProperty(fc.property(bookParams, (params) => assert.equal(f(params.pages + 1, params).angleDeg, 0))),
    "a stronger intensity turns every layer further": (f) => assertProperty(fc.property(fc.integer({ min: 0, max: 4 }), (n) => {
      const at = (intensity) => f(n, { kind: "book", intensity, pages: 4 }).angleDeg;
      assert.ok(at("subtle") < at("book") && at("book") < at("dramatic"));
    })),
    "a list steps 30 ms apart up to the cap and then holds, never decreasing": (f) => assertProperty(fc.property(listParams, fc.integer({ min: 0, max: 60 }), (params, n) => {
      const step = params.stepMs ?? 30;
      const cap = params.cap ?? 8;
      const { delayMs } = f(n, params);
      assert.equal(delayMs, step * Math.min(n, cap - 1));
      assert.ok(delayMs >= f(Math.max(0, n - 1), params).delayMs);
      assert.equal(f(0, params).delayMs, 0);
      assert.equal(f(n, params).angleDeg, 0, "a list does not turn");
    })),
    "returns the neutral value outside the domain": (f) => {
      const none = { delayMs: 0, angleDeg: 0, rule: "none" };
      for (const [n, params] of [[-1, { kind: "list" }], [1.5, { kind: "list" }], [NaN, { kind: "list" }], [6, { kind: "book", pages: 4 }], [0, { kind: "book", pages: 0 }], [0, { kind: "book", intensity: "wild" }], [0, { kind: "book", intensity: -3 }], [0, { kind: "list", cap: 0 }], [0, { kind: "list", stepMs: -1 }], [0, { kind: "carousel" }], [0, null], [0, undefined]]) {
        assert.deepEqual(f(n, params), none, JSON.stringify([n, params]));
      }
      assertProperty(fc.property(garbage, garbage, (n, params) => { f(n, params); }));
    },
  },
  placeOverlay: {
    "the rect lies inside the viewport less 16 px and the sticky bars whenever one is returned": (f) => assertProperty(fc.property(placeCase, (c) => {
      const result = place(f, c);
      if (result.rect === null) return;
      const r = room(c);
      const { x, y, width, height } = result.rect;
      assert.ok(x >= r.left - 1e-9 && x + width <= r.right + 1e-9, "horizontally");
      assert.ok(y >= r.top - 1e-9 && y + height <= r.bottom + 1e-9, "vertically");
    })),
    "an overlay that fits below stays below, 8 px from the trigger, and does not move sideways when it fits": (f) => assertProperty(fc.property(placeCase, (c) => {
      const r = room(c);
      const bottom = c.anchor.y + c.anchor.height + 8;
      fc.pre(bottom >= r.top && bottom + c.overlay.height <= r.bottom && c.overlay.width <= r.right - r.left);
      const result = place(f, c);
      assert.equal(result.side, "bottom");
      assert.deepEqual(result.rect, { x: Math.min(Math.max(c.anchor.x, r.left), r.right - c.overlay.width), y: bottom, width: c.overlay.width, height: c.overlay.height });
      assert.deepEqual([result.steps.flipped, result.steps.limited], [false, false]);
    })),
    "it flips when it does not fit below but fits above, 8 px from the trigger": (f) => assertProperty(fc.property(placeCase, (c) => {
      const r = room(c);
      const below = r.bottom - Math.max(c.anchor.y + c.anchor.height + 8, r.top);
      const above = Math.min(c.anchor.y - 8, r.bottom) - r.top;
      fc.pre(below < c.overlay.height && above >= c.overlay.height && c.overlay.width <= r.right - r.left);
      const result = place(f, c);
      assert.equal(result.side, "top");
      assert.equal(result.steps.flipped, true);
      assert.equal(result.steps.limited, false);
      assert.equal(result.rect.y + result.rect.height, Math.min(c.anchor.y - 8, r.bottom));
    })),
    "the height is limited only when neither side holds the overlay, to the room of the side kept": (f) => assertProperty(fc.property(placeCase, (c) => {
      const r = room(c);
      const result = place(f, c);
      fc.pre(result.rect !== null);
      const below = r.bottom - Math.max(c.anchor.y + c.anchor.height + 8, r.top);
      const above = Math.min(c.anchor.y - 8, r.bottom) - r.top;
      if (result.steps.limited) {
        assert.ok(c.overlay.height > below && c.overlay.height > above, "neither side holds it");
        assert.equal(result.side, "bottom", "the preferred side is kept");
        assert.equal(result.rect.height, below);
      } else assert.equal(result.rect.height, c.overlay.height);
      assert.ok(!(result.steps.flipped && result.steps.limited), "a flip finds room, so nothing is limited");
    })),
    "the overlay never covers the trigger": (f) => assertProperty(fc.property(placeCase, (c) => {
      const result = place(f, c);
      fc.pre(result.rect !== null);
      const { y, height } = result.rect;
      assert.ok(y >= c.anchor.y + c.anchor.height + 8 - 1e-9 || y + height <= c.anchor.y - 8 + 1e-9);
    })),
    "it shifts sideways into the room and reports it": (f) => assertProperty(fc.property(placeCase, (c) => {
      const r = room(c);
      const result = place(f, c);
      fc.pre(result.rect !== null);
      const wanted = c.anchor.x;
      assert.equal(result.steps.shifted, wanted < r.left || wanted + c.overlay.width > r.right);
      if (!result.steps.shifted) assert.equal(result.rect.x, wanted);
    })),
    "a taller sticky bar never gives the overlay more room": (f) => assertProperty(fc.property(placeCase, fc.integer({ min: 0, max: 60 }), fc.integer({ min: 0, max: 60 }), (c, topMore, bottomMore) => {
      const base = place(f, c);
      const more = place(f, { ...c, options: { stickyTop: (c.options.stickyTop ?? 0) + topMore, stickyBottom: (c.options.stickyBottom ?? 0) + bottomMore } });
      fc.pre(base.rect !== null && more.rect !== null && base.side === more.side);
      assert.ok(more.rect.height <= base.rect.height + 1e-9);
    })),
    "a trigger wholly under a sticky bar hides the overlay": (f) => {
      const call = (anchor, options) => f(anchor, { width: 100, height: 100 }, { width: 800, height: 600 }, options);
      assert.equal(call({ x: 100, y: 10, width: 40, height: 30 }, { stickyTop: 60 }).hidden, true);
      assert.equal(call({ x: 100, y: 40, width: 40, height: 30 }, { stickyTop: 60 }).hidden, false, "partly under is not hidden");
      assert.equal(call({ x: 100, y: 560, width: 40, height: 30 }, { stickyBottom: 60 }).hidden, true);
      assert.equal(call({ x: 100, y: 500, width: 40, height: 30 }, { stickyBottom: 60 }).hidden, false);
      assert.equal(call({ x: 100, y: 10, width: 40, height: 30 }, {}).hidden, false, "no bar, nothing to hide under");
    },
    "pinned: a menu near the bottom flips, one near the right edge shifts, a tall one is capped": (f) => {
      const viewport = { width: 800, height: 600 };
      const flipped = f({ x: 100, y: 500, width: 80, height: 30 }, { width: 200, height: 300 }, viewport);
      assert.deepEqual([flipped.side, flipped.rect], ["top", { x: 100, y: 192, width: 200, height: 300 }]);
      const shifted = f({ x: 700, y: 100, width: 80, height: 30 }, { width: 200, height: 100 }, viewport);
      assert.deepEqual([shifted.rect.x, shifted.steps.shifted], [584, true]);
      const capped = f({ x: 100, y: 300, width: 80, height: 30 }, { width: 200, height: 900 }, viewport);
      assert.deepEqual([capped.side, capped.rect.y, capped.rect.height, capped.steps.limited], ["bottom", 338, 246, true]);
      const sticky = f({ x: 100, y: 300, width: 80, height: 30 }, { width: 200, height: 900 }, viewport, { stickyBottom: 50 });
      assert.equal(sticky.rect.height, 196);
    },
    "returns the neutral value outside the domain": (f) => {
      const none = { rect: null, side: null, steps: { flipped: false, shifted: false, limited: false }, hidden: false, rule: "none" };
      const anchor = { x: 10, y: 10, width: 10, height: 10 };
      const overlay = { width: 100, height: 100 };
      const viewport = { width: 800, height: 600 };
      assert.notEqual(f(anchor, overlay, viewport, {}).rect, null);
      for (const args of [[null, overlay, viewport], [anchor, null, viewport], [anchor, overlay, null], [{ ...anchor, x: NaN }, overlay, viewport], [anchor, { width: -1, height: 1 }, viewport], [anchor, overlay, viewport, { gap: -1 }], [anchor, overlay, viewport, { side: "left" }], [anchor, { width: 900, height: 10 }, viewport], [anchor, overlay, { width: 800, height: 20 }], [anchor, overlay, viewport, { stickyTop: 600 }], [anchor, overlay, viewport, null]]) {
        assert.deepEqual(f(...args), none, JSON.stringify(args));
      }
      assertProperty(fc.property(garbage, garbage, garbage, garbage, (a, o, v, p) => { f(a, o, v, p); }));
    },
  },
  insertionIndex: {
    "the line sits at the edge of the first or last item and at the midpoint of the gap between two": (f) => assertProperty(fc.property(itemsCase, (c) => {
      const lines = gapLines(c);
      const result = f(c.rects, c.pointer, c.axis);
      assert.ok(Number.isInteger(result.index) && result.index >= 0 && result.index <= c.rects.length);
      assert.equal(result.line, lines[result.index]);
    })),
    "no other gap is nearer to the pointer, and a tie takes the lower gap": (f) => assertProperty(fc.property(itemsCase, (c) => {
      const lines = gapLines(c);
      const at = c.axis === "x" ? c.pointer.x : c.pointer.y;
      const result = f(c.rects, c.pointer, c.axis);
      lines.forEach((line, g) => {
        assert.ok(Math.abs(line - at) >= Math.abs(lines[result.index] - at) - 1e-9, "a nearer gap exists");
        if (Math.abs(line - at) === Math.abs(lines[result.index] - at)) assert.ok(g >= result.index, "a tie goes to the lower gap");
      });
    })),
    "moving the pointer forward along the axis never lowers the gap": (f) => assertProperty(fc.property(itemsCase, fc.integer({ min: 0, max: 300 }), (c, by) => {
      const moved = c.axis === "x" ? { x: c.pointer.x + by, y: c.pointer.y } : { x: c.pointer.x, y: c.pointer.y + by };
      assert.ok(f(c.rects, moved, c.axis).index >= f(c.rects, c.pointer, c.axis).index);
    })),
    "the position across the axis does not matter": (f) => assertProperty(fc.property(itemsCase, fc.integer({ min: -500, max: 500 }), (c, across) => {
      const moved = c.axis === "x" ? { x: c.pointer.x, y: across } : { x: across, y: c.pointer.y };
      assert.deepEqual(f(c.rects, moved, c.axis), f(c.rects, c.pointer, c.axis));
    })),
    "the dragged item's own slot (its gap and the next one) is marked and no other": (f) => assertProperty(fc.property(itemsCase, (c) => {
      const result = f(c.rects, c.pointer, c.axis, { dragIndex: c.dragIndex });
      assert.equal(result.own, result.index === c.dragIndex || result.index === c.dragIndex + 1);
      assert.equal(f(c.rects, c.pointer, c.axis).own, false, "no dragged item, no own slot");
      assert.equal(result.index, f(c.rects, c.pointer, c.axis).index, "the own slot does not change the gap");
    })),
    "pinned: three 40 px items 10 px apart": (f) => {
      const rects = [0, 50, 100].map((x) => ({ x, y: 0, width: 40, height: 20 }));
      assert.deepEqual(f(rects, { x: 47, y: 5 }, "x"), { index: 1, line: 45, own: false, rule: "005.insertion-line" });
      assert.equal(f(rects, { x: -90, y: 5 }, "x").index, 0);
      assert.equal(f([{ x: 0, y: 0, width: 10, height: 5 }, { x: 30, y: 0, width: 10, height: 5 }], { x: 10, y: 0 }, "x").index, 0, "equally near the first edge and the middle: the lower gap");
      assert.equal(f(rects, { x: 999, y: 5 }, "x").line, 140);
      assert.equal(f(rects, { x: 5, y: 47 }, "x").index, 0, "a row ignores y");
      assert.equal(f(rects.map(({ x, y, width, height }) => ({ x: y, y: x, width: height, height: width })), { x: 5, y: 72 }, "y").index, 2);
      assert.equal(f(rects, { x: 47, y: 5 }, "x", { dragIndex: 1 }).own, true);
      assert.equal(f(rects, { x: 47, y: 5 }, "x", { dragIndex: 2 }).own, false);
    },
    "returns the neutral value outside the domain": (f) => {
      const none = { index: null, line: null, own: false, rule: "none" };
      const ok = [{ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 0, width: 10, height: 10 }];
      assert.notEqual(f(ok, { x: 5, y: 5 }, "x").index, null);
      for (const args of [[[], { x: 0, y: 0 }, "x"], [null, { x: 0, y: 0 }, "x"], [ok, null, "x"], [ok, { x: NaN, y: 0 }, "x"], [ok, { x: 0, y: 0 }, "z"], [ok, { x: 0, y: 0 }, undefined], [[ok[1], ok[0]], { x: 0, y: 0 }, "x"], [[{ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 0, width: 10, height: 10 }], { x: 0, y: 0 }, "x"], [[{ x: 0, y: 0, width: -1, height: 10 }], { x: 0, y: 0 }, "x"], [ok, { x: 0, y: 0 }, "x", { dragIndex: 2 }], [ok, { x: 0, y: 0 }, "x", { dragIndex: 0.5 }], [ok, { x: 0, y: 0 }, "x", null]]) {
        assert.deepEqual(f(...args), none, JSON.stringify(args));
      }
      assertProperty(fc.property(garbage, garbage, garbage, garbage, (a, b, c, d) => { f(a, b, c, d); }));
    },
  },
  neighbourShift: {
    "item n from the line moves A x 0.7^n and starts 24 ms x n later": (f) => assertProperty(fc.property(fc.integer({ min: 1, max: 30 }), fc.nat(), fc.nat(), amplitudeGen, (count, i, g, A) => {
      const index = i % count;
      const insertAt = g % (count + 1);
      const result = f(index, insertAt, count, A);
      const n = index < insertAt ? insertAt - 1 - index : index - insertAt;
      assert.equal(result.layer, n);
      assert.ok(Math.abs(Math.abs(result.shiftPx) - A * 0.7 ** n) < 1e-9);
      assert.equal(result.delayMs, 24 * n);
    })),
    "the distance falls and the delay grows with the layer, on each side of the line": (f) => assertProperty(fc.property(fc.integer({ min: 2, max: 30 }), fc.nat(), amplitudeGen, (count, g, A) => {
      const insertAt = g % (count + 1);
      for (let i = 1; i < insertAt; i++) { // the left side, walking away from the line
        const near = f(i, insertAt, count, A);
        const far = f(i - 1, insertAt, count, A);
        assert.ok(Math.abs(far.shiftPx) <= Math.abs(near.shiftPx) && far.delayMs >= near.delayMs);
        assert.ok(A === 0 || Math.abs(far.shiftPx) < Math.abs(near.shiftPx));
      }
      for (let i = insertAt + 1; i < count; i++) {
        const near = f(i - 1, insertAt, count, A);
        const far = f(i, insertAt, count, A);
        assert.ok(Math.abs(far.shiftPx) <= Math.abs(near.shiftPx) && far.delayMs >= near.delayMs);
      }
    })),
    "the two sides are mirror images: equal size and delay, opposite directions, both away from the line": (f) => assertProperty(fc.property(fc.integer({ min: 2, max: 30 }), fc.nat(), fc.nat(), amplitudeGen, (count, g, k, A) => {
      const insertAt = 1 + (g % (count - 1));
      const reach = Math.min(insertAt, count - insertAt);
      const n = k % reach;
      const left = f(insertAt - 1 - n, insertAt, count, A);
      const right = f(insertAt + n, insertAt, count, A);
      assert.equal(left.shiftPx, -right.shiftPx);
      assert.equal(left.delayMs, right.delayMs);
      assert.ok(left.shiftPx <= 0 && right.shiftPx >= 0);
      assert.ok(left.shiftPx < 0 && right.shiftPx > 0 || A === 0);
    })),
    "pinned: an icon row leans 10, 7 and 4.9 px with 0, 24 and 48 ms": (f) => {
      const row = [3, 4, 5].map((i) => f(i, 3, 8, 10));
      assert.deepEqual(row.map((r) => r.shiftPx), [10, 7, 4.8999999999999995]);
      assert.deepEqual(row.map((r) => r.delayMs), [0, 24, 48]);
      assert.deepEqual([2, 1, 0].map((i) => f(i, 3, 8, 8).shiftPx), [-8, -5.6, -3.9199999999999995]);
      assert.equal(f(0, 0, 8, 10).shiftPx, 10, "a line before the first item");
      assert.equal(f(7, 8, 8, 10).shiftPx, -10, "a line after the last item");
    },
    "returns the neutral value outside the domain, and without an amplitude": (f) => {
      const none = { shiftPx: 0, delayMs: 0, layer: null, rule: "none" };
      assert.notEqual(f(1, 2, 4, 10).rule, "none");
      for (const args of [[1, 2, 4], [1, 2, 4, undefined], [1, 2, 4, -1], [1, 2, 4, NaN], [-1, 2, 4, 10], [4, 2, 4, 10], [1, -1, 4, 10], [1, 5, 4, 10], [1, 2, 0, 10], [1.5, 2, 4, 10], [1, 2.5, 4, 10], [1, 2, 4.5, 10], [1, 2, 4, "10"]]) {
        assert.deepEqual(f(...args), none, JSON.stringify(args));
      }
      assertProperty(fc.property(garbage, garbage, garbage, garbage, (a, b, c, d) => { f(a, b, c, d); }));
    },
  },
  tilt: {
    "each angle lies within the maximum angle for any pointer, on or off the card": (f) => assertProperty(fc.property(tiltCase, (c) => {
      const { rotateX, rotateY } = f(c.pointer, c.box, c.maxDeg);
      assert.ok(Math.abs(rotateX) <= c.maxDeg && Math.abs(rotateY) <= c.maxDeg);
    })),
    "the direction matches the pointer's side of the centre: right gives +rotateY, below gives -rotateX": (f) => assertProperty(fc.property(tiltCase, (c) => {
      fc.pre(c.fx >= 0 && c.fx <= 1 && c.fy >= 0 && c.fy <= 1 && c.maxDeg > 0);
      const { rotateX, rotateY } = f(c.pointer, c.box, c.maxDeg);
      assert.equal(Math.sign(rotateY), Math.sign(c.fx - 0.5));
      assert.equal(Math.sign(rotateX), -Math.sign(c.fy - 0.5));
    })),
    "the angle is nx x max and -ny x max, so the edges reach the maximum and the centre is flat": (f) => assertProperty(fc.property(tiltCase, (c) => {
      fc.pre(c.fx >= 0 && c.fx <= 1 && c.fy >= 0 && c.fy <= 1 && c.maxDeg > 0);
      const { rotateX, rotateY } = f(c.pointer, c.box, c.maxDeg);
      assert.ok(Math.abs(rotateY - (c.fx * 2 - 1) * c.maxDeg) < 1e-6);
      assert.ok(Math.abs(rotateX + (c.fy * 2 - 1) * c.maxDeg) < 1e-6);
      const { box } = c;
      assert.equal(f({ x: box.x + box.width, y: box.y + box.height }, box, c.maxDeg).rotateY, c.maxDeg);
      assert.equal(f({ x: box.x + box.width, y: box.y + box.height }, box, c.maxDeg).rotateX, -c.maxDeg);
      assert.deepEqual([f({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, box, c.maxDeg).rotateX, f({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, box, c.maxDeg).rotateY], [0, 0]);
    })),
    "mirroring the pointer through the centre negates both angles": (f) => assertProperty(fc.property(tiltCase, (c) => {
      fc.pre(c.fx >= 0 && c.fx <= 1 && c.fy >= 0 && c.fy <= 1);
      const a = f(c.pointer, c.box, c.maxDeg);
      const b = f({ x: 2 * c.box.x + c.box.width - c.pointer.x, y: 2 * c.box.y + c.box.height - c.pointer.y }, c.box, c.maxDeg);
      assert.ok(Math.abs(a.rotateX + b.rotateX) < 1e-6 && Math.abs(a.rotateY + b.rotateY) < 1e-6);
    })),
    "the maximum is 12 degrees unless the caller gives one": (f) => {
      const box = { x: 0, y: 0, width: 100, height: 100 };
      assert.equal(f({ x: 100, y: 50 }, box).rotateY, 12);
      assert.equal(f({ x: 100, y: 50 }, box, 6).rotateY, 6);
      assert.equal(f({ x: 50, y: 100 }, box, 16).rotateX, -16);
    },
    "returns the neutral value outside the domain, and for a pointer off the card": (f) => {
      const none = { rotateX: 0, rotateY: 0, rule: "none" };
      const box = { x: 0, y: 0, width: 100, height: 100 };
      assert.equal(f({ x: 10, y: 10 }, box).rule, "018.tilt");
      for (const args of [[{ x: 101, y: 50 }, box], [{ x: 50, y: -1 }, box], [{ x: NaN, y: 1 }, box], [null, box], [{ x: 1, y: 1 }, null], [{ x: 1, y: 1 }, { ...box, width: 0 }], [{ x: 1, y: 1 }, { ...box, height: -5 }], [{ x: 1, y: 1 }, box, -3], [{ x: 1, y: 1 }, box, NaN], [{ x: 1, y: 1 }, box, "12"]]) {
        assert.deepEqual(f(...args), none, JSON.stringify(args));
      }
      assertProperty(fc.property(garbage, garbage, garbage, (a, b, c) => { f(a, b, c); }));
    },
  },
  reverseCurvature: {
    "the same ring bends the other way outside, with the same size": (f) => assertProperty(fc.property(fc.double({ min: 1e-3, max: 1e5, noNaN: true }), (R) => {
      assert.equal(f(R, true), -f(R, false));
      assert.ok(f(R, true) > 0 && f(R, false) < 0);
    })),
    "the size is 1 over the radius and falls as the radius grows": (f) => assertProperty(fc.property(fc.double({ min: 1e-3, max: 1e5, noNaN: true }), fc.double({ min: 1e-3, max: 1e5, noNaN: true }), (a, b) => {
      assert.equal(Math.abs(f(a, true)), 1 / a);
      fc.pre(a < b);
      assert.ok(f(a, true) > f(b, true) && f(a, false) < f(b, false));
    })),
    "pinned: the note's 22-card ring of radius 693": (f) => {
      assert.equal(f(693, true), 1 / 693);
      assert.equal(f(693, false), -1 / 693);
    },
    "returns the neutral value outside the domain": (f) => {
      for (const args of [[0, true], [-5, false], [NaN, true], [Infinity, true], ["693", true], [693, "yes"], [693, undefined], [693, 1], [null, null]]) assert.equal(f(...args), 0, JSON.stringify(args));
      assertProperty(fc.property(garbage, garbage, (a, b) => { f(a, b); }));
    },
  },
  placeTooltip: {
    "any placement that is returned lies inside the viewport less 16 px": (f) => assertProperty(fc.property(tipCase, (c) => {
      const result = tip(f, c);
      fc.pre(result.rect !== null);
      assert.ok(insideRoom(c, result.rect));
      assert.ok(PLACEMENTS.includes(result.placement));
    })),
    "each of the eight preferred placements, where it fits, is returned as asked and clear of the trigger by the gap": (f) => assertProperty(fc.property(tipCase, (c) => {
      for (const preferred of PLACEMENTS) {
        const r = tipRect(c, preferred);
        const horizontal = preferred === "top" || preferred === "bottom";
        const x = horizontal ? Math.min(Math.max(r.x, 16), c.viewport.width - 16 - r.width) : r.x;
        const y = horizontal || preferred.includes("-") ? r.y : Math.min(Math.max(r.y, 16), c.viewport.height - 16 - r.height);
        fc.pre(insideRoom(c, { ...r, x, y }));
        const result = tip(f, c, { preferred, previous: undefined });
        assert.equal(result.placement, preferred);
        assert.deepEqual(result.rect, { ...r, x, y });
        const a = c.anchor;
        const apart = result.rect.x >= a.x + a.width + c.gap - 1e-9 || result.rect.x + result.rect.width <= a.x - c.gap + 1e-9 || result.rect.y >= a.y + a.height + c.gap - 1e-9 || result.rect.y + result.rect.height <= a.y - c.gap + 1e-9;
        assert.ok(apart, "the tooltip keeps the gap from the trigger");
      }
    })),
    "when the preferred placement does not fit, the next fit comes from its mirrors before any other": (f) => assertProperty(fc.property(tipCase, (c) => {
      const preferred = c.preferred === "top" || c.preferred === "bottom" || c.preferred === "left" || c.preferred === "right" ? "bottom-right" : c.preferred;
      const flipH = preferred.replace(/left|right/, (m) => (m === "left" ? "right" : "left"));
      const fitsPlain = (p) => insideRoom(c, tipRect(c, p));
      fc.pre(!fitsPlain(preferred) && fitsPlain(flipH));
      const result = tip(f, c, { preferred, previous: undefined });
      assert.equal(result.placement, flipH);
    })),
    "after a flip at the edge it comes back only once the pointer is `hysteresis` px further in": (f) => assertProperty(fc.property(fc.integer({ min: 1, max: 60 }), fc.integer({ min: 0, max: 80 }), fc.integer({ min: 0, max: 24 }), (h, d, gap) => {
      const size = { width: 100, height: 40 };
      const viewport = { width: 1000, height: 800 };
      const flipX = viewport.width - 16 - gap - size.width; // the last pointer x where bottom-right fits
      const at = (x, previous) => f({ x, y: 300, width: 0, height: 0 }, size, viewport, { gap, hysteresis: h, previous });
      const x = flipX - d;
      assert.equal(at(x, "bottom-left").placement, d < h ? "bottom-left" : "bottom-right", `at ${d} px in`);
      assert.equal(at(x, undefined).placement, "bottom-right", "without a previous placement the preferred one is taken where it fits");
      assert.equal(at(x, "bottom-right").placement, "bottom-right");
      assert.equal(at(flipX + 1 + d, "bottom-right").placement, "bottom-left", "past the edge it flips at once, with no hysteresis");
      assert.equal(at(flipX + 1 + d, "bottom-left").placement, "bottom-left");
    })),
    "a previous placement that no longer fits is dropped": (f) => {
      const size = { width: 100, height: 40 };
      const viewport = { width: 1000, height: 800 };
      const result = f({ x: 20, y: 300, width: 0, height: 0 }, size, viewport, { gap: 8, hysteresis: 24, previous: "bottom-left" });
      assert.equal(result.placement, "bottom-right", "bottom-left would leave the window");
    },
    "feeding the answer back as the previous placement does not change it": (f) => assertProperty(fc.property(tipCase, (c) => {
      const first = tip(f, c);
      fc.pre(first.rect !== null);
      assert.deepEqual(tip(f, c, { previous: first.placement }), first);
    })),
    "a side placement shifts along the edge and says so, a corner does not": (f) => {
      const viewport = { width: 1000, height: 800 };
      const near = f({ x: 20, y: 300, width: 24, height: 24 }, { width: 200, height: 40 }, viewport, { gap: 8, hysteresis: 24, preferred: "top" });
      assert.deepEqual([near.placement, near.shifted, near.rect.x], ["top", true, 16]);
      const centred = f({ x: 500, y: 300, width: 24, height: 24 }, { width: 200, height: 40 }, viewport, { gap: 8, hysteresis: 24, preferred: "top" });
      assert.deepEqual([centred.shifted, centred.rect.x], [false, 412]);
      const corner = f({ x: 990, y: 300, width: 0, height: 0 }, { width: 100, height: 40 }, viewport, { gap: 8, hysteresis: 24 });
      assert.deepEqual([corner.placement, corner.shifted], ["bottom-left", false]);
    },
    "pinned: the pointer-following bubble sits below and right, then left near the right edge, then above near the bottom": (f) => {
      const viewport = { width: 1000, height: 800 };
      const call = (x, y) => f({ x, y, width: 0, height: 0 }, { width: 100, height: 40 }, viewport, { gap: 8, hysteresis: 24 });
      assert.deepEqual([call(300, 300).placement, call(300, 300).rect], ["bottom-right", { x: 308, y: 308, width: 100, height: 40 }]);
      assert.equal(call(900, 300).placement, "bottom-left");
      assert.equal(call(300, 760).placement, "top-right");
      assert.equal(call(900, 760).placement, "top-left");
    },
    "returns the neutral value outside the domain, without a gap or a hysteresis, or when nothing fits": (f) => {
      const none = { rect: null, placement: null, shifted: false, rule: "none" };
      const anchor = { x: 300, y: 300, width: 0, height: 0 };
      const size = { width: 100, height: 40 };
      const viewport = { width: 1000, height: 800 };
      const options = { gap: 8, hysteresis: 24 };
      assert.notEqual(f(anchor, size, viewport, options).rect, null);
      for (const args of [[anchor, size, viewport], [anchor, size, viewport, null], [anchor, size, viewport, { hysteresis: 24 }], [anchor, size, viewport, { gap: 8 }], [anchor, size, viewport, { gap: -1, hysteresis: 24 }], [anchor, size, viewport, { gap: 8, hysteresis: -1 }], [anchor, size, viewport, { gap: 8, hysteresis: NaN }], [anchor, size, viewport, { ...options, preferred: "middle" }], [anchor, size, viewport, { ...options, previous: "middle" }], [anchor, size, viewport, { ...options, edge: -2 }], [null, size, viewport, options], [anchor, { width: -1, height: 4 }, viewport, options], [anchor, size, null, options], [anchor, { width: 990, height: 40 }, viewport, options], [anchor, size, { width: 1000, height: 60 }, options]]) {
        assert.deepEqual(f(...args), none, JSON.stringify(args));
      }
      assertProperty(fc.property(garbage, garbage, garbage, garbage, (a, b, c, d) => { f(a, b, c, d); }));
    },
  },
  countRing: {
    "over is the length less the limit, never below 0": (f) => assertProperty(fc.property(lengthGen, limitGen, (length, limit) => {
      const result = f(length, limit);
      assert.equal(result.over, Math.max(0, length - limit));
      assert.ok(result.over >= 0);
    })),
    "filled never exceeds the limit, and filled plus over is the length": (f) => assertProperty(fc.property(lengthGen, limitGen, (length, limit) => {
      const result = f(length, limit);
      assert.ok(result.filled <= limit && result.filled >= 0);
      assert.equal(result.filled + result.over, length);
    })),
    "the marked range is exactly the part past the limit": (f) => assertProperty(fc.property(lengthGen, limitGen, (length, limit) => {
      const { mark, over } = f(length, limit);
      if (over === 0) return assert.equal(mark, null);
      assert.deepEqual(mark, { start: limit, end: length });
      assert.equal(mark.end - mark.start, over);
    })),
    "typing one more character never lowers over, and at or under the limit nothing is over": (f) => assertProperty(fc.property(lengthGen, limitGen, (length, limit) => {
      assert.ok(f(length + 1, limit).over >= f(length, limit).over);
      assert.ok(f(length + 1, limit).overRatio >= f(length, limit).overRatio);
      if (length <= limit) assert.deepEqual([f(length, limit).over, f(length, limit).overRatio, f(length, limit).filled], [0, 0, length]);
    })),
    "overRatio is over divided by the limit": (f) => assertProperty(fc.property(lengthGen, limitGen, (length, limit) => {
      assert.equal(f(length, limit).overRatio, f(length, limit).over / limit);
    })),
    "pinned: 12 characters against a limit of 10": (f) => {
      assert.deepEqual(f(12, 10), { filled: 10, over: 2, overRatio: 0.2, mark: { start: 10, end: 12 }, rule: "I-11.count-ring" });
      assert.deepEqual(f(10, 10).mark, null, "exactly at the limit is not over");
      assert.equal(f(11, 10).over, 1);
    },
    "returns the neutral value outside the domain": (f) => {
      const none = { filled: 0, over: 0, overRatio: 0, mark: null, rule: "none" };
      for (const args of [[5, 0], [5, -1], [-1, 10], [1.5, 10], [5, 2.5], [NaN, 10], [5, Infinity], ["5", 10], [5, null], [undefined, undefined]]) assert.deepEqual(f(...args), none, JSON.stringify(args));
      assertProperty(fc.property(garbage, garbage, (a, b) => { f(a, b); }));
    },
  },
  freshness: {
    "connected data is stale exactly when its age is over the threshold, live otherwise": (f) => assertProperty(fc.property(freshGen, (c) => {
      assert.equal(f({ ...c, connected: true }), c.ageMs > c.maxAgeMs ? "stale" : "live");
    })),
    "an age equal to the threshold is still live, one more millisecond is stale": (f) => assertProperty(fc.property(freshGen, (c) => {
      assert.equal(f({ ...c, connected: true, ageMs: c.maxAgeMs }), "live");
      assert.equal(f({ ...c, connected: true, ageMs: c.maxAgeMs + 1 }), "stale");
    })),
    "once stale, a greater age stays stale": (f) => assertProperty(fc.property(freshGen, fc.integer({ min: 0, max: 5000 }), (c, more) => {
      fc.pre(f({ ...c, connected: true }) === "stale");
      assert.equal(f({ ...c, connected: true, ageMs: c.ageMs + more }), "stale");
    })),
    "a lost connection is reconnecting while retries remain and offline after, whatever the age": (f) => assertProperty(fc.property(freshGen, (c) => {
      assert.equal(f({ ...c, connected: false }), c.retries < c.maxRetries ? "reconnecting" : "offline");
    })),
    "the answer is one of the four words, and every one of them can occur": (f) => {
      assertProperty(fc.property(freshGen, (c) => assert.ok(["live", "stale", "reconnecting", "offline"].includes(f(c)))));
      assert.deepEqual([f({ ageMs: 1, maxAgeMs: 5, connected: true, maxRetries: 3 }), f({ ageMs: 9, maxAgeMs: 5, connected: true, maxRetries: 3 }), f({ ageMs: 1, maxAgeMs: 5, connected: false, retries: 2, maxRetries: 3 }), f({ ageMs: 1, maxAgeMs: 5, connected: false, retries: 3, maxRetries: 3 })], ["live", "stale", "reconnecting", "offline"]);
    },
    "returns null for a missing threshold and never assumes one": (f) => assertProperty(fc.property(freshGen, fc.constantFrom("maxAgeMs", "maxRetries"), (c, key) => {
      const { [key]: dropped, ...rest } = c;
      assert.equal(f(rest), null);
      assert.equal(f({ ...c, [key]: undefined }), null);
      assert.equal(f({ ...c, [key]: -1 }), null);
      assert.equal(f({ ...c, [key]: NaN }), null);
    })),
    "returns null outside the domain": (f) => {
      const ok = { ageMs: 1, maxAgeMs: 5, connected: true, retries: 0, maxRetries: 3 };
      assert.equal(f(ok), "live");
      for (const patch of [{ ageMs: -1 }, { ageMs: NaN }, { ageMs: "1" }, { connected: "yes" }, { connected: undefined }, { maxRetries: 1.5 }]) assert.equal(f({ ...ok, ...patch }), null, JSON.stringify(patch));
      assert.equal(f({ ...ok, connected: false, retries: undefined }), null, "a lost connection needs its retry count");
      assert.equal(f({ ...ok, connected: false, retries: -1 }), null);
      for (const input of [null, undefined, 1, "live", [], {}]) assert.equal(f(input), null);
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
};

// ---------- mutants ----------

const mutants = {
  chooseOverlay: {
    "a tooltip that needs a click stays a tooltip": (input) => (input?.about === "info" && input.needsClick ? real.chooseOverlay({ ...input, needsClick: false }) : real.chooseOverlay(input)),
    "an element gets the pointer tip and an area the tooltip": (input) => real.chooseOverlay(input?.about === "info" ? { ...input, target: input.target === "element" ? "area" : "element" } : input),
    "touch is not looked at": (input) => real.chooseOverlay(input?.about === "info" ? { ...input, touch: false } : input),
    "a reversible action asks first": (input) => (input?.about === "action" && input.reversible === true ? real.chooseOverlay({ ...input, reversible: false }) : real.chooseOverlay(input)),
    "a large action is confirmed in a popconfirm": (input) => (input?.about === "action" && input.reversible === false && input.scope === "large" ? { kind: "popconfirm", rule: "x" } : real.chooseOverlay(input)),
    "a large action is confirmed in a drawer": (input) => (input?.about === "action" && input.reversible === false && input.scope === "large" ? { kind: "drawer", rule: "x" } : real.chooseOverlay(input)),
    "a long form goes in a dialog": (input) => { const r = real.chooseOverlay(input); return r.kind === "drawer" && input.length === "long" ? { kind: "dialog", rule: r.rule } : r; },
    "a form that needs the page stays in a dialog": (input) => { const r = real.chooseOverlay(input); return r.kind === "drawer" && input.needsPage === true ? { kind: "dialog", rule: r.rule } : r; },
    "the rule is not named": (input) => { const r = real.chooseOverlay(input); return { ...r, rule: r.kind === null ? r.rule : "" }; },
    "domain: an unanchored irreversible item is guessed a popconfirm": (input) => (input?.about === "action" && input.reversible === false && input.scope === "item" ? { kind: "popconfirm", rule: "guess" } : real.chooseOverlay(input)),
    "domain: a short main-task form is guessed a page": (input) => (input?.about === "form" && input.mainTask === true && input.length === "short" ? { kind: "page", rule: "guess" } : real.chooseOverlay(input)),
    "domain: a form with no length is guessed a dialog": (input) => (input?.about === "form" && Object.keys(input).length === 1 ? { kind: "dialog", rule: "guess" } : real.chooseOverlay(input)),
    "domain: an unknown target is guessed a tooltip": (input) => (input?.about === "info" && !["element", "area"].includes(input.target) ? { kind: "tooltip", rule: "guess", trigger: "hover" } : real.chooseOverlay(input)),
    "domain: throws on null": (input) => { if (input === null) throw new TypeError("null"); return real.chooseOverlay(input); },
  },
  chooseFeedback: {
    "the person's own action is a notification": (input) => real.chooseFeedback(input?.cause === "own-now" ? { ...input, cause: "other" } : input),
    "someone else's news is a toast": (input) => { const r = real.chooseFeedback(input); return r.kind === "notification" ? { kind: "toast-status", rule: r.rule, dismiss: { minMs: 3000, maxMs: 5000 } } : r; },
    "an irreversible action is told after": (input) => real.chooseFeedback(input?.irreversible ? { ...input, irreversible: false } : input),
    "a failure to fix is a toast": (input) => { const r = real.chooseFeedback(input); return r.rule === "016.fix-on-item" ? { kind: "toast-status", rule: r.rule, dismiss: { minMs: 3000, maxMs: 5000 } } : r; },
    "a status toast stays ten seconds": (input) => { const r = real.chooseFeedback(input); return r.kind === "toast-status" ? { ...r, dismiss: { minMs: 3000, maxMs: 10000 } } : r; },
    "an action toast can go in three seconds": (input) => { const r = real.chooseFeedback(input); return r.kind === "toast-action" ? { ...r, dismiss: { minMs: 3000, maxMs: null } } : r; },
    "a notification times out": (input) => { const r = real.chooseFeedback(input); return r.kind === "notification" ? { ...r, dismiss: { minMs: 5000, maxMs: 5000 } } : r; },
    "running work is a status toast": (input) => real.chooseFeedback(input ? { ...input, running: false } : input),
    "a field error is a toast": (input) => { const r = real.chooseFeedback(input); return r.rule === "016.field-error" ? { kind: "toast-status", rule: r.rule, dismiss: { minMs: 3000, maxMs: 5000 } } : r; },
    "domain: an own action with a decision is guessed a toast": (input) => (input?.cause === "own-now" && input.need === "decision" && !input.fieldError && !input.lookOnly && !input.irreversible ? { kind: "toast-action", rule: "guess", dismiss: { minMs: 5000, maxMs: null } } : real.chooseFeedback(input)),
    "domain: news that would not matter is guessed a toast": (input) => (input?.cause === "other" && input.matters === false && !input.irreversible && (input.need ?? "none") !== "fix" ? { kind: "toast-status", rule: "guess", dismiss: { minMs: 3000, maxMs: 5000 } } : real.chooseFeedback(input)),
    "domain: an unknown cause is guessed an own action": (input) => (input && typeof input === "object" && !["own-now", "other", "system", "own-earlier"].includes(input.cause) ? real.chooseFeedback({ ...input, cause: "own-now" }) : real.chooseFeedback(input)),
  },
  chooseWait: {
    "a quick action still shows a spinner": (input) => (input?.shape === "action" && input.durationMs < 300 && !input.iconMeansAction ? { kind: "spinner", rule: "x", timing: { showAfterMs: 300, minShownMs: 500 } } : real.chooseWait(input)),
    "exactly 300 ms shows nothing": (input) => (input?.shape === "action" && input.durationMs === 300 ? { kind: "none", rule: "x", timing: null } : real.chooseWait(input)),
    "the icon button does not turn": (input) => real.chooseWait(input?.shape === "action" ? { ...input, iconMeansAction: false } : input),
    "the spinner has no minimum time": (input) => { const r = real.chooseWait(input); return r.timing ? { ...r, timing: { showAfterMs: 300, minShownMs: 0 } } : r; },
    "the spinner shows at once": (input) => { const r = real.chooseWait(input); return r.timing ? { ...r, timing: { showAfterMs: 0, minShownMs: 500 } } : r; },
    "progress starts at one second": (input) => (input?.shape === "action" && input.durationMs > 1000 && input.durationMs <= 3000 && !input.highSuccess ? { kind: "progress", rule: "017.progress-stage", timing: null } : real.chooseWait(input)),
    "progress never starts": (input) => { const r = real.chooseWait(input); return r.kind === "progress" ? { ...r, kind: "spinner" } : r; },
    "a long wait keeps its spinner timing": (input) => { const r = real.chooseWait(input); return r.kind === "progress" ? { ...r, timing: { showAfterMs: 300, minShownMs: 500 } } : r; },
    "a payment is optimistic": (input) => real.chooseWait(input ? { ...input, highCost: false } : input),
    "an optimistic action must be slow": (input) => (input?.shape === "action" && input.highSuccess && input.easyToReverse && !input.highCost && input.durationMs < 300 ? { kind: "none", rule: "x", timing: null } : real.chooseWait(input)),
    "content gets a spinner": (input) => { const r = real.chooseWait(input); return r.kind === "skeleton" ? { ...r, kind: "spinner" } : r; },
    "a skeleton replaces the old data": (input) => real.chooseWait(input?.shape === "content" ? { ...input, hasData: false } : input),
    "a skeleton shows under 300 ms": (input) => (input?.shape === "content" && input.layoutKnown && !input.hasData && input.durationMs < 300 ? { kind: "skeleton", rule: "x", timing: { showAfterMs: 300, minShownMs: 500 } } : real.chooseWait(input)),
    "a stream gets a spinner": (input) => (input?.shape === "stream" ? { kind: "spinner", rule: "x", timing: null } : real.chooseWait(input)),
    "a background wait gets a spinner": (input) => (input?.shape === "hidden" ? { kind: "spinner", rule: "x", timing: null } : real.chooseWait(input)),
    "domain: an unknown layout is guessed a skeleton": (input) => (input?.shape === "content" && !input.hasData && !input.layoutKnown && input.durationMs >= 300 ? { kind: "skeleton", rule: "guess", timing: { showAfterMs: 300, minShownMs: 500 } } : real.chooseWait(input)),
    "domain: a negative duration is guessed none": (input) => (input?.shape === "action" && input.durationMs < 0 ? { kind: "none", rule: "guess", timing: null } : real.chooseWait(input)),
    "domain: NaN is guessed a spinner": (input) => (input?.shape === "action" && Number.isNaN(input.durationMs) ? { kind: "spinner", rule: "guess", timing: null } : real.chooseWait(input)),
  },
  chooseChoice: {
    "two radios for one thing on or off": (input) => (input?.question === "toggle" && !input.bothSidesNamed ? { kind: "radio", rule: "x" } : real.chooseChoice(input)),
    "a form switch": (input) => (input?.question === "toggle" && input.effect === "on-submit" ? { kind: "switch", rule: "x" } : real.chooseChoice(input)),
    "a checkbox that saves by itself": (input) => (input?.question === "toggle" && input.effect === "immediate" ? { kind: "checkbox", rule: "x" } : real.chooseChoice(input)),
    "named sides stay a toggle": (input) => (input?.question === "toggle" && input.bothSidesNamed ? { kind: "switch", rule: "x" } : real.chooseChoice(input)),
    "short options hide in a select": (input) => { const r = real.chooseChoice(input); return r.kind === "segmented" ? { kind: "select", rule: r.rule, search: false } : r; },
    "a long list is segmented": (input) => (input?.question === "one-of" && input.count >= 6 && input.count < 10 && !input.dynamic && !input.huge ? { kind: "segmented", rule: "x" } : real.chooseChoice(input)),
    "six options are still segmented": (input) => (input?.question === "one-of" && input.count === 6 && !input.dynamic && !input.huge ? { kind: "segmented", rule: "x" } : real.chooseChoice(input)),
    "options that need a line stay segmented": (input) => { const r = real.chooseChoice(input); return r.kind === "radio" ? { kind: "segmented", rule: r.rule } : r; },
    "dynamic options are ignored": (input) => real.chooseChoice(input ? { ...input, dynamic: false } : input),
    "hundreds of options get no search": (input) => { const r = real.chooseChoice(input); return r.kind === "select" ? { ...r, search: false } : r; },
    "every select gets a search": (input) => { const r = real.chooseChoice(input); return r.kind === "select" ? { ...r, search: true } : r; },
    "a value is a menu": (input) => (input?.question === "value" ? { kind: "dropdown-menu", rule: "x" } : real.chooseChoice(input)),
    "an action is a select": (input) => (input?.question === "action" ? { kind: "select", rule: "x", search: false } : real.chooseChoice(input)),
    "a main action is never split": (input) => real.chooseChoice(input?.question === "action" ? { ...input, hasPrimary: false } : input),
    "many are radios": (input) => (input?.question === "many-of" ? { kind: "radio", rule: "x" } : real.chooseChoice(input)),
    "domain: three options of no kind are guessed segmented": (input) => (input?.question === "one-of" && input.count < 6 && !input.short && !input.needsLine && !input.dynamic && !input.huge ? { kind: "segmented", rule: "guess" } : real.chooseChoice(input)),
    "domain: a toggle with no effect is guessed a switch": (input) => (input?.question === "toggle" && input.effect === undefined ? { kind: "switch", rule: "guess" } : real.chooseChoice(input)),
    "domain: one option is guessed a checkbox": (input) => (input?.question === "one-of" && input.count === 1 ? { kind: "checkbox", rule: "guess" } : real.chooseChoice(input)),
    "domain: a fractional count is guessed a select": (input) => (input?.question === "one-of" && !Number.isInteger(input.count) ? { kind: "select", rule: "guess", search: false } : real.chooseChoice(input)),
  },
  hoverIntent: {
    "a label waits 300 ms": (input) => { const r = real.hoverIntent(input); return r.rule === "025.label-cold" ? { ...r, openMs: 300 } : r; },
    "a warm label still waits": (input) => { const r = real.hoverIntent(input); return r.rule === "025.label-warm" ? { ...r, openMs: 500 } : r; },
    "a label lingers after the group": (input) => { const r = real.hoverIntent(input); return r.rule.startsWith("025.label") ? { ...r, closeMs: 300 } : r; },
    "the cooldown is 300 ms": (input) => { const r = real.hoverIntent(input); return r.cooldownMs ? { ...r, cooldownMs: 300 } : r; },
    "a card opens as fast as a label": (input) => { const r = real.hoverIntent(input); return r.rule === "025.card" ? { ...r, openMs: 500 } : r; },
    "a preview opens before a card": (input) => { const r = real.hoverIntent(input); return r.rule === "025.preview" ? { ...r, openMs: 600 } : r; },
    "a preview closes before a card": (input) => { const r = real.hoverIntent(input); return r.rule === "025.preview" ? { ...r, closeMs: 200 } : r; },
    "a cascade swaps its two delays": (input) => { const r = real.hoverIntent(input); return r.rule === "002.cascade" ? { ...r, openMs: 360, closeMs: 220 } : r; },
    "a dragged-over folder opens at 220 ms": (input) => { const r = real.hoverIntent(input); return r.rule === "002.cascade" ? { ...r, dragOpenMs: 220 } : r; },
    "the shape is the triangle to the two nearest corners": (input) => formulaZone({ corners: "nearest-two" })(input),
    "the shape is the triangle to the corners of the left edge": (input) => formulaZone({ corners: "left-edge" })(input),
    "the shape is drawn from the current pointer": (input) => formulaZone({ apex: "pointer" })(input),
    "the shape is its bounding box": (input) => formulaZone({ box: true })(input),
    "the pointer in the popover stays protected": (input) => formulaZone({ protectPopover: true })(input),
    "the shape has no buffer": (input) => formulaZone({ buffer: 0 })(input),
    "the shape's buffer is 2 px": (input) => formulaZone({ buffer: 2 })(input),
    "a resting pointer stays protected": (input) => formulaZone({ restMs: Infinity })(input),
    "the rest wait is 500 ms": (input) => formulaZone({ restMs: 500 })(input),
    "the rest wait is 100 ms": (input) => formulaZone({ restMs: 100 })(input),
    "no rest wait": (input) => formulaZone({ restMs: 0 })(input),
    "a safe pointer never switches, even outside the shape": (input) => { const r = real.hoverIntent(input); return input?.type === "safe-zone" && !r.safe ? { ...r, switchNow: false } : r; },
    "domain: a warm card is guessed to open at once": (input) => (input?.type === "delay" && input.size === "card" && input.warm ? { openMs: 0, closeMs: 300, rule: "guess" } : real.hoverIntent(input)),
    "domain: a warm preview is guessed to open at once": (input) => (input?.type === "delay" && input.size === "preview" && input.warm ? { openMs: 0, closeMs: 400, rule: "guess" } : real.hoverIntent(input)),
    "domain: a missing previous position is guessed safe": (input) => (input?.type === "safe-zone" && !input.previous ? { safe: true, switchNow: false, rule: "guess" } : real.hoverIntent(input)),
    "domain: a negative rest is guessed zero": (input) => (input?.type === "safe-zone" && input.restMs < 0 ? real.hoverIntent({ ...input, restMs: 0 }) : real.hoverIntent(input)),
    "domain: a popover with no width is read as a line": (input) => (input?.type === "safe-zone" && input.popover?.width === 0 ? formulaZone({ allowEmpty: true })(input) : real.hoverIntent(input)),
    "domain: an unknown size is guessed a label": (input) => (input?.type === "delay" && !["label", "card", "preview", "cascade"].includes(input.size) ? real.hoverIntent({ ...input, size: "label" }) : real.hoverIntent(input)),
  },
  stagger: {
    "delay 30 ms a layer": (n, params) => { const r = real.stagger(n, params); return params?.kind === "book" && r.rule === "006.book-open" ? { ...r, delayMs: 30 * n } : r; },
    "delay does not grow": (n, params) => { const r = real.stagger(n, params); return params?.kind === "book" && r.rule === "006.book-open" ? { ...r, delayMs: 28 } : r; },
    "closing uses the opening order": (n, params) => real.stagger(n, params?.kind === "book" ? { ...params, closing: false } : params),
    "closing delay is not clamped": (n, params) => { const r = real.stagger(n, params); return r.rule === "006.book-close" ? { ...r, delayMs: 28 * ((params.pages ?? 4) - n) } : r; },
    "closing starts with the cover": (n, params) => { const r = real.stagger(n, params); return r.rule === "006.book-close" ? { ...r, delayMs: 28 * n } : r; },
    "the angle is linear": (n, params) => { const r = real.stagger(n, params); return params?.kind === "book" && n <= (params.pages ?? 4) ? { ...r, angleDeg: real.stagger(0, params).angleDeg - 8 * n } : r; },
    "the angle falls by 0.8": (n, params) => { const r = real.stagger(n, params); return params?.kind === "book" && n <= (params.pages ?? 4) ? { ...r, angleDeg: real.stagger(0, params).angleDeg * 0.8 ** n } : r; },
    "the angle starts at the first page": (n, params) => { const r = real.stagger(n, params); return params?.kind === "book" && n <= (params.pages ?? 4) ? { ...r, angleDeg: real.stagger(0, params).angleDeg * 0.7 ** (n + 1) } : r; },
    "every intensity turns 42 degrees": (n, params) => (params?.kind === "book" && typeof params.intensity === "string" ? real.stagger(n, { ...params, intensity: "book" }) : real.stagger(n, params)),
    "the back board turns": (n, params) => { const r = real.stagger(n, params); return params?.kind === "book" && n === (params.pages ?? 4) + 1 ? { ...r, angleDeg: real.stagger(n - 1, params).angleDeg } : r; },
    "a list never stops stepping": (n, params) => { const r = real.stagger(n, params); return params?.kind === "list" ? { ...r, delayMs: (params.stepMs ?? 30) * n } : r; },
    "a list stops one item early": (n, params) => { const r = real.stagger(n, params); return params?.kind === "list" ? { ...r, delayMs: (params.stepMs ?? 30) * Math.min(n, (params.cap ?? 8) - 2 < 0 ? 0 : (params.cap ?? 8) - 2) } : r; },
    "the rest of a list comes first": (n, params) => { const r = real.stagger(n, params); return params?.kind === "list" && n >= (params.cap ?? 8) ? { ...r, delayMs: 0 } : r; },
    "a list turns like a book": (n, params) => { const r = real.stagger(n, params); return params?.kind === "list" ? { ...r, angleDeg: 42 * 0.7 ** n } : r; },
    "a list ignores its own step": (n, params) => (params?.kind === "list" ? real.stagger(n, { ...params, stepMs: 30 }) : real.stagger(n, params)),
    "domain: a negative layer is guessed 0": (n, params) => (n < 0 ? real.stagger(0, params) : real.stagger(n, params)),
    "domain: a layer past the back board is guessed": (n, params) => (params?.kind === "book" && n > (params.pages ?? 4) + 1 ? { delayMs: 28 * n, angleDeg: 0, rule: "guess" } : real.stagger(n, params)),
    "domain: a fractional layer is rounded": (n, params) => real.stagger(Number.isInteger(n) ? n : Math.round(n), params),
  },
  placeOverlay: {
    "it never flips": (a, o, v, opts) => formulaPlace({ flip: false })(a, o, v, opts),
    "it flips whenever the other side has more room": (a, o, v, opts) => formulaPlace({ flipWhenLarger: true })(a, o, v, opts),
    "it flips to a side that does not fit either": (a, o, v, opts) => formulaPlace({ flipAnyway: true })(a, o, v, opts),
    "it never shifts": (a, o, v, opts) => formulaPlace({ shift: false })(a, o, v, opts),
    "it never limits the height": (a, o, v, opts) => formulaPlace({ limit: false })(a, o, v, opts),
    "it limits before it flips": (a, o, v, opts) => formulaPlace({ limitFirst: true })(a, o, v, opts),
    "the gap is 0": (a, o, v, opts) => formulaPlace({ gap: 0 })(a, o, v, opts),
    "the gap is 16": (a, o, v, opts) => formulaPlace({ gap: 16 })(a, o, v, opts),
    "the edge is 0": (a, o, v, opts) => formulaPlace({ edge: 0 })(a, o, v, opts),
    "the edge is 8": (a, o, v, opts) => formulaPlace({ edge: 8 })(a, o, v, opts),
    "the sticky top bar is ignored": (a, o, v, opts) => formulaPlace({ ignoreTop: true })(a, o, v, opts),
    "the sticky bottom bar is ignored": (a, o, v, opts) => formulaPlace({ ignoreBottom: true })(a, o, v, opts),
    "the sticky bars do not add to the edge": (a, o, v, opts) => formulaPlace({ stickyReplacesEdge: true })(a, o, v, opts),
    "it reports a shift that did not happen": (a, o, v, opts) => { const r = real.placeOverlay(a, o, v, opts); return r.rect ? { ...r, steps: { ...r.steps, shifted: true } } : r; },
    "it reports no flip": (a, o, v, opts) => { const r = real.placeOverlay(a, o, v, opts); return r.rect ? { ...r, steps: { ...r.steps, flipped: false } } : r; },
    "it hides under a bar that is only partly over the trigger": (a, o, v, opts) => { const r = real.placeOverlay(a, o, v, opts); return r.rect && opts?.stickyTop && a.y < opts.stickyTop ? { ...r, hidden: true } : r; },
    "it never hides": (a, o, v, opts) => { const r = real.placeOverlay(a, o, v, opts); return { ...r, hidden: false }; },
    "it centres on the trigger by default": (a, o, v, opts) => formulaPlace({ center: true })(a, o, v, opts),
    "domain: an overlay wider than the room is placed anyway": (a, o, v, opts) => formulaPlace({ wideOk: true })(a, o, v, opts),
    "domain: a negative gap is accepted": (a, o, v, opts) => (opts && opts.gap < 0 ? formulaPlace({ gap: opts.gap })(a, o, v, opts) : real.placeOverlay(a, o, v, opts)),
    "domain: no room on the side still returns a rect": (a, o, v, opts) => formulaPlace({ zeroHeightOk: true })(a, o, v, opts),
  },
  insertionIndex: {
    "the line sits at the start of the item after the gap": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); return x.index !== null && x.index < r.length ? { ...x, line: a === "x" ? r[x.index].x : r[x.index].y } : x; },
    "the line sits at the end of the item before the gap": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); return x.index !== null && x.index > 0 ? { ...x, line: a === "x" ? r[x.index - 1].x + r[x.index - 1].width : r[x.index - 1].y + r[x.index - 1].height } : x; },
    "the gap is taken by the item the pointer is over, not the nearest line": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); if (x.index === null) return x; const at = a === "x" ? p.x : p.y; const index = r.filter((it) => (a === "x" ? it.x + it.width : it.y + it.height) <= at).length; return { ...x, index, line: x.line }; },
    "a tie takes the upper gap": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); if (x.index === null || x.index === r.length) return x; const at = a === "x" ? p.x : p.y; const next = real.insertionIndex(r, a === "x" ? { x: at + 1e-7, y: p.y } : { x: p.x, y: at + 1e-7 }, a, o); return next.index > x.index && next.line - at === at - x.line ? next : x; },
    "the pointer is read on the other axis": (r, p, a, o) => real.insertionIndex(r, p, a === "x" ? "y" : "x", o),
    "the gap does not move with the pointer past the middle": (r, p, a, o) => real.insertionIndex(r, a === "x" ? { x: Math.min(p.x, 100), y: p.y } : { x: p.x, y: Math.min(p.y, 100) }, a, o),
    "the dragged item's own gap is not marked": (r, p, a, o) => ({ ...real.insertionIndex(r, p, a, o), own: false }),
    "only the gap before the dragged item is marked": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); return o?.dragIndex !== undefined && x.index !== null ? { ...x, own: x.index === o.dragIndex } : x; },
    "every gap is marked as the dragged item's own": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); return o?.dragIndex !== undefined && x.index !== null ? { ...x, own: true } : x; },
    "the dragged item shifts the gap": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); return o?.dragIndex !== undefined && x.index !== null && x.index > o.dragIndex ? { ...x, index: x.index - 1 } : x; },
    "domain: an empty list gives gap 0": (r, p, a, o) => (Array.isArray(r) && r.length === 0 ? { index: 0, line: 0, own: false, rule: "x" } : real.insertionIndex(r, p, a, o)),
    "domain: overlapping items are accepted": (r, p, a, o) => { const x = real.insertionIndex(r, p, a, o); if (x.index !== null || !Array.isArray(r) || !r.length || !point(p)) return x; return real.insertionIndex(r.map((it, i) => (i ? { ...it, x: it.x + 1e6, y: it.y + 1e6 } : it)), p, a, o); },
    "domain: a bad axis is read as x": (r, p, a, o) => real.insertionIndex(r, p, a === "x" || a === "y" ? a : "x", o),
    "domain: a dragged index past the end is accepted": (r, p, a, o) => real.insertionIndex(r, p, a, o?.dragIndex >= (r?.length ?? 0) ? {} : o),
  },
  neighbourShift: {
    "the distance falls by 0.8 a layer": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.layer === null ? x : { ...x, shiftPx: Math.sign(x.shiftPx) * A * 0.8 ** x.layer }; },
    "the distance falls in a line": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.layer === null ? x : { ...x, shiftPx: Math.sign(x.shiftPx) * Math.max(0, A - 3 * x.layer) }; },
    "the distance is the same for every layer": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.layer === null ? x : { ...x, shiftPx: Math.sign(x.shiftPx) * A }; },
    "the item touching the line is layer 1": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.layer === null ? x : { ...x, shiftPx: Math.sign(x.shiftPx) * A * 0.7 ** (x.layer + 1) }; },
    "the delay is 28 ms a layer": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.layer === null ? x : { ...x, delayMs: 28 * x.layer }; },
    "every layer starts together": (i, g, n, A) => ({ ...real.neighbourShift(i, g, n, A), delayMs: 0 }),
    "the delay shortens with the layer": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.layer === null ? x : { ...x, delayMs: Math.max(0, 24 * (n - x.layer)) }; },
    "both sides lean the same way": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return { ...x, shiftPx: Math.abs(x.shiftPx) }; },
    "both sides lean toward the line": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return { ...x, shiftPx: -x.shiftPx }; },
    "the left side counts from the item's own gap, one layer too far": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.layer !== null && i < g ? { ...x, layer: x.layer + 1, shiftPx: -A * 0.7 ** (x.layer + 1), delayMs: 24 * (x.layer + 1) } : x; },
    "the right side is weaker than the left": (i, g, n, A) => { const x = real.neighbourShift(i, g, n, A); return x.shiftPx > 0 ? { ...x, shiftPx: x.shiftPx * 0.9 } : x; },
    "domain: a missing amplitude is 10": (i, g, n, A) => real.neighbourShift(i, g, n, A === undefined ? 10 : A),
    "domain: a line past the end is clamped": (i, g, n, A) => real.neighbourShift(i, Number.isInteger(g) && g > n ? n : g, n, A),
    "domain: an item past the end is accepted": (i, g, n, A) => (Number.isInteger(i) && i >= n && n >= 1 && Number.isInteger(g) && g >= 0 && g <= n && finite(A) ? { shiftPx: A, delayMs: 24, layer: 1, rule: "x" } : real.neighbourShift(i, g, n, A)),
    "domain: a negative amplitude is accepted": (i, g, n, A) => (finite(A) && A < 0 ? real.neighbourShift(i, g, n, -A) : real.neighbourShift(i, g, n, A)),
  },
  tilt: {
    "rotateX does not flip with the pointer's side": (p, b, m) => { const x = real.tilt(p, b, m); return { ...x, rotateX: -x.rotateX }; },
    "rotateY follows the pointer the wrong way": (p, b, m) => { const x = real.tilt(p, b, m); return { ...x, rotateY: -x.rotateY }; },
    "the axes are swapped": (p, b, m) => { const x = real.tilt(p, b, m); return { ...x, rotateX: x.rotateY, rotateY: x.rotateX }; },
    "the maximum is 15 degrees": (p, b, m) => real.tilt(p, b, m === undefined ? 15 : m),
    "the maximum argument is ignored": (p, b) => real.tilt(p, b, 12),
    "the angle is 0 to max, not -max to max": (p, b, m) => { const x = real.tilt(p, b, m); const max = m ?? 12; return x.rule === "none" ? x : { ...x, rotateX: (x.rotateX - max) / 2, rotateY: (x.rotateY + max) / 2 }; },
    "the angle grows with the square of the offset": (p, b, m) => { const x = real.tilt(p, b, m); const max = m ?? 12; return x.rule === "none" ? x : { ...x, rotateX: Math.sign(x.rotateX) * max * (x.rotateX / max) ** 2, rotateY: Math.sign(x.rotateY) * max * (x.rotateY / max) ** 2 }; },
    "a pointer off the card extrapolates": (p, b, m) => { const x = real.tilt(p, b, m); if (x.rule !== "none" || !point(p) || !rect(b) || b.width <= 0 || b.height <= 0) return x; const max = m ?? 12; return { rotateX: -(((p.y - b.y) / b.height) * 2 - 1) * max, rotateY: (((p.x - b.x) / b.width) * 2 - 1) * max, rule: "018.tilt" }; },
    "domain: a pointer off the card is clamped to the edge": (p, b, m) => { const x = real.tilt(p, b, m); if (x.rule !== "none" || !point(p) || !rect(b) || b.width <= 0 || b.height <= 0) return x; return real.tilt({ x: Math.min(Math.max(p.x, b.x), b.x + b.width), y: Math.min(Math.max(p.y, b.y), b.y + b.height) }, b, m); },
    "domain: a negative maximum is accepted": (p, b, m) => (finite(m) && m < 0 ? real.tilt(p, b, -m) : real.tilt(p, b, m)),
    "domain: an empty card is read as 1 px": (p, b, m) => real.tilt(p, rect(b) ? { ...b, width: Math.max(b.width, 1), height: Math.max(b.height, 1) } : b, m),
  },
  reverseCurvature: {
    "both views bend the same way": (R, inside) => Math.abs(real.reverseCurvature(R, inside)),
    "inside and outside are swapped": (R, inside) => real.reverseCurvature(R, typeof inside === "boolean" ? !inside : inside),
    "outside is flatter than inside": (R, inside) => real.reverseCurvature(R, inside) * (inside === false ? 0.5 : 1),
    "the curvature is the radius, not its inverse": (R, inside) => (real.reverseCurvature(R, inside) === 0 ? 0 : (inside ? 1 : -1) * R),
    "the curvature is 2 over the radius": (R, inside) => real.reverseCurvature(R, inside) * 2,
    "the curvature does not shrink with the radius": (R, inside) => (real.reverseCurvature(R, inside) === 0 ? 0 : (inside ? 1 : -1) / 693),
    "domain: a zero radius gives infinity": (R, inside) => (R === 0 && typeof inside === "boolean" ? (inside ? Infinity : -Infinity) : real.reverseCurvature(R, inside)),
    "domain: a negative radius is its size": (R, inside) => real.reverseCurvature(finite(R) ? Math.abs(R) : R, inside),
    "domain: inside is read as truthy": (R, inside) => (finite(R) && R > 0 && typeof inside !== "boolean" ? (inside ? 1 : -1) / R : real.reverseCurvature(R, inside)),
  },
  placeTooltip: {
    "it never flips back (no hysteresis)": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, previous: undefined }),
    "the hysteresis is always 24": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, hysteresis: 24 }),
    "the hysteresis is half": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, hysteresis: o.hysteresis / 2 }),
    "the hysteresis is double": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, hysteresis: o.hysteresis * 2 }),
    "the previous placement always wins while it fits": (a, s, v, o) => { const kept = o?.previous && real.placeTooltip(a, s, v, { ...o, preferred: o.previous, previous: undefined }); return kept && kept.placement === o.previous ? kept : real.placeTooltip(a, s, v, o); },
    "a previous placement is kept even after it stops fitting": (a, s, v, o) => { const x = real.placeTooltip(a, s, v, o); if (!o?.previous || x.rect === null || x.placement === o.previous) return x; const alone = real.placeTooltip(a, s, v, { ...o, preferred: o.previous, previous: undefined }); return alone.placement === o.previous ? x : { ...x, placement: o.previous }; },
    "the gap to the trigger is 0": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, gap: 0 }),
    "the gap to the trigger is 8 whatever is asked": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, gap: 8 }),
    "the room is the whole viewport": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, edge: 0 }),
    "the room is the viewport less 8 px": (a, s, v, o) => real.placeTooltip(a, s, v, o && { ...o, edge: 8 }),
    "it tries the opposite corner before the side mirrors": (a, s, v, o) => { const x = real.placeTooltip(a, s, v, o); if (x.rect === null || !o || x.placement === o.preferred || !o.preferred.includes("-")) return x; const swap = (p) => p.replace(/left|right/, (m) => (m === "left" ? "right" : "left")).replace(/top|bottom/, (m) => (m === "top" ? "bottom" : "top")); const opposite = real.placeTooltip(a, s, v, { ...o, preferred: swap(o.preferred), previous: undefined }); return opposite.placement === swap(o.preferred) ? opposite : x; },
    "a side placement that sticks out falls back to a corner": (a, s, v, o) => { const x = real.placeTooltip(a, s, v, o); return x.shifted && o ? real.placeTooltip(a, s, v, { ...o, preferred: "bottom-right", previous: undefined }) : x; },
    "a corner placement is shifted into the room instead of flipping": (a, s, v, o) => { const x = real.placeTooltip(a, s, v, o); const p = o?.preferred ?? "bottom-right"; if (x.rect === null || !p.includes("-") || x.placement === p) return x; const left = a.x + a.width + o.gap, top = a.y + a.height + o.gap; const rx = p.includes("left") ? a.x - o.gap - s.width : left; const ry = p.includes("top") ? a.y - o.gap - s.height : top; return { ...x, placement: p, shifted: true, rect: { x: Math.min(Math.max(rx, 16), v.width - 16 - s.width), y: Math.min(Math.max(ry, 16), v.height - 16 - s.height), width: s.width, height: s.height } }; },
    "it reports no shift": (a, s, v, o) => ({ ...real.placeTooltip(a, s, v, o), shifted: false }),
    "domain: a tooltip wider than the room is placed anyway": (a, s, v, o) => (isObject(s) && finite(s.width) && s.width > (v?.width ?? 0) - 32 && o ? real.placeTooltip(a, { ...s, width: (v.width - 32) }, v, o) : real.placeTooltip(a, s, v, o)),
    "domain: a missing hysteresis is 24": (a, s, v, o) => real.placeTooltip(a, s, v, isObject(o) && o.hysteresis === undefined ? { ...o, hysteresis: 24 } : o),
    "domain: a missing gap is 8": (a, s, v, o) => real.placeTooltip(a, s, v, isObject(o) && o.gap === undefined ? { ...o, gap: 8 } : o),
    "domain: a negative gap is accepted": (a, s, v, o) => (isObject(o) && finite(o.gap) && o.gap < 0 ? real.placeTooltip(a, s, v, { ...o, gap: 0 }) : real.placeTooltip(a, s, v, o)),
    "domain: when nothing fits the preferred one is returned anyway": (a, s, v, o) => { const x = real.placeTooltip(a, s, v, o); if (x.rect !== null || !o || !rect(a) || !isObject(s) || !isObject(v) || !finite(o.gap) || !finite(o.hysteresis) || o.gap < 0 || o.hysteresis < 0 || !PLACEMENTS.includes(o.preferred ?? "bottom-right")) return x; return { rect: { x: a.x, y: a.y, width: s.width, height: s.height }, placement: o.preferred ?? "bottom-right", shifted: false, rule: "x" }; },
  },
  countRing: {
    "over goes negative under the limit": (l, m) => { const x = real.countRing(l, m); return x.rule === "none" ? x : { ...x, over: l - m }; },
    "over is off by one": (l, m) => { const x = real.countRing(l, m); return x.rule === "none" ? x : { ...x, over: Math.max(0, l - m + 1) }; },
    "over starts at the limit, so the limit itself is over": (l, m) => { const x = real.countRing(l, m); return x.rule === "none" ? x : { ...x, over: l >= m ? l - m + 1 : 0 }; },
    "the ring fills past the limit": (l, m) => { const x = real.countRing(l, m); return x.rule === "none" ? x : { ...x, filled: l }; },
    "the ring stops one short of the limit": (l, m) => { const x = real.countRing(l, m); return x.rule === "none" ? x : { ...x, filled: Math.min(l, m - 1) }; },
    "the mark starts after the first extra character": (l, m) => { const x = real.countRing(l, m); return x.mark ? { ...x, mark: { start: m + 1, end: l } } : x; },
    "the mark covers the whole text": (l, m) => { const x = real.countRing(l, m); return x.mark ? { ...x, mark: { start: 0, end: l } } : x; },
    "the mark is shown with nothing over": (l, m) => { const x = real.countRing(l, m); return x.rule !== "none" && !x.mark ? { ...x, mark: { start: m, end: m } } : x; },
    "overRatio is over divided by the length": (l, m) => { const x = real.countRing(l, m); return x.rule === "none" || l === 0 ? x : { ...x, overRatio: x.over / l }; },
    "overRatio is capped at 1": (l, m) => { const x = real.countRing(l, m); return { ...x, overRatio: Math.min(1, x.overRatio) }; },
    "domain: a zero limit is accepted": (l, m) => (m === 0 && Number.isInteger(l) && l >= 0 ? { filled: 0, over: l, overRatio: Infinity, mark: l > 0 ? { start: 0, end: l } : null, rule: "x" } : real.countRing(l, m)),
    "domain: a negative length is 0": (l, m) => real.countRing(Number.isInteger(l) && l < 0 ? 0 : l, m),
    "domain: a fractional length is floored": (l, m) => real.countRing(Number.isFinite(l) ? Math.floor(l) : l, m),
  },
  freshness: {
    "stale at the threshold itself": (i) => { const x = real.freshness(i); return x === "live" && i.ageMs === i.maxAgeMs ? "stale" : x; },
    "stale one millisecond late": (i) => { const x = real.freshness(i); return x === "stale" && i.ageMs === i.maxAgeMs + 1 ? "live" : x; },
    "age is never stale": (i) => { const x = real.freshness(i); return x === "stale" ? "live" : x; },
    "a lost connection with a fresh age is live": (i) => { const x = real.freshness(i); return (x === "reconnecting" || x === "offline") && i.ageMs <= i.maxAgeMs ? "live" : x; },
    "a lost connection with an old age is stale": (i) => { const x = real.freshness(i); return (x === "reconnecting" || x === "offline") && i.ageMs > i.maxAgeMs ? "stale" : x; },
    "a connection that is up still reconnects when old": (i) => { const x = real.freshness(i); return x === "stale" ? "reconnecting" : x; },
    "the retry that reaches the maximum still reconnects": (i) => { const x = real.freshness(i); return x === "offline" && i.retries === i.maxRetries ? "reconnecting" : x; },
    "reconnecting never gives up": (i) => { const x = real.freshness(i); return x === "offline" ? "reconnecting" : x; },
    "it gives up one retry early": (i) => { const x = real.freshness(i); return x === "reconnecting" && i.retries === i.maxRetries - 1 ? "offline" : x; },
    "domain: a missing max age is 30 seconds": (i) => real.freshness(isObject(i) && i.maxAgeMs === undefined ? { ...i, maxAgeMs: 30000 } : i),
    "domain: a missing retry limit is 3": (i) => real.freshness(isObject(i) && i.maxRetries === undefined ? { ...i, maxRetries: 3 } : i),
    "domain: a missing retry count is 0": (i) => real.freshness(isObject(i) && i.connected === false && i.retries === undefined ? { ...i, retries: 0 } : i),
    "domain: a negative age is 0": (i) => real.freshness(isObject(i) && finite(i.ageMs) && i.ageMs < 0 ? { ...i, ageMs: 0 } : i),
    "domain: a missing connected flag is read as connected": (i) => real.freshness(isObject(i) && i.connected === undefined ? { ...i, connected: true } : i),
  },
};

// placeOverlay written as a formula with one switch per way to get it wrong.
function formulaPlace(sw = {}) {
  const none = { rect: null, side: null, steps: { flipped: false, shifted: false, limited: false }, hidden: false, rule: "none" };
  return (anchor, overlay, viewport, options = {}) => {
    const base = real.placeOverlay(anchor, overlay, viewport, options);
    if (base.rule === "none" && !sw.wideOk && !sw.zeroHeightOk && !(sw.gap < 0)) return base;
    const finite = (v) => typeof v === "number" && Number.isFinite(v);
    if (!options || !anchor || !overlay || !viewport || ![anchor.x, anchor.y, anchor.width, anchor.height, overlay.width, overlay.height, viewport.width, viewport.height].every(finite)) return none;
    const { stickyTop = 0, stickyBottom = 0 } = options;
    const gap = sw.gap ?? options.gap ?? 8;
    const edge = sw.edge ?? options.edge ?? 16;
    const top = sw.stickyReplacesEdge ? Math.max(edge, stickyTop) : sw.ignoreTop ? edge : edge + stickyTop;
    const bottom = viewport.height - (sw.stickyReplacesEdge ? Math.max(edge, stickyBottom) : sw.ignoreBottom ? edge : edge + stickyBottom);
    const room = { left: edge, right: viewport.width - edge, top, bottom };
    if (room.right - room.left < overlay.width && !sw.wideOk) return none;
    if (room.bottom <= room.top) return none;
    const start = Math.max(anchor.y + anchor.height + gap, room.top);
    const end = Math.min(anchor.y - gap, room.bottom);
    const space = { bottom: room.bottom - start, top: end - room.top };
    let flipped;
    if (sw.flip === false) flipped = false;
    else if (sw.flipWhenLarger) flipped = space.top > space.bottom && space.bottom < overlay.height;
    else if (sw.flipAnyway) flipped = space.bottom < overlay.height;
    else if (sw.limitFirst) flipped = false;
    else flipped = space.bottom < overlay.height && space.top >= overlay.height;
    const side = flipped ? "top" : "bottom";
    const wanted = sw.center ? anchor.x + anchor.width / 2 - overlay.width / 2 : anchor.x;
    const x = sw.shift === false ? wanted : Math.min(Math.max(wanted, room.left), Math.max(room.left, room.right - overlay.width));
    const available = space[side];
    if (available <= 0 && !sw.zeroHeightOk) return none;
    const limited = sw.limit === false ? false : overlay.height > available;
    const height = limited ? Math.max(0, available) : overlay.height;
    const y = side === "bottom" ? start : end - height;
    return { rect: { x, y, width: overlay.width, height }, side, steps: { flipped, shifted: x !== wanted, limited }, hidden: base.hidden, rule: "026.flip-shift-limit" };
  };
}

// The safe zone written as a formula with one switch per way to get it wrong.
function formulaZone(sw = {}) {
  const { insidePolygon } = require("../skill/tools/room-model/room-model.cjs");
  return (input) => {
    if (input?.type !== "safe-zone") return real.hoverIntent(input);
    const base = real.hoverIntent(input);
    if (base.rule === "none" && !(sw.allowEmpty && input.popover?.width === 0)) return base;
    const { previous, pointer, popover, restMs } = input;
    const apex = sw.apex === "pointer" ? pointer : previous;
    const corners = cornersOf(popover);
    let shape;
    if (sw.corners === "nearest-two") shape = [apex, ...[...corners].sort((a, b) => Math.hypot(a.x - apex.x, a.y - apex.y) - Math.hypot(b.x - apex.x, b.y - apex.y)).slice(0, 2)];
    else if (sw.corners === "left-edge") shape = [apex, corners[0], corners[3]];
    else shape = hullOf([apex, ...corners]);
    if (sw.box) {
      const xs = [apex.x, popover.x, popover.x + popover.width];
      const ys = [apex.y, popover.y, popover.y + popover.height];
      shape = cornersOf({ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) });
    }
    const inPopover = inRect(pointer, popover);
    const safe = (sw.protectPopover || !inPopover) && insidePolygon(pointer, shape, sw.buffer ?? 0.5);
    return { safe, switchNow: !safe || restMs >= (sw.restMs ?? 50), rule: "x" };
  };
}
// The test's own hull (gift wrapping), so the mutants do not share the module's code.
function hullOf(points) {
  const unique = points.filter((p, i) => points.findIndex((q) => q.x === p.x && q.y === p.y) === i);
  if (unique.length < 3) return unique;
  let start = unique.reduce((a, b) => (b.x < a.x || (b.x === a.x && b.y < a.y) ? b : a));
  const hull = [];
  let current = start;
  do {
    hull.push(current);
    let next = unique[0] === current ? unique[1] : unique[0];
    for (const p of unique) {
      const cross = (next.x - current.x) * (p.y - current.y) - (next.y - current.y) * (p.x - current.x);
      const farther = Math.hypot(p.x - current.x, p.y - current.y) > Math.hypot(next.x - current.x, next.y - current.y);
      if (cross < 0 || (cross === 0 && farther)) next = p;
    }
    current = next;
  } while (current !== start && hull.length <= unique.length);
  return hull;
}

// Run with each mutant (seed 420): the property that rejects it is listed by ROOM_MODEL_REJECTIONS=1.

// ---------- tests ----------

for (const [name, list] of Object.entries(properties)) {
  test(`${name}: the reference implementation satisfies every property`, async (t) => {
    for (const [description, check] of Object.entries(list)) await t.test(description, () => check(real[name]));
  });
}

const rejections = {};
for (const [name, versions] of Object.entries(mutants)) {
  test(`${name}: every mutant is rejected by at least one property`, () => {
    const survivors = [];
    for (const [mutant, implementation] of Object.entries(versions)) {
      const domain = mutant.startsWith("domain: ");
      const candidates = Object.entries(properties[name]).filter(([description]) => domain === description.startsWith("returns"));
      const rejectedBy = candidates.filter(([, check]) => {
        try { check(implementation); return false; } catch { return true; }
      }).map(([description]) => description);
      rejections[`${name}: ${mutant}`] = rejectedBy;
      if (!rejectedBy.length) survivors.push(mutant);
    }
    assert.deepEqual(survivors, [], `mutants that every ${name} property accepts: a property is too weak`);
  });
}

test("of the source's four ways to keep a hover menu open, only the safe polygon passes all three paths", () => {
  const { insidePolygon } = require("../skill/tools/room-model/room-model.cjs");
  const near = (s) => (c) => Math.hypot(c.x - s.previous.x, c.y - s.previous.y);
  const ways = {
    // "The submenu closes when the pointer touches another item."
    "no fix": () => false,
    // "The popup waits 500 ms before it closes."
    "close delay": (s) => s.outsideMs < 500,
    // "Nothing reacts while the pointer moves inside a triangle from the pointer to the 2 nearest corners of the submenu."
    "safe triangle": (s) => insidePolygon(s.pointer, [s.previous, ...cornersOf(s.popover).sort((a, b) => near(s)(a) - near(s)(b)).slice(0, 2)], 0.5),
    "safe polygon": viaHoverIntent(real.hoverIntent),
  };
  const table = Object.fromEntries(Object.entries(ways).map(([way, keep]) => [way, Object.fromEntries(Object.keys(PATHS).map((name) => [name, passes(name, keep)]))]));
  assert.deepEqual(table, {
    "no fix": { diagonal: false, stop: true, "hover card": false },
    "close delay": { diagonal: true, stop: false, "hover card": true },
    "safe triangle": { diagonal: true, stop: false, "hover card": false },
    "safe polygon": { diagonal: true, stop: true, "hover card": true },
  });
});

test("the module exports its fourteen functions and nothing else", () => {
  assert.deepEqual(Object.keys(real).sort(), ["chooseChoice", "chooseFeedback", "chooseOverlay", "chooseWait", "countRing", "freshness", "hoverIntent", "insertionIndex", "neighbourShift", "placeOverlay", "placeTooltip", "reverseCurvature", "stagger", "tilt"]);
});

test("a mutant listing and a property list exist for every function", () => {
  assert.deepEqual(Object.keys(mutants).sort(), Object.keys(real).sort());
  assert.deepEqual(Object.keys(properties).sort(), Object.keys(real).sort());
});

test("a note that decides nothing stays neutral rather than guessed: no function returns a kind without naming its rule", () => {
  for (const [name, list] of Object.entries({ chooseOverlay: [{ about: "form" }], chooseFeedback: [{ cause: "own-now", need: "decision" }], chooseWait: [{ shape: "content", durationMs: 500 }], chooseChoice: [{ question: "one-of", count: 3 }] })) {
    for (const input of list) assert.deepEqual({ kind: real[name](input).kind, rule: real[name](input).rule }, { kind: null, rule: "none" }, name);
  }
});

test.after(() => {
  if (process.env.ROOM_MODEL_REJECTIONS) console.log(JSON.stringify(rejections, null, 1));
});
