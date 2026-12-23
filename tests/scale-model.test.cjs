"use strict";

// Properties of skill/tools/scale-model/scale-model.cjs and mutants of each function, in the shape of
// rule-model.test.cjs: a property that no mutant can fail proves nothing, so every mutant must be
// rejected by at least one property of its function, and a mutant that passes them all fails the test
// and is named. A "domain: ..." mutant is told apart only by the properties whose name starts with
// "returns" (the neutral value for input outside the domain). The run is seeded;
// SCALE_MODEL_REJECTIONS=1 prints which property rejects which mutant.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const fc = require("fast-check");
const real = require("../skill/tools/scale-model/scale-model.cjs");

const RUN = { seed: 426, numRuns: 300, verbose: 0 };
const assertProperty = (property) => fc.assert(property, RUN);
const near = (a, b, slack, message) => assert.ok(Math.abs(a - b) <= slack, `${message ?? ""} ${a} vs ${b} (slack ${slack})`);
const decimals = (value, places) => Math.abs(value * 10 ** places - Math.round(value * 10 ** places)) < 1e-6;
const rounded = (value, places) => Math.round(value * 10 ** places) / 10 ** places;
const strictlyAscending = (list) => list.every((value, index) => index === 0 || value > list[index - 1]);
const garbage = fc.anything();

// ---------- generators ----------

// A base of at least 10 and a ratio of at least 1.05 keep neighbouring steps more than 0.01 apart at
// two decimals, so rounding cannot merge them.
const modular = fc.record({
  base: fc.double({ min: 10, max: 200, noNaN: true }),
  ratio: fc.double({ min: 1.05, max: 2, noNaN: true }),
  below: fc.integer({ min: 0, max: 4 }),
  above: fc.integer({ min: 0, max: 6 }),
  round: fc.constant(2),
});
const gridArgs = fc.record({
  unit: fc.integer({ min: 1, max: 24 }),
  steps: fc.array(fc.integer({ min: 0, max: 40 }), { minLength: 1, maxLength: 12 }),
});
const fluid = fc.record({
  minViewport: fc.integer({ min: 0, max: 800 }),
  span: fc.integer({ min: 1, max: 2400 }),
  min: fc.integer({ min: 0, max: 60 }),
  rise: fc.integer({ min: 0, max: 80 }),
}).map(({ minViewport, span, min, rise }) => ({ minViewport, maxViewport: minViewport + span, min, max: min + rise }));
// base and ceiling chosen so that clamping happens in about half the runs.
const duration = fc.record({
  base: fc.integer({ min: 20, max: 400 }),
  ratio: fc.double({ min: 1.1, max: 3, noNaN: true }),
  steps: fc.integer({ min: 1, max: 8 }),
  floor: fc.integer({ min: 0, max: 300 }),
  room: fc.integer({ min: 0, max: 1200 }),
}).map(({ room, floor, ...rest }) => ({ ...rest, floor, ceiling: floor + room }));
const scaleList = fc.uniqueArray(fc.integer({ min: -200, max: 200 }), { minLength: 1, maxLength: 10 });
const sizeOf = (args) => (width) => Math.min(args.max, Math.max(args.min, ((args.max - args.min) / (args.maxViewport - args.minViewport)) * (width - args.minViewport) + args.min));
const fromCss = (css, width) => {
  const [, low, intercept, slope, high] = /^clamp\((-?[\d.]+)px, (-?[\d.]+)px \+ (-?[\d.]+)vw, (-?[\d.]+)px\)$/.exec(css) || [];
  assert.ok(low !== undefined, `css has the clamp shape: ${css}`);
  return Math.min(Number(high), Math.max(Number(low), Number(intercept) + (Number(slope) * width) / 100));
};

const curve = fc.record({
  a: fc.double({ min: -0.05, max: 0.02, noNaN: true }),
  b: fc.double({ min: 0, max: 0.3, noNaN: true }),
  c: fc.double({ min: -0.4, max: -0.01, noNaN: true }),
});
const typeSize = fc.double({ min: 6, max: 160, noNaN: true });
const leadingArgs = fc.record({
  bodySize: fc.integer({ min: 10, max: 24 }),
  span: fc.integer({ min: 4, max: 120 }),
  bodyRatio: fc.double({ min: 1.2, max: 2, noNaN: true }),
  drop: fc.double({ min: 0, max: 0.6, noNaN: true }),
}).map(({ bodySize, span, bodyRatio, drop }) => ({ body: { size: bodySize, ratio: bodyRatio }, display: { size: bodySize + span, ratio: Math.max(0.8, bodyRatio - drop) } }));
const elevationArgs = fc.record({
  levels: fc.integer({ min: 1, max: 8 }),
  base: fc.double({ min: 0.5, max: 8, noNaN: true }),
  ratio: fc.double({ min: 1, max: 2, noNaN: true }),
  angle: fc.integer({ min: 0, max: 359 }),
  blurRatio: fc.double({ min: 0.5, max: 4, noNaN: true }),
});

// ---------- properties ----------

const properties = {
  modularScale: {
    "is strictly ascending and has below + above + 1 steps"(f) {
      assertProperty(fc.property(modular, (args) => {
        const scale = f(args);
        assert.equal(scale.length, args.below + args.above + 1);
        assert.ok(strictlyAscending(scale), JSON.stringify(scale));
      }));
    },
    "each step is base * ratio^n rounded, from n = -below to n = above"(f) {
      assertProperty(fc.property(modular, (args) => {
        const scale = f(args);
        scale.forEach((value, index) => assert.equal(value, rounded(args.base * args.ratio ** (index - args.below), 2)));
      }));
    },
    "the ratio of neighbouring steps equals the ratio within rounding"(f) {
      assertProperty(fc.property(modular, (args) => {
        const scale = f(args);
        for (let i = 1; i < scale.length; i += 1) near(scale[i], args.ratio * scale[i - 1], 0.005 * (1 + args.ratio), "neighbours");
      }));
    },
    "the base is a step"(f) {
      assertProperty(fc.property(modular, (args) => assert.ok(f(args).includes(rounded(args.base, 2)))));
    },
    "keeps the requested decimals"(f) {
      assertProperty(fc.property(modular, fc.integer({ min: 0, max: 4 }), (args, places) => {
        for (const value of f({ ...args, round: places })) assert.ok(decimals(value, places), `${value} at ${places}`);
      }));
    },
    "returns [] for a base or ratio outside the domain, counts that are not whole, and no input"(f) {
      const ok = { base: 16, ratio: 1.25, below: 1, above: 1 };
      for (const bad of [{ base: 0 }, { base: -1 }, { base: NaN }, { base: Infinity }, { base: "16" }, { ratio: 1 }, { ratio: 0.8 }, { ratio: NaN }, { ratio: Infinity }, { below: -1 }, { above: 1.5 }, { below: 65 }, { round: -1 }, { round: 11 }, { base: 1e308, ratio: 2, above: 5 }]) {
        assert.deepEqual(f({ ...ok, ...bad }), [], JSON.stringify(bad));
      }
      for (const input of [undefined, null, {}, 3, "x", []]) assert.deepEqual(f(input), [], String(input));
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  gridScale: {
    "is the distinct unit * step values in ascending order"(f) {
      assertProperty(fc.property(gridArgs, ({ unit, steps }) => {
        assert.deepEqual(f({ unit, steps }), [...new Set(steps)].sort((a, b) => a - b).map((step) => unit * step));
      }));
    },
    "is strictly ascending whatever the order of the steps"(f) {
      assertProperty(fc.property(gridArgs, (args) => assert.ok(strictlyAscending(f(args)))));
    },
    "every step is a whole multiple of the unit when the steps are whole"(f) {
      assertProperty(fc.property(gridArgs, ({ unit, steps }) => { for (const value of f({ unit, steps })) assert.equal(value % unit, 0); }));
    },
    "returns [] for a unit or steps outside the domain"(f) {
      for (const bad of [{ unit: 0, steps: [1] }, { unit: -4, steps: [1] }, { unit: NaN, steps: [1] }, { unit: 4, steps: [] }, { unit: 4, steps: [-1] }, { unit: 4, steps: [1, NaN] }, { unit: 4, steps: [1, "2"] }, { unit: 4, steps: 3 }, { unit: 4 }, { unit: 4, steps: Array.from({ length: 65 }, (_, i) => i) }, { unit: 1e308, steps: [10] }]) {
        assert.deepEqual(f(bad), [], JSON.stringify(bad));
      }
      for (const input of [undefined, null, {}, 3, "x"]) assert.deepEqual(f(input), [], String(input));
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  fluidScale: {
    "the size is min at the first viewport and max at the second"(f) {
      assertProperty(fc.property(fluid, (args) => {
        const { slope, intercept } = f(args);
        const at = (width) => Math.min(args.max, Math.max(args.min, intercept + slope * width));
        near(at(args.minViewport), args.min, 1e-9, "at the first viewport");
        near(at(args.maxViewport), args.max, 1e-9, "at the second viewport");
        near(intercept + slope * args.minViewport, args.min, 1e-9, "the line passes through the first point");
        near(intercept + slope * args.maxViewport, args.max, 1e-9, "the line passes through the second point");
      }));
    },
    "the size is non-decreasing between the viewports and held outside them"(f) {
      assertProperty(fc.property(fluid, fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: 2, maxLength: 8 }), (args, fractions) => {
        const { slope, intercept } = f(args);
        assert.ok(slope >= 0);
        const widths = fractions.map((fraction) => args.minViewport + fraction * (args.maxViewport - args.minViewport)).sort((a, b) => a - b);
        const sizes = widths.map((width) => Math.min(args.max, Math.max(args.min, intercept + slope * width)));
        sizes.forEach((size, index) => { if (index) assert.ok(size >= sizes[index - 1] - 1e-9); assert.ok(size >= args.min - 1e-9 && size <= args.max + 1e-9); });
        assert.equal(Math.min(args.max, Math.max(args.min, intercept + slope * (args.minViewport - 100))), args.min, "held at min below the first viewport");
        assert.equal(Math.min(args.max, Math.max(args.min, intercept + slope * (args.maxViewport + 100))), args.max, "held at max above the second viewport");
      }));
    },
    "the css clamp gives the same sizes as the parts, within its four decimals"(f) {
      assertProperty(fc.property(fluid, fc.double({ min: 0, max: 3200, noNaN: true }), (args, width) => {
        const { css } = f(args);
        near(fromCss(css, args.minViewport), args.min, 0.01, "css at the first viewport");
        near(fromCss(css, args.maxViewport), args.max, 0.01, "css at the second viewport");
        near(fromCss(css, width), sizeOf(args)(width), 0.01, `css at ${width}`);
      }));
    },
    "returns the zero size for viewports or sizes outside the domain"(f) {
      const ok = { minViewport: 320, maxViewport: 1280, min: 16, max: 24 };
      for (const bad of [{ maxViewport: 320 }, { maxViewport: 100 }, { min: 30 }, { min: -1 }, { minViewport: -1 }, { max: NaN }, { minViewport: "320" }, { maxViewport: Infinity }]) {
        assert.deepEqual(f({ ...ok, ...bad }), { slope: 0, intercept: 0, css: "" }, JSON.stringify(bad));
      }
      for (const input of [undefined, null, {}, 3, "x"]) assert.deepEqual(f(input), { slope: 0, intercept: 0, css: "" }, String(input));
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  durationScale: {
    "every duration lies inside [floor, ceiling]"(f) {
      assertProperty(fc.property(duration, (args) => { for (const value of f(args)) assert.ok(value >= args.floor && value <= args.ceiling, `${value} in ${args.floor}..${args.ceiling}`); }));
    },
    "is whole milliseconds, strictly ascending, and no longer than steps"(f) {
      assertProperty(fc.property(duration, (args) => {
        const scale = f(args);
        assert.ok(scale.length >= 1 && scale.length <= args.steps);
        assert.ok(strictlyAscending(scale));
        for (const value of scale) assert.ok(Number.isInteger(value));
      }));
    },
    "each step is base * ratio^n rounded then held to the bounds"(f) {
      assertProperty(fc.property(duration, (args) => {
        const expected = [...new Set(Array.from({ length: args.steps }, (_, n) => Math.min(args.ceiling, Math.max(args.floor, Math.round(args.base * args.ratio ** n)))))].sort((a, b) => a - b);
        assert.deepEqual(f(args), expected);
      }));
    },
    "without bounds it has exactly steps entries"(f) {
      assertProperty(fc.property(fc.integer({ min: 50, max: 300 }), fc.integer({ min: 1, max: 6 }), (base, steps) => {
        const scale = f({ base, ratio: 2, steps });
        assert.equal(scale.length, steps);
        assert.equal(scale[0], base);
      }));
    },
    "returns [] for a base, ratio, step count or bounds outside the domain"(f) {
      const ok = { base: 100, ratio: 2, steps: 3 };
      for (const bad of [{ base: 0 }, { base: NaN }, { ratio: 1 }, { ratio: 0.5 }, { steps: 0 }, { steps: 2.5 }, { steps: 65 }, { floor: -1 }, { floor: 300, ceiling: 200 }, { ceiling: NaN }, { floor: NaN }]) {
        assert.deepEqual(f({ ...ok, ...bad }), [], JSON.stringify(bad));
      }
      for (const input of [undefined, null, {}, 3, "x"]) assert.deepEqual(f(input), [], String(input));
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
  snap: {
    "answers with a step of the scale, for any value and for one just off a step"(f) {
      assertProperty(fc.property(fc.double({ min: -300, max: 300, noNaN: true }), scaleList, (value, scale) => assert.ok(scale.includes(f(value, scale)))));
      assertProperty(fc.property(scaleList, fc.nat(), fc.double({ min: -0.45, max: 0.45, noNaN: true }), (scale, pick, offset) => {
        const step = scale[pick % scale.length];
        assert.equal(f(step + offset, scale), step);
      }));
    },
    "is idempotent"(f) {
      assertProperty(fc.property(fc.double({ min: -300, max: 300, noNaN: true }), scaleList, (value, scale) => { const once = f(value, scale); assert.equal(f(once, scale), once); }));
    },
    "no step is strictly nearer than the one returned"(f) {
      assertProperty(fc.property(fc.double({ min: -300, max: 300, noNaN: true }), scaleList, (value, scale) => {
        const nearest = f(value, scale);
        for (const step of scale) assert.ok(Math.abs(value - nearest) <= Math.abs(value - step));
      }));
    },
    "on a tie returns the lower step"(f) {
      assertProperty(fc.property(fc.integer({ min: -200, max: 200 }), fc.integer({ min: 1, max: 100 }), fc.boolean(), (low, half, flip) => {
        const scale = flip ? [low + 2 * half, low] : [low, low + 2 * half];
        assert.equal(f(low + half, scale), low);
      }));
    },
    "does not depend on the order of the scale"(f) {
      assertProperty(fc.property(fc.double({ min: -300, max: 300, noNaN: true }), scaleList, (value, scale) => {
        assert.equal(f(value, scale), f(value, [...scale].sort((a, b) => b - a)));
        assert.equal(f(value, scale), f(value, [...scale].sort((a, b) => a - b)));
      }));
    },
    "returns null for a value or a scale outside the domain"(f) {
      for (const args of [[NaN, [4]], [Infinity, [4]], ["4", [4]], [4, []], [4, null], [4, "4"], [4, [4, NaN]], [4, [4, "8"]], [4, [Infinity]], [undefined, undefined]]) assert.equal(f(...args), null, JSON.stringify(args));
      assertProperty(fc.property(garbage, garbage, (value, scale) => { f(value, scale); }));
    },
  },
  onScale: {
    "is on for every step at tolerance 0, with deviation 0"(f) {
      assertProperty(fc.property(scaleList, (scale) => { for (const step of scale) assert.deepEqual(f(step, scale), { on: true, nearest: step, deviation: 0 }); }));
    },
    "nearest is the snapped step and deviation the distance to it"(f) {
      assertProperty(fc.property(fc.double({ min: -300, max: 300, noNaN: true }), scaleList, (value, scale) => {
        const result = f(value, scale, 1000);
        assert.equal(result.nearest, real.snap(value, scale));
        assert.equal(result.deviation, Math.abs(value - result.nearest));
        assert.ok(result.deviation >= 0);
      }));
    },
    "is on exactly when the deviation is within the tolerance, the boundary included"(f) {
      assertProperty(fc.property(fc.integer({ min: -200, max: 200 }), fc.integer({ min: 0, max: 20 }), (step, tolerance) => {
        const scale = [step];
        assert.equal(f(step + tolerance, scale, tolerance).on, true, "at the boundary");
        assert.equal(f(step - tolerance, scale, tolerance).on, true, "at the boundary below");
        assert.equal(f(step + tolerance + 1, scale, tolerance).on, false, "past the boundary");
        assert.equal(f(step + tolerance + 1, scale, tolerance + 1).on, true);
      }));
    },
    "the tolerance defaults to 0"(f) {
      assert.equal(f(13, [12, 16]).on, false);
      assert.equal(f(12, [12, 16]).on, true);
    },
    "returns the neutral value for a value, scale or tolerance outside the domain"(f) {
      const none = { on: false, nearest: null, deviation: null };
      for (const args of [[NaN, [4]], [4, []], [4, null], [4, [NaN]], [4, [4], -1], [4, [4], NaN], [4, [4], "1"], [4, [4], Infinity]]) assert.deepEqual(f(...args), none, JSON.stringify(args));
      assertProperty(fc.property(garbage, garbage, garbage, (value, scale, tolerance) => { f(value, scale, tolerance); }));
    },
  },
  tracking: {
    "is a + b * e^(c * size) to four decimals"(f) {
      assertProperty(fc.property(typeSize, curve, (size, args) => near(f(size, args), rounded(args.a + args.b * Math.exp(args.c * size), 4), 1e-9)));
    },
    "never rises as the size grows"(f) {
      assertProperty(fc.property(typeSize, typeSize, curve, (x, y, args) => {
        const [small, large] = x <= y ? [x, y] : [y, x];
        assert.ok(f(large, args) <= f(small, args) + 1e-9, `${f(small, args)} at ${small} vs ${f(large, args)} at ${large}`);
      }));
    },
    "never falls below the floor and meets the curve above it"(f) {
      assertProperty(fc.property(typeSize, curve, fc.double({ min: -0.03, max: 0.03, noNaN: true }), (size, args, floor) => {
        const value = f(size, { ...args, floor });
        assert.ok(value >= rounded(floor, 4) - 1e-9, `${value} below ${floor}`);
        near(value, rounded(Math.max(floor, args.a + args.b * Math.exp(args.c * size)), 4), 1e-9);
      }));
    },
    "returns null for a size or curve outside the domain"(f) {
      const ok = { a: -0.02, b: 0.18, c: -0.17 };
      for (const [size, bad] of [[0, {}], [-1, {}], [NaN, {}], [16, { c: 0 }], [16, { c: 0.1 }], [16, { b: -0.1 }], [16, { a: NaN }], [16, { floor: NaN }], [16, { floor: Infinity }], ["16", {}]]) {
        assert.equal(f(size, { ...ok, ...bad }), null, JSON.stringify([size, bad]));
      }
      for (const input of [undefined, null, {}, 3, "x"]) assert.equal(f(16, input), null, String(input));
      assertProperty(fc.property(garbage, garbage, (size, input) => { f(size, input); }));
    },
  },
  leading: {
    "is the body ratio at or below the body size and the display ratio at or above the display size"(f) {
      assertProperty(fc.property(leadingArgs, fc.integer({ min: 0, max: 40 }), (args, past) => {
        near(f(Math.max(1, args.body.size - past), args), rounded(args.body.ratio, 3), 1e-9, "body");
        near(f(args.display.size + past, args), rounded(args.display.ratio, 3), 1e-9, "display");
      }));
    },
    "is linear in size between the two points"(f) {
      assertProperty(fc.property(leadingArgs, fc.double({ min: 0, max: 1, noNaN: true }), (args, t) => {
        const size = args.body.size + t * (args.display.size - args.body.size);
        near(f(size, args), rounded(args.body.ratio + t * (args.display.ratio - args.body.ratio), 3), 1e-9);
      }));
    },
    "never rises as the size grows"(f) {
      assertProperty(fc.property(leadingArgs, typeSize, typeSize, (args, x, y) => {
        const [small, large] = x <= y ? [x, y] : [y, x];
        assert.ok(f(large, args) <= f(small, args) + 1e-9);
      }));
    },
    "returns null when the display is not larger and tighter than the body"(f) {
      const body = { size: 16, ratio: 1.5 };
      for (const display of [{ size: 16, ratio: 1.1 }, { size: 12, ratio: 1.1 }, { size: 64, ratio: 1.6 }, { size: 64, ratio: 0 }, { size: NaN, ratio: 1.1 }, null]) {
        assert.equal(f(32, { body, display }), null, JSON.stringify(display));
      }
      assert.equal(f(0, { body, display: { size: 64, ratio: 1.1 } }), null);
      for (const input of [undefined, null, {}, 3]) assert.equal(f(16, input), null, String(input));
      assertProperty(fc.property(garbage, garbage, (size, input) => { f(size, input); }));
    },
  },
  elevation: {
    "has one entry per level, numbered from 1"(f) {
      assertProperty(fc.property(elevationArgs, (args) => assert.deepEqual(f(args).map((step) => step.level), Array.from({ length: args.levels }, (_, i) => i + 1))));
    },
    "each height is base * ratio^(n - 1) and never falls as the level rises"(f) {
      assertProperty(fc.property(elevationArgs, (args) => {
        const steps = f(args);
        steps.forEach((step, i) => {
          near(step.height, rounded(args.base * args.ratio ** i, 2), 1e-9);
          if (i) assert.ok(step.height >= steps[i - 1].height && step.key.blur >= steps[i - 1].key.blur && step.ambient.blur >= steps[i - 1].ambient.blur);
        });
      }));
    },
    "every level falls in the one direction of the light"(f) {
      assertProperty(fc.property(elevationArgs, (args) => {
        const r = (args.angle * Math.PI) / 180;
        for (const step of f(args)) {
          near(step.key.x, rounded(Math.cos(r) * args.base * args.ratio ** (step.level - 1), 2), 1e-9, "key x");
          near(step.key.y, rounded(Math.sin(r) * args.base * args.ratio ** (step.level - 1), 2), 1e-9, "key y");
          near(step.ambient.x, rounded((Math.cos(r) * args.base * args.ratio ** (step.level - 1)) / 2, 2), 1e-9, "ambient x");
        }
      }));
    },
    "the key blur is blurRatio * height and the ambient blur twice it"(f) {
      assertProperty(fc.property(elevationArgs, (args) => {
        for (const step of f(args)) {
          const height = args.base * args.ratio ** (step.level - 1);
          near(step.key.blur, rounded(args.blurRatio * height, 2), 1e-9);
          near(step.ambient.blur, rounded(2 * args.blurRatio * height, 2), 1e-9);
        }
      }));
    },
    "the css writes the key then the ambient layer with their values"(f) {
      assertProperty(fc.property(elevationArgs, (args) => {
        for (const step of f(args)) assert.equal(step.css, [step.key, step.ambient].map((l) => `${l.x}px ${l.y}px ${l.blur}px rgb(0 0 0 / ${l.alpha})`).join(", "));
      }));
    },
    "returns [] for levels, heights or alphas outside the domain"(f) {
      const ok = { levels: 3, base: 2 };
      for (const bad of [{ levels: 0 }, { levels: 13 }, { levels: 1.5 }, { base: 0 }, { base: -1 }, { ratio: 0.9 }, { ratio: NaN }, { angle: NaN }, { blurRatio: 0 }, { keyAlpha: 1.2 }, { ambientAlpha: -0.1 }, { levels: 12, base: 1e300, ratio: 10 }]) {
        assert.deepEqual(f({ ...ok, ...bad }), [], JSON.stringify(bad));
      }
      for (const input of [undefined, null, {}, 3, "x"]) assert.deepEqual(f(input), [], String(input));
      assertProperty(fc.property(garbage, (input) => { f(input); }));
    },
  },
};

// ---------- mutants ----------

const mutants = {
  modularScale: {
    "the exponent is one too high": (args) => real.modularScale(args && typeof args === "object" ? { ...args, base: args.base * args.ratio } : args),
    "the steps below the base are dropped": (args) => real.modularScale(args && typeof args === "object" ? { ...args, below: 0 } : args),
    "one step too many above": (args) => real.modularScale(args && typeof args === "object" && Number.isInteger(args.above) ? { ...args, above: args.above + 1 } : args),
    "the list is descending": (args) => real.modularScale(args).reverse(),
    "rounding is not applied": (args) => (args && typeof args === "object" && Number.isFinite(args.base) && args.ratio > 1 ? Array.from({ length: (args.below ?? 0) + (args.above ?? 0) + 1 }, (_, i) => args.base * args.ratio ** (i - (args.below ?? 0))) : real.modularScale(args)),
    "a ratio steps by addition": (args) => (args && typeof args === "object" && args.ratio > 1 && args.base > 0 ? real.modularScale(args).map((value, i, list) => (i ? rounded(list[0] + i * (args.ratio - 1) * list[0] * 0.5, 2) : value)) : real.modularScale(args)),
    "round is read as significant digits": (args) => real.modularScale(args && typeof args === "object" ? { ...args, round: 0 } : args),
    "domain: a ratio of 1 or less is accepted": (args) => (args && typeof args === "object" && args.ratio <= 1 && args.ratio > 0 ? [args.base] : real.modularScale(args)),
    "domain: a negative base is accepted": (args) => (args && typeof args === "object" && args.base < 0 && args.ratio > 1 ? [args.base] : real.modularScale(args)),
    "domain: no input throws": (args) => { if (args === null) throw new TypeError("null"); return real.modularScale(args); },
  },
  gridScale: {
    "a step is added to the unit": ({ unit, steps } = {}) => (Array.isArray(steps) ? real.gridScale({ unit, steps }).map((_, i) => [...new Set(steps)].sort((a, b) => a - b)[i] + unit) : real.gridScale({ unit, steps })),
    "repeated steps are kept": ({ unit, steps } = {}) => (Array.isArray(steps) && steps.every((s) => s >= 0) && unit > 0 ? [...steps].map((step) => unit * step).sort((a, b) => a - b) : real.gridScale({ unit, steps })),
    "the order of the steps is kept": ({ unit, steps } = {}) => (Array.isArray(steps) && steps.every((s) => s >= 0) && unit > 0 ? [...new Set(steps)].map((step) => unit * step) : real.gridScale({ unit, steps })),
    "the first step is dropped": (args) => real.gridScale(args).slice(1),
    "domain: a unit of 0 is accepted": ({ unit, steps } = {}) => (unit === 0 && Array.isArray(steps) ? [0] : real.gridScale({ unit, steps })),
    "domain: a negative step is accepted": ({ unit, steps } = {}) => (unit > 0 && Array.isArray(steps) && steps.some((s) => s < 0) && steps.every((s) => Number.isFinite(s)) ? steps.map((s) => unit * s).sort((a, b) => a - b) : real.gridScale({ unit, steps })),
    "domain: an empty step list is guessed as one unit": ({ unit, steps } = {}) => (unit > 0 && Array.isArray(steps) && !steps.length ? [unit] : real.gridScale({ unit, steps })),
  },
  fluidScale: {
    "the slope is negated": (args) => { const r = real.fluidScale(args); return { ...r, slope: -r.slope }; },
    "the intercept is min": (args) => { const r = real.fluidScale(args); return args?.min === undefined ? r : { ...r, intercept: r.slope === 0 && r.css === "" ? 0 : args.min }; },
    "the intercept ignores the first viewport": (args) => { const r = real.fluidScale(args); return r.css ? { ...r, intercept: r.intercept + r.slope * args.minViewport } : r; },
    "the viewport width in the css is not scaled by 100": (args) => { const r = real.fluidScale(args); return r.css ? { ...r, css: r.css.replace(/(-?[\d.]+)vw/, (_, n) => `${Number(n) / 100}vw`) } : r; },
    "the css bounds are swapped": (args) => { const r = real.fluidScale(args); return r.css ? { ...r, css: r.css.replace(/^clamp\((-?[\d.]+)px, (.*), (-?[\d.]+)px\)$/, "clamp($3px, $2, $1px)") } : r; },
    "the css has no upper bound": (args) => { const r = real.fluidScale(args); return r.css ? { ...r, css: r.css.replace(/, (-?[\d.]+)px\)$/, ", 100000px)") } : r; },
    "the size is not held below the first viewport": (args) => { const r = real.fluidScale(args); return r.css ? { ...r, css: r.css.replace(/^clamp\((-?[\d.]+)px/, "clamp(0px") } : r; },
    "domain: a size that shrinks is accepted": (args) => (args && typeof args === "object" && args.min > args.max && args.maxViewport > args.minViewport ? { slope: (args.max - args.min) / (args.maxViewport - args.minViewport), intercept: 0, css: "clamp(0px, 0px + 0vw, 0px)" } : real.fluidScale(args)),
    "domain: two equal viewports divide by zero": (args) => (args && typeof args === "object" && args.maxViewport === args.minViewport ? { slope: Infinity, intercept: NaN, css: "clamp(NaNpx, NaNpx + Infinityvw, NaNpx)" } : real.fluidScale(args)),
  },
  durationScale: {
    "the ceiling is not applied": (args) => (args && typeof args === "object" && Number.isFinite(args.ceiling) ? real.durationScale({ ...args, ceiling: Infinity }) : real.durationScale(args)),
    "the floor is not applied": (args) => (args && typeof args === "object" && args.floor > 0 ? real.durationScale({ ...args, floor: 0 }) : real.durationScale(args)),
    "the floor and ceiling are swapped in the clamp": (args) => (args && typeof args === "object" && Number.isFinite(args.ceiling) && args.floor > 0 ? real.durationScale({ ...args, floor: 0, ceiling: Infinity }).map((v) => Math.max(args.floor, v)) : real.durationScale(args)),
    "the exponent is one too high": (args) => real.durationScale(args && typeof args === "object" && args.base > 0 ? { ...args, base: args.base * args.ratio } : args),
    "milliseconds are not rounded": (args) => (args && typeof args === "object" && args.base > 0 && args.ratio > 1 && args.steps > 0 && Number.isInteger(args.steps) && args.steps <= 64 ? [...new Set(Array.from({ length: args.steps }, (_, n) => Math.min(args.ceiling ?? Infinity, Math.max(args.floor ?? 0, args.base * args.ratio ** n))))].sort((a, b) => a - b) : real.durationScale(args)),
    "one step too many": (args) => real.durationScale(args && typeof args === "object" && Number.isInteger(args.steps) ? { ...args, steps: args.steps + 1 } : args),
    "clamped steps are listed twice": (args) => (args && typeof args === "object" && Number.isInteger(args.steps) && args.steps > 0 && args.steps <= 64 && args.base > 0 && args.ratio > 1 && (args.floor ?? 0) <= (args.ceiling ?? Infinity) ? Array.from({ length: args.steps }, (_, n) => Math.min(args.ceiling ?? Infinity, Math.max(args.floor ?? 0, Math.round(args.base * args.ratio ** n)))) : real.durationScale(args)),
    "domain: a ceiling below the floor is accepted": (args) => (args && typeof args === "object" && args.ceiling < args.floor ? [args.floor] : real.durationScale(args)),
    "domain: a ratio of 1 is accepted": (args) => (args && typeof args === "object" && args.ratio === 1 && args.base > 0 ? [Math.round(args.base)] : real.durationScale(args)),
  },
  snap: {
    "a tie rounds up": (value, scale) => {
      if (!Number.isFinite(value) || !Array.isArray(scale) || !scale.length || !scale.every(Number.isFinite)) return real.snap(value, scale);
      return [...scale].sort((a, b) => a - b).reduce((best, step) => (Math.abs(value - step) <= Math.abs(value - best) ? step : best));
    },
    "the first step in the given order wins a tie": (value, scale) => {
      if (!Number.isFinite(value) || !Array.isArray(scale) || !scale.length || !scale.every(Number.isFinite)) return real.snap(value, scale);
      return scale.reduce((best, step) => (Math.abs(value - step) < Math.abs(value - best) ? step : best));
    },
    "the distance has a sign": (value, scale) => {
      if (!Number.isFinite(value) || !Array.isArray(scale) || !scale.length || !scale.every(Number.isFinite)) return real.snap(value, scale);
      return [...scale].sort((a, b) => a - b).reduce((best, step) => (value - step < value - best && value - step >= 0 ? step : best));
    },
    "the step below is always taken": (value, scale) => {
      const result = real.snap(value, scale);
      return result === null ? result : ([...scale].filter((step) => step <= value).sort((a, b) => b - a)[0] ?? result);
    },
    "the step above is always taken": (value, scale) => {
      const result = real.snap(value, scale);
      return result === null ? result : ([...scale].filter((step) => step >= value).sort((a, b) => a - b)[0] ?? result);
    },
    "the value is returned when it is close": (value, scale) => { const result = real.snap(value, scale); return result !== null && Math.abs(value - result) < 1 && Number.isInteger(value) === false ? value : result; },
    "the answer is the midpoint between the value and its step": (value, scale) => { const result = real.snap(value, scale); return result === null ? result : (value + result) / 2; },
    "domain: an empty scale returns the value": (value, scale) => (Array.isArray(scale) && !scale.length && Number.isFinite(value) ? value : real.snap(value, scale)),
    "domain: a non-finite step is skipped": (value, scale) => (Array.isArray(scale) && scale.length && Number.isFinite(value) && scale.some((s) => !Number.isFinite(s)) && scale.some(Number.isFinite) ? real.snap(value, scale.filter(Number.isFinite)) : real.snap(value, scale)),
  },
  onScale: {
    "the boundary is excluded": (value, scale, tolerance) => { const r = real.onScale(value, scale, tolerance); return r.nearest === null ? r : { ...r, on: r.deviation < (tolerance ?? 0) }; },
    "the tolerance is ignored": (value, scale, tolerance) => { const r = real.onScale(value, scale, tolerance); return r.nearest === null ? r : { ...r, on: r.deviation === 0 }; },
    "the tolerance is doubled": (value, scale, tolerance) => { const r = real.onScale(value, scale, tolerance); return r.nearest === null ? r : { ...r, on: r.deviation <= 2 * (tolerance ?? 0) }; },
    "the deviation has a sign": (value, scale, tolerance) => { const r = real.onScale(value, scale, tolerance); return r.nearest === null ? r : { ...r, deviation: value - r.nearest }; },
    "the nearest step is the one below": (value, scale, tolerance) => { const r = real.onScale(value, scale, tolerance); return r.nearest === null ? r : { ...r, nearest: [...scale].filter((s) => s <= value).sort((a, b) => b - a)[0] ?? r.nearest }; },
    "a step is not on the scale when the tolerance is 0": (value, scale, tolerance) => { const r = real.onScale(value, scale, tolerance); return r.nearest === null ? r : { ...r, on: r.deviation > 0 && r.deviation <= (tolerance ?? 0) }; },
    "domain: a negative tolerance is accepted": (value, scale, tolerance) => (Number.isFinite(tolerance) && tolerance < 0 && real.snap(value, scale) !== null ? { on: false, nearest: real.snap(value, scale), deviation: Math.abs(value - real.snap(value, scale)) } : real.onScale(value, scale, tolerance)),
    "domain: an empty scale is on": (value, scale, tolerance) => (Array.isArray(scale) && !scale.length ? { on: true, nearest: value, deviation: 0 } : real.onScale(value, scale, tolerance)),
  },
  tracking: {
    "the curve rises": (size, args) => { const v = real.tracking(size, args); return v === null ? v : real.tracking(Math.max(1e-3, 200 - size), args); },
    "the floor is ignored": (size, args) => real.tracking(size, args && typeof args === "object" ? { ...args, floor: undefined } : args),
    "the floor is a ceiling": (size, args) => { const v = real.tracking(size, args && typeof args === "object" ? { ...args, floor: undefined } : args); return v === null || !(args && Number.isFinite(args.floor)) ? real.tracking(size, args) : Math.min(v, args.floor); },
    "two decimals": (size, args) => { const v = real.tracking(size, args); return v === null ? v : Math.round(v * 100) / 100; },
    "domain: a rising curve is accepted": (size, args) => (args && args.c >= 0 && size > 0 && Number.isFinite(args.a) && args.b >= 0 ? args.a + args.b * Math.exp(args.c * size) : real.tracking(size, args)),
    "domain: a size of zero is accepted": (size, args) => (size === 0 && args && Number.isFinite(args.a) && args.b >= 0 && args.c < 0 ? args.a + args.b : real.tracking(size, args)),
  },
  leading: {
    "no hold below the body size": (size, args) => { const v = real.leading(size, args); if (v === null || size >= args.body.size) return v; const t = (size - args.body.size) / (args.display.size - args.body.size); return rounded(args.body.ratio + t * (args.display.ratio - args.body.ratio), 3); },
    "no hold above the display size": (size, args) => { const v = real.leading(size, args); if (v === null || size <= args.display.size) return v; const t = (size - args.body.size) / (args.display.size - args.body.size); return rounded(args.body.ratio + t * (args.display.ratio - args.body.ratio), 3); },
    "the curve is mirrored": (size, args) => { const v = real.leading(size, args); return v === null ? v : rounded(args.body.ratio + args.display.ratio - v, 3); },
    "the answer is in px": (size, args) => { const v = real.leading(size, args); return v === null ? v : rounded(v * size, 3); },
    "domain: a looser display is accepted": (size, args) => (args && args.body && args.display && args.display.ratio > args.body.ratio && args.display.size > args.body.size && size > 0 ? args.body.ratio : real.leading(size, args)),
    "domain: an equal size is accepted": (size, args) => (args && args.body && args.display && args.display.size === args.body.size && size > 0 && args.body.ratio > 0 ? args.body.ratio : real.leading(size, args)),
  },
  elevation: {
    "one level too few": (args) => real.elevation(args).slice(0, -1),
    "the direction turns with the level": (args) => real.elevation(args).map((step) => (step.level > 1 ? { ...step, key: { ...step.key, x: step.key.x + step.level } } : step)),
    "the blur stays at the first level's": (args) => { const steps = real.elevation(args); return steps.map((step) => ({ ...step, key: { ...step.key, blur: steps[0].key.blur } })); },
    "the ambient blur equals the key blur": (args) => real.elevation(args).map((step) => ({ ...step, ambient: { ...step.ambient, blur: step.key.blur } })),
    "the levels run from high to low": (args) => { const steps = real.elevation(args); return steps.map((step, i) => ({ ...steps[steps.length - 1 - i], level: step.level })); },
    "the css drops the ambient layer": (args) => real.elevation(args).map((step) => ({ ...step, css: step.css.split(", ")[0] })),
    "domain: a falling ratio is accepted": (args) => (args && typeof args === "object" && args.ratio > 0 && args.ratio < 1 && Number.isInteger(args.levels) && args.levels >= 1 && args.base > 0 ? real.elevation({ ...args, ratio: 1 / args.ratio }) : real.elevation(args)),
    "domain: zero levels gives a level": (args) => (args && args.levels === 0 && args.base > 0 ? real.elevation({ ...args, levels: 1 }) : real.elevation(args)),
  },
};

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

test("the module exports the nine functions and nothing else", () => {
  assert.deepEqual(Object.keys(real).sort(), ["durationScale", "elevation", "fluidScale", "gridScale", "leading", "modularScale", "onScale", "snap", "tracking"]);
});

test("a mutant listing and a property list exist for every function", () => {
  assert.deepEqual(Object.keys(mutants).sort(), Object.keys(real).sort());
  assert.deepEqual(Object.keys(properties).sort(), Object.keys(real).sort());
});

test("a property that every mutant of its function ignores would prove nothing: each property rejects at least one mutant", () => {
  // The unused-property side of the same guard: a property no mutant can fail is decoration.
  const idle = [];
  for (const [name, list] of Object.entries(properties)) {
    for (const description of Object.keys(list)) {
      const rejectsSome = Object.keys(mutants[name]).some((mutant) => rejections[`${name}: ${mutant}`]?.includes(description));
      if (!rejectsSome) idle.push(`${name}: ${description}`);
    }
  }
  assert.deepEqual(idle, []);
});

test("the module reads no file and requires nothing: presets are options the caller names, never defaults", () => {
  const source = fs.readFileSync(path.join(__dirname, "../skill/tools/scale-model/scale-model.cjs"), "utf8");
  const code = source.replace(/^\s*\/\/.*$/gm, "");
  assert.equal(/require\(|scales\.json|readFile/.test(code), false);
  for (const name of Object.keys(real)) for (const input of [undefined, {}]) {
    const result = ["snap", "onScale", "tracking", "leading"].includes(name) ? real[name](4, undefined) : real[name](input);
    assert.ok(result === null || (Array.isArray(result) && !result.length) || result.css === "" || result.nearest === null, `${name} applies nothing when nothing is named`);
  }
});

test("every preset in references/scales.json builds a usable scale with the function it names", () => {
  const file = JSON.parse(fs.readFileSync(path.join(__dirname, "../skill/references/scales.json"), "utf8"));
  assert.deepEqual(Object.keys(file).sort(), ["note", "presets"], "no schema id, no default key");
  assert.deepEqual(Object.keys(file.presets).sort(), ["cjk-no-tighten", "duration-3", "grid-4", "grid-8", "inter-dynmetrics", "major-third", "perfect-fourth"]);
  for (const [name, preset] of Object.entries(file.presets)) {
    assert.deepEqual(Object.keys(preset).sort(), ["arguments", "function", "valuesIn"], name);
    if (preset.function === "tracking") {
      const sizes = [12, 16, 24, 48, 96].map((size) => real.tracking(size, preset.arguments));
      assert.ok(sizes.every(Number.isFinite) && sizes.every((value, i) => !i || value <= sizes[i - 1]), `${name}: ${JSON.stringify(sizes)}`);
      continue;
    }
    assert.ok(["gridScale", "modularScale", "durationScale"].includes(preset.function), name);
    const scale = real[preset.function](preset.arguments);
    assert.ok(scale.length >= 3 && strictlyAscending(scale), `${name}: ${JSON.stringify(scale)}`);
  }
  assert.deepEqual(real.gridScale(file.presets["grid-4"].arguments).slice(0, 4), [4, 8, 12, 16]);
  assert.deepEqual(real.durationScale(file.presets["duration-3"].arguments), [100, 200, 400]);
  assert.equal(real.tracking(16, file.presets["inter-dynmetrics"].arguments), -0.011, "Inter at 16 px");
  assert.equal(real.tracking(16, file.presets["cjk-no-tighten"].arguments), 0, "CJK never tightens");
});

test("the audit's type-curve validation accepts exactly the curves tracking and leading compute", () => {
  const { trackingCurveValid, leadingCurveValid } = require("../skill/scripts/interaction-audit.cjs");
  assertProperty(fc.property(fc.record({ a: fc.double(), b: fc.double(), c: fc.double(), floor: fc.option(fc.double(), { nil: undefined }) }), (curve) => {
    assert.equal(trackingCurveValid(curve), real.tracking(16, curve) !== null || (Number.isFinite(curve.a) && curve.b >= 0 && curve.c < 0 && Number.isFinite(curve.b) && Number.isFinite(curve.c) && curve.floor !== Infinity && !Number.isNaN(curve.floor)), JSON.stringify(curve));
  }));
  assertProperty(fc.property(fc.record({ body: fc.record({ size: fc.double({ min: -10, max: 100 }), ratio: fc.double({ min: -1, max: 3 }) }), display: fc.record({ size: fc.double({ min: -10, max: 100 }), ratio: fc.double({ min: -1, max: 3 }) }) }), (curve) => {
    assert.equal(leadingCurveValid(curve), real.leading(16, curve) !== null, JSON.stringify(curve));
  }));
});

test.after(() => {
  if (process.env.SCALE_MODEL_REJECTIONS) console.log(JSON.stringify(rejections, null, 1));
});
