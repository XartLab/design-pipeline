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
// A parent menu, a submenu to its right overlapping it by 8 px, and a pointer history heading there.
const zone = fc.record({
  parentW: fc.integer({ min: 100, max: 300 }), parentH: fc.integer({ min: 80, max: 300 }),
  subW: fc.integer({ min: 100, max: 300 }), subH: fc.integer({ min: 40, max: 400 }), subTop: fc.integer({ min: -100, max: 100 }),
  fromBack: fc.integer({ min: 9, max: 56 }), fromY: fc.integer({ min: -60, max: 260 }),
  toY: fc.double({ min: 0, max: 1, noNaN: true }), along: fc.double({ min: 0, max: 0.9, noNaN: true }),
}).map((z) => {
  const parent = { x: 0, y: 0, width: z.parentW, height: z.parentH };
  const submenu = { x: z.parentW - 8, y: z.subTop, width: z.subW, height: z.subH };
  const previous = { x: z.parentW - z.fromBack, y: z.fromY };
  const target = { x: submenu.x, y: submenu.y + z.toY * submenu.height };
  const pointer = { x: previous.x + (target.x - previous.x) * z.along, y: previous.y + (target.y - previous.y) * z.along };
  return { parent, submenu, previous, pointer, side: "right" };
});
const mirror = (z) => {
  const flip = (p) => ({ x: -p.x, y: p.y });
  const flipRect = (r) => ({ x: -(r.x + r.width), y: r.y, width: r.width, height: r.height });
  return { parent: flipRect(z.parent), submenu: flipRect(z.submenu), previous: flip(z.previous), pointer: flip(z.pointer), side: "left" };
};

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

const garbage = fc.anything();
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
    "a cascade opens in 220 ms, closes in 360, switches anyway after 1200 and opens a dragged-over folder in 420": (f) => {
      assert.deepEqual(f({ type: "delay", size: "cascade" }), { openMs: 220, closeMs: 360, dwellMs: 1200, dragOpenMs: 420, rule: "002.cascade" });
      assert.deepEqual(f({ type: "delay", size: "cascade", warm: true }), f({ type: "delay", size: "cascade" }));
    },
    "a pointer heading for the submenu inside the triangle is safe until 1200 ms": (f) => assertProperty(fc.property(zone, fc.integer({ min: 0, max: 1199 }), (z, hoveredMs) => {
      const result = f({ type: "safe-zone", ...z, hoveredMs });
      assert.equal(result.safe, true);
      assert.equal(result.switchNow, false);
      assert.equal(f({ type: "safe-zone", ...z, hoveredMs: 1200 }).switchNow, true, "a pointer that stops there still gets its new submenu");
    })),
    "a pointer that is not safe switches at once": (f) => assertProperty(fc.property(zone, pt, fc.integer({ min: 0, max: 5000 }), (z, pointer, hoveredMs) => {
      const result = f({ type: "safe-zone", ...z, pointer, hoveredMs });
      if (!result.safe) assert.equal(result.switchNow, true);
    })),
    "a pointer inside the submenu ends the protection": (f) => assertProperty(fc.property(zone, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 1, noNaN: true }), (z, a, b) => {
      const pointer = { x: z.submenu.x + a * z.submenu.width, y: z.submenu.y + b * z.submenu.height };
      assert.equal(f({ type: "safe-zone", ...z, pointer, hoveredMs: 0 }).safe, false);
    })),
    "a pointer far back in the parent, or beyond the triangle's height, is not safe": (f) => assertProperty(fc.property(zone, (z) => {
      const back = { ...z.pointer, x: z.parent.x + 1 };
      assert.equal(f({ type: "safe-zone", ...z, pointer: back, hoveredMs: 0 }).safe, false, "outside the last 56 to 90 px of the parent");
      const above = { x: z.pointer.x, y: z.submenu.y - 500 };
      assert.equal(f({ type: "safe-zone", ...z, pointer: above, previous: { x: z.previous.x, y: z.submenu.y + 1 }, hoveredMs: 0 }).safe, false, "far above the submenu's top corner");
    })),
    "the zone is the same mirrored for a submenu that opens to the left": (f) => assertProperty(fc.property(zone, fc.integer({ min: 0, max: 2000 }), (z, hoveredMs) => {
      const right = f({ type: "safe-zone", ...z, hoveredMs });
      const left = f({ type: "safe-zone", ...mirror(z), hoveredMs });
      assert.deepEqual(left, right);
    })),
    "the reach is min(90, max(56, 43% of the parent's width)) from the near edge": (f) => {
      const base = { type: "safe-zone", previous: { x: 0, y: 50 }, submenu: { x: 392, y: 0, width: 100, height: 200 }, side: "right", hoveredMs: 0 };
      for (const [width, reach] of [[100, 56], [200, 86], [300, 90]]) {
        const parent = { x: 400 - width, y: 0, width, height: 200 };
        const at = (x) => f({ ...base, parent, previous: { x, y: 100 }, pointer: { x, y: 100 } }).safe;
        assert.equal(at(400 - reach + 0.01), true, `width ${width}`);
        assert.equal(at(400 - reach - 0.5), false, `width ${width}`);
      }
    },
    "the triangle keeps a 0.5 px buffer at its edge": (f) => {
      const input = { type: "safe-zone", parent: { x: 0, y: 0, width: 200, height: 200 }, submenu: { x: 192, y: 0, width: 100, height: 200 }, side: "right", previous: { x: 150, y: 100 }, hoveredMs: 0 };
      const at = (y) => f({ ...input, pointer: { x: 170, y } }).safe;
      // From (150, 100) to (192, 0): at x = 170 the upper edge is at y = 52.38.
      assert.equal(at(52.0), true);
      assert.equal(at(50.5), false);
    },
    "returns the neutral value where the note decides nothing": (f) => {
      assert.equal(f({ type: "delay", size: "card", warm: true }).rule, "none");
      assert.equal(f({ type: "delay", size: "preview", warm: true }).rule, "none");
    },
    "returns the neutral value outside the domain": (f) => {
      const none = { openMs: null, closeMs: null, rule: "none" };
      for (const bad of [undefined, null, 1, {}, { type: "hover" }, { type: "delay" }, { type: "delay", size: "page" }, { type: "delay", size: "label", warm: "yes" }]) assert.deepEqual(f(bad), none, JSON.stringify(bad));
      const zoneBase = { type: "safe-zone", parent: { x: 0, y: 0, width: 100, height: 100 }, submenu: { x: 92, y: 0, width: 100, height: 100 }, previous: { x: 50, y: 50 }, pointer: { x: 60, y: 50 }, side: "right", hoveredMs: 0 };
      assert.equal(f(zoneBase).safe, true);
      for (const patch of [{ previous: null }, { pointer: { x: NaN, y: 1 } }, { parent: { x: 0, y: 0, width: -1, height: 1 } }, { side: "up" }, { hoveredMs: -1 }, { hoveredMs: NaN }, { submenu: null }]) {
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
    "a cascade dwells 600 ms": (input) => { const r = real.hoverIntent(input); return r.rule === "002.cascade" ? { ...r, dwellMs: 600 } : r; },
    "a dragged-over folder opens at 220 ms": (input) => { const r = real.hoverIntent(input); return r.rule === "002.cascade" ? { ...r, dragOpenMs: 220 } : r; },
    "the zone has no reach limit": (input) => formulaZone({ reach: () => Infinity })(input),
    "the zone reach is a fixed 90 px": (input) => formulaZone({ reach: () => 90 })(input),
    "the zone reach is 43% with no floor or ceiling": (input) => formulaZone({ reach: (w) => 0.43 * w })(input),
    "the pointer in the submenu stays protected": (input) => formulaZone({ protectSubmenu: true })(input),
    "the triangle ends at the submenu's top corner only": (input) => formulaZone({ corners: "top" })(input),
    "the triangle's apex is the current pointer": (input) => formulaZone({ apex: "pointer" })(input),
    "the zone ignores a submenu that opens left": (input) => formulaZone({ ignoreSide: true })(input),
    "the zone has no buffer": (input) => formulaZone({ buffer: 0 })(input),
    "the zone buffer is 2 px": (input) => formulaZone({ buffer: 2 })(input),
    "the dwell cap is never reached": (input) => { const r = real.hoverIntent(input); return r.safe ? { ...r, switchNow: false } : r; },
    "the dwell cap is 600 ms": (input) => { const r = real.hoverIntent(input); return r.safe ? { ...r, switchNow: input.hoveredMs >= 600 } : r; },
    "a safe pointer never switches, even outside the zone": (input) => { const r = real.hoverIntent(input); return input?.type === "safe-zone" && !r.safe ? { ...r, switchNow: false } : r; },
    "domain: a warm card is guessed to open at once": (input) => (input?.type === "delay" && input.size === "card" && input.warm ? { openMs: 0, closeMs: 300, rule: "guess" } : real.hoverIntent(input)),
    "domain: a warm preview is guessed to open at once": (input) => (input?.type === "delay" && input.size === "preview" && input.warm ? { openMs: 0, closeMs: 400, rule: "guess" } : real.hoverIntent(input)),
    "domain: a missing previous position is guessed safe": (input) => (input?.type === "safe-zone" && !input.previous ? { safe: true, switchNow: false, rule: "guess" } : real.hoverIntent(input)),
    "domain: a negative time is guessed zero": (input) => (input?.type === "safe-zone" && input.hoveredMs < 0 ? real.hoverIntent({ ...input, hoveredMs: 0 }) : real.hoverIntent(input)),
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
    if (base.rule === "none") return base;
    const { previous, pointer, parent, submenu, hoveredMs } = input;
    const right = sw.ignoreSide ? true : input.side === "right";
    const edgeX = right ? submenu.x : submenu.x + submenu.width;
    const bottom = sw.corners === "top" ? submenu.y : submenu.y + submenu.height;
    const apex = sw.apex === "pointer" ? pointer : previous;
    const reach = (sw.reach ?? ((w) => Math.min(90, Math.max(56, 0.43 * w))))(parent.width);
    const inReach = right ? pointer.x >= parent.x + parent.width - reach : pointer.x <= parent.x + reach;
    const inSubmenu = pointer.x >= submenu.x && pointer.x <= submenu.x + submenu.width && pointer.y >= submenu.y && pointer.y <= submenu.y + submenu.height;
    const safe = (sw.protectSubmenu || !inSubmenu) && inReach && insidePolygon(pointer, [apex, { x: edgeX, y: submenu.y }, { x: edgeX, y: bottom }], sw.buffer ?? 0.5);
    return { safe, switchNow: !safe || hoveredMs >= 1200, rule: "x" };
  };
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

test("the module exports the seven functions and nothing else", () => {
  assert.deepEqual(Object.keys(real).sort(), ["chooseChoice", "chooseFeedback", "chooseOverlay", "chooseWait", "hoverIntent", "placeOverlay", "stagger"]);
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
