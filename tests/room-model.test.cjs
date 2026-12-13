"use strict";

// Properties of skill/tools/room-model/room-model.cjs and mutants of each function. A property that
// no mutant can fail proves nothing, so every mutant must be rejected by at least one property of its
// function; a mutant that passes them all fails the test and is named. The run is seeded, so which
// property rejects which mutant is stable (the record is the comment above the tests; ROOM_MODEL_REJECTIONS=1 prints the full list).

const assert = require("node:assert/strict");
const test = require("node:test");
const fc = require("fast-check");
const real = require("../skill/tools/room-model/room-model.cjs");

const RUN = { seed: 406, numRuns: 300, verbose: 0 };
const assertProperty = (property) => fc.assert(property, RUN);

// ---------- generators ----------

const anyDouble = fc.double({ noNaN: true, noDefaultInfinity: true });
const signedZero = fc.constantFrom(-0, 0);
// Values one rounding step below a digit-count boundary, where a round-up adds an integer digit:
// 9.995 at two places, 999.96 at none.
const nearBoundary = fc
  .tuple(fc.integer({ min: 1, max: 15 }), fc.integer({ min: 0, max: 6 }), fc.constantFrom("4", "49", "5", "51", "6", "9"), fc.boolean())
  .map(([whole, places, tail, negative]) => Number(`${negative ? "-" : ""}${"9".repeat(whole)}.${"9".repeat(places)}${tail}`));
const value = fc.oneof({ weight: 4, arbitrary: anyDouble }, { weight: 2, arbitrary: nearBoundary }, { weight: 1, arbitrary: signedZero });
const decimals = fc.integer({ min: 0, max: 6 });
const ordered = (a, b) => (a > b || (a === b && Object.is(a, 0) && Object.is(b, -0)) ? [b, a] : [a, b]);
const range = fc.tuple(value, value).map(([a, b]) => ordered(a, b));
const sizes = fc.array(fc.double({ min: 0, max: 1e6, noNaN: true }), { maxLength: 12 });

// ---------- digitRoom oracle: what Intl.NumberFormat prints ----------

function printed(number, places, grouping) {
  const parts = new Intl.NumberFormat("en-US", { minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: grouping, signDisplay: "auto" }).formatToParts(number);
  const count = (type) => parts.filter((part) => part.type === type).reduce((sum, part) => sum + part.value.length, 0);
  return { digits: count("integer") + count("fraction"), minus: count("minusSign"), separators: count("group"), point: count("decimal") };
}
const KEYS = ["digits", "minus", "separators", "point"];


// ---------- paths: generators and oracles ----------

const pathInts = fc.array(fc.integer({ min: -1000, max: 1000 }), { minLength: 2, maxLength: 30 });
const boxPath = fc.array(fc.tuple(fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: -1000, max: 1000 })), { minLength: 2, maxLength: 20 });
const tolerance = fc.integer({ min: 0, max: 20 });
const stepsOf = (list) => list.slice(1).map((value, at) => Math.abs(value - list[at]));
const mirror = (list) => [...list].reverse();
// Slope oracle for easesOut: the curve is sampled, not differentiated by formula. x(t) is solved by
// bisection, the progress y at x = h and x = 1 - h gives the speed at each end.
function bezierProgress([x1, y1, x2, y2], x) {
  const at = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 80; i += 1) {
    const mid = (low + high) / 2;
    if (at(x1, x2, mid) < x) low = mid; else high = mid;
  }
  return at(y1, y2, (low + high) / 2);
}
function sampledSpeeds(curve) {
  const h = 1e-6;
  return { start: bezierProgress(curve, h) / h, end: (1 - bezierProgress(curve, 1 - h)) / h };
}
const mirrorCurve = ([x1, y1, x2, y2]) => [1 - x2, 1 - y2, 1 - x1, 1 - y1];
const writeCurve = (curve) => `cubic-bezier(${curve.join(", ")})`;
const innerX = fc.double({ min: 0.05, max: 0.95, noNaN: true });
const anyY = fc.double({ min: -1, max: 2, noNaN: true });
const curve = fc.tuple(innerX, anyY, innerX, anyY);
// A curve whose two end speeds differ clearly, so the sampled oracle and the formula cannot disagree by rounding.
const clearGap = ({ start, end }) => Math.abs(start - end) > 0.05 * Math.max(1, Math.abs(start), Math.abs(end));

// ---------- boxes: generators and oracles ----------

const span = fc.integer({ min: -40, max: 40 });
const extent = fc.integer({ min: 0, max: 30 });
const boxOf = fc.tuple(span, span, extent, extent).map(([left, top, width, height]) => ({ left, top, right: left + width, bottom: top + height }));
const slack = fc.integer({ min: 0, max: 12 });
const EDGE_NAMES = ["left", "top", "right", "bottom"];
// Moves one edge outwards (a larger box stays a box).
const grown = (b, edge, by) => ({ ...b, [edge]: b[edge] + ((edge === "left" || edge === "top") ? -by : by) });
const areaOf = (b) => (b.right - b.left) * (b.bottom - b.top);
// The overlap counted cell by cell: the unit squares both boxes cover.
function cellsInBoth(a, b) {
  let count = 0;
  for (let x = Math.min(a.left, b.left); x < Math.max(a.right, b.right); x += 1) {
    for (let y = Math.min(a.top, b.top); y < Math.max(a.bottom, b.bottom); y += 1) {
      if (x >= a.left && x < a.right && y >= a.top && y < a.bottom && x >= b.left && x < b.right && y >= b.top && y < b.bottom) count += 1;
    }
  }
  return count;
}
const ladder = fc.array(fc.integer({ min: -50, max: 50 }), { minLength: 1, maxLength: 10 });
const BAD_BOXES = [null, undefined, 3, "box", [], {}, { left: 0, top: 0, right: 1 }, { left: NaN, top: 0, right: 1, bottom: 1 }, { left: 0, top: 0, right: Infinity, bottom: 1 }, { left: "0", top: 0, right: 1, bottom: 1 }, { left: 5, top: 0, right: 1, bottom: 1 }, { left: 0, top: 5, right: 1, bottom: 1 }];
const UNIT = { left: 0, top: 0, right: 10, bottom: 10 };
const UPSIDE_DOWN = { left: 10, top: 0, right: 0, bottom: 10 };

// ---------- rounded ends: generators and oracle ----------

// Hundredths of a pixel, so every part of the range is drawn as often (fc.double favours tiny values).
const pixels = (min, max) => fc.integer({ min: min * 100, max: max * 100 }).map((n) => n / 100);
const half = pixels(1, 200);
const cornerRadius = pixels(0, 400);
// The mean room a rounded end takes, sampled rather than integrated: at height y (0 at the top) a
// corner of radius r puts the edge r - sqrt(r^2 - d^2) in from the box edge, d = r - y above the
// arc's centre, mirrored for the bottom corner. CSS leaves at most the half height of a larger radius.
function sampledLoss(radius, halfHeight, n = 20000) {
  const r = Math.min(radius, halfHeight);
  const height = 2 * halfHeight;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const y = ((i + 0.5) / n) * height;
    const d = Math.max(0, r - Math.min(y, height - y));
    sum += r - Math.sqrt(Math.max(0, r * r - d * d));
  }
  return sum / n;
}
const near = (a, b, scale = 1) => Math.abs(a - b) <= 1e-5 * Math.max(1, scale);
const button = fc.record({
  py: pixels(0, 40),
  px: pixels(0, 60),
  lineHeight: pixels(1, 80),
  cap: fc.integer({ min: 0, max: 100 }).map((n) => n / 100),
  radius: fc.option(cornerRadius, { nil: undefined }),
}).map(({ cap, radius, ...rest }) => ({ ...rest, capHeight: cap * rest.lineHeight, ...(radius === undefined ? {} : { radius }) }));
const halfOf = (b) => b.py + b.lineHeight / 2;
const textBox = fc.record({
  py: pixels(0, 40),
  lineHeight: pixels(1, 80),
  cap: fc.integer({ min: 0, max: 100 }).map((n) => n / 100),
  iconSize: fc.option(pixels(1, 80), { nil: undefined }),
}).map(({ cap, iconSize, ...rest }) => ({ ...rest, capHeight: cap * rest.lineHeight, ...(iconSize === undefined ? {} : { iconSize }) }));
// The box laid out by hand, as the source lays it out: padding py and px, the caps in the middle of
// the first line box, the icon first in the inline direction and the text after the gap.
function laidOut(b, r) {
  const icon = b.iconSize ?? b.lineHeight;
  return {
    textTop: b.py + (b.lineHeight - b.capHeight) / 2,
    textStart: r.px,
    iconTop: b.py + r.iconMarginBlock,
    iconStart: r.px + r.iconMarginInline,
    iconToText: r.iconMarginInline + r.gap,
    iconCentreX: r.px + r.iconMarginInline + icon / 2,
    iconCentreY: b.py + r.iconMarginBlock + icon / 2,
    height: 2 * b.py + b.lineHeight,
    iconOnlyWidth: 2 * r.px + icon + 2 * r.iconMarginInline,
  };
}
// ---------- notch, press and keycap: generators and oracles ----------

// polygon(round r) as CSS Shapes rounds it: at each vertex a circle tangent to both edges, its
// radius cut to tan(angle / 2) times half the shorter edge, so no tangent point passes an edge's middle.
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
const length = (v) => Math.hypot(v[0], v[1]);
const unit = (v) => [v[0] / length(v), v[1] / length(v)];
function roundedVertices(points, r) {
  return points.map((v, i) => {
    const prev = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    const u1 = unit(minus(prev, v));
    const u2 = unit(minus(next, v));
    const angle = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
    const radius = Math.min(r, Math.tan(angle / 2) * Math.min(length(minus(prev, v)), length(minus(next, v))) / 2);
    const bisector = unit([u1[0] + u2[0], u1[1] + u2[1]]);
    const out = radius / Math.sin(angle / 2);
    return { radius, tangent: radius / Math.tan(angle / 2), centre: [v[0] + bisector[0] * out, v[1] + bisector[1] * out] };
  });
}
// The source's card: the notch's four points, then the card's other corners far away.
function notchCard(radius, offset) {
  const c = offset;
  const far = 20 * c + 400;
  const points = [[0, c], [c, 2 * c], [2 * c, c], [c, 0], [far, 0], [far, far], [0, far]];
  return { points, vertices: roundedVertices(points, radius) };
}
const notchInput = fc.record({ check: pixels(1, 64), gap: pixels(0, 16) });
const pressInput = fc.record({ width: pixels(2, 800), height: pixels(2, 800), inset: fc.option(pixels(0.25, 1), { nil: undefined }) })
  .map(({ inset, ...rest }) => (inset === undefined ? rest : { ...rest, inset }));

// Independent of the module: an sRGB colour to OKLCH (Ottosson's forward matrices) and WCAG 2 contrast
// straight from the sRGB channels.
const linear = (u) => (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4);
function toOklch([r8, g8, b8]) {
  const [r, g, b] = [r8, g8, b8].map((v) => linear(v / 255));
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  return { l: Math.min(1, Math.max(0, L)), c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}
function contrasts([r8, g8, b8]) {
  const y = 0.2126 * linear(r8 / 255) + 0.7152 * linear(g8 / 255) + 0.0722 * linear(b8 / 255);
  return { white: 1.05 / (y + 0.05), black: (y + 0.05) / 0.05 };
}
const PEN_FACES = [[0x2f, 0x31, 0x36], [0xef, 0xf2, 0xf8], [0xf7, 0xd2, 0x2a], [0x3f, 0xc1, 0x68], [0xd7, 0x33, 0x37], [0x00, 0x57, 0xa5]];
const rgb = fc.oneof({ weight: 1, arbitrary: fc.constantFrom(...PEN_FACES) }, { weight: 6, arbitrary: fc.tuple(fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 255 })) });
const faceInput = fc.record({
  l: fc.integer({ min: 0, max: 10000 }).map((n) => n / 10000),
  c: fc.integer({ min: 0, max: 370 }).map((n) => n / 1000),
  h: fc.integer({ min: 0, max: 3599 }).map((n) => n / 10),
});
const keySize = pixels(4, 200);
const LIP_SLOPE = 1 + 0.09 * 100;
const DISH_SLOPE = 1 + 0.03 * 100;

const cardRadius = pixels(0.5, 64);
const inset = pixels(0, 200);
const ownRadius = pixels(0, 64);
const radii = (...values) => values.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0);
// The ramp from `start` times the outer radius, reaching 1 after `span` times the outer radius more.
const rampOf = (outer, d, start, span) => Math.min(1, Math.max(0, (d - start * outer) / (span * outer)));

// ---------- properties, by function ----------

const properties = {
  reserve: {
    "is at least every size": (f) => assertProperty(fc.property(sizes, (list) => list.every((size) => f(list) >= size))),
    "is one of the sizes, or 0 for none": (f) => assertProperty(fc.property(sizes, (list) => (list.length ? list.includes(f(list)) : f(list) === 0))),
    "does not depend on the order": (f) => assertProperty(fc.property(sizes, (list) => f(list) === f([...list].reverse()))),
    "never shrinks when a state is added": (f) => assertProperty(fc.property(sizes, fc.double({ min: 0, max: 1e6, noNaN: true }), (list, extra) => f([...list, extra]) >= f(list))),
    "returns 0 outside the domain": (f) => {
      for (const bad of [undefined, null, "3", [NaN], [1, -1], [1, Infinity], [1, "2"]]) assert.equal(f(bad), 0);
    },
  },
  digitRoom: {
    "each endpoint counts exactly what Intl prints": (f) => assertProperty(fc.property(range, decimals, fc.boolean(), ([min, max], places, grouping) => {
      const room = f(min, max, { decimals: places, grouping });
      assert.deepEqual(room.low, printed(min, places, grouping), `low of [${min}, ${max}]`);
      assert.deepEqual(room.high, printed(max, places, grouping), `high of [${min}, ${max}]`);
    })),
    "covers every value of the range, per glyph kind": (f) => assertProperty(fc.property(range, decimals, fc.boolean(), fc.double({ min: 0, max: 1, noNaN: true }), ([min, max], places, grouping, at) => {
      const inside = Math.min(max, Math.max(min, min + (max - min) * at));
      fc.pre(Number.isFinite(inside) && !(Object.is(inside, -0) && !Object.is(min, -0) && !Object.is(max, -0)));
      const room = f(min, max, { decimals: places, grouping });
      const text = printed(inside, places, grouping);
      for (const key of KEYS) assert.ok(text[key] <= Math.max(room.low[key], room.high[key]), `${key} of ${inside} in [${min}, ${max}]`);
    })),
    "counts a minus on the negative end and on an endpoint written -0": (f) => assertProperty(fc.property(fc.double({ min: 1e-3, max: 1e9, noNaN: true }), decimals, (size, places) => {
      assert.equal(f(-size, size, { decimals: places }).low.minus, 1);
      assert.equal(f(-size, size, { decimals: places }).high.minus, 0);
      assert.equal(f(-0, size, { decimals: places }).low.minus, 1);
      assert.equal(f(0, size, { decimals: places }).low.minus, 0);
    })),
    "never narrows when a decimal place is added": (f) => assertProperty(fc.property(fc.double({ min: 0, max: 1e12, noNaN: true }), decimals, (size, places) => {
      const narrow = f(0, size, { decimals: places }).high;
      const wide = f(0, size, { decimals: places + 1 }).high;
      assert.ok(wide.digits >= narrow.digits, "one more place never lessens the digits: a carry into a new integer digit is at most that digit");
      assert.equal(wide.point, 1);
    })),
    "returns zero counts outside the domain": (f) => {
      const zero = { digits: 0, minus: 0, separators: 0, point: 0 };
      for (const args of [[NaN, 1, {}], [1, NaN, {}], [5, 1, {}], [0, 1, { decimals: -1 }], [0, 1, { decimals: 1.5 }], [-Infinity, 1, {}], [0, Infinity, {}]]) {
        assert.deepEqual(f(...args), { low: zero, high: zero }, JSON.stringify(args));
      }
    },
    "pinned: -0 is negative, +0 is not": (f) => {
      assert.equal(f(-0, -0, { decimals: 0 }).low.minus, 1);
      assert.equal(f(0, 5, { decimals: 0 }).low.minus, 0);
      assert.equal(f(-0, 5, { decimals: 0 }).low.minus, 1);
      assert.equal(f(-5, -0, { decimals: 0 }).high.minus, 1);
    },
    "pinned: 999.96 at zero places rounds up to four digits and one separator": (f) => {
      assert.deepEqual(f(0, 999.96, { decimals: 0 }).high, { digits: 4, minus: 0, separators: 1, point: 0 });
      assert.deepEqual(f(0, 999.96, { decimals: 0, grouping: false }).high, { digits: 4, minus: 0, separators: 0, point: 0 });
      assert.deepEqual(f(-999.96, 0, { decimals: 0 }).low, { digits: 4, minus: 1, separators: 1, point: 0 });
      assert.deepEqual(f(0, 9.995, { decimals: 2 }).high, { digits: 4, minus: 0, separators: 0, point: 1 });
    },
  },
  insidePolygon: {
    "contains the centroid of a triangle": (f) => assertProperty(fc.property(triangle, ([a, b, c]) => {
      fc.pre(area(a, b, c) > 4);
      return f({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 }, [a, b, c], 0);
    })),
    "contains its own vertices": (f) => assertProperty(fc.property(triangle, ([a, b, c]) => [a, b, c].every((v) => f(v, [a, b, c])))),
    "excludes points far outside": (f) => assertProperty(fc.property(triangle, fc.integer({ min: 2, max: 50 }), fc.constantFrom([1, 0], [-1, 0], [0, 1], [0, -1]), ([a, b, c], far, [dx, dy]) => {
      const reach = 200 + far;
      const p = { x: (dx ? dx * reach : 0) + 100, y: (dy ? dy * reach : 0) + 100 };
      return !f(p, [a, b, c]);
    })),
    "a step outward from an edge midpoint stays inside within the buffer and leaves beyond it": (f) => assertProperty(fc.property(triangle, fc.integer({ min: 0, max: 2 }), ([a, b, c], edge) => {
      fc.pre(area(a, b, c) > 100);
      const [p, q] = [[a, b], [b, c], [c, a]][edge];
      const third = [c, a, b][edge];
      const length = Math.hypot(q.x - p.x, q.y - p.y);
      let nx = -(q.y - p.y) / length;
      let ny = (q.x - p.x) / length;
      const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      if ((third.x - mid.x) * nx + (third.y - mid.y) * ny > 0) { nx = -nx; ny = -ny; }
      const at = (distance) => ({ x: mid.x + nx * distance, y: mid.y + ny * distance });
      assert.equal(f(at(0.25), [a, b, c]), true, "0.25 px outside, default buffer");
      assert.equal(f(at(0.75), [a, b, c]), false, "0.75 px outside, default buffer");
      assert.equal(f(at(0.75), [a, b, c], 1), true, "0.75 px outside, buffer 1");
      assert.equal(f(at(1.5), [a, b, c], 1), false, "1.5 px outside, buffer 1");
      assert.equal(f(at(0.25), [a, b, c], 0), false, "0.25 px outside, no buffer");
    })),
    "a larger buffer never excludes a point a smaller one included": (f) => assertProperty(fc.property(triangle, point, fc.double({ min: 0, max: 5, noNaN: true }), fc.double({ min: 0, max: 5, noNaN: true }), ([a, b, c], p, x, y) => {
      const [small, large] = x <= y ? [x, y] : [y, x];
      return !f(p, [a, b, c], small) || f(p, [a, b, c], large);
    })),
    "does not change when everything moves together": (f) => assertProperty(fc.property(triangle, point, fc.integer({ min: -500, max: 500 }), fc.integer({ min: -500, max: 500 }), ([a, b, c], p, dx, dy) => {
      const move = (v) => ({ x: v.x + dx, y: v.y + dy });
      return f(p, [a, b, c]) === f(move(p), [a, b, c].map(move));
    })),
    "works for a convex polygon, not only a triangle": (f) => {
      const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
      assert.equal(f({ x: 5, y: 5 }, square, 0), true);
      assert.equal(f({ x: 10.4, y: 5 }, square), true);
      assert.equal(f({ x: 10.6, y: 5 }, square), false);
      assert.equal(f({ x: 5, y: -0.4 }, square), true);
      assert.equal(f({ x: 5, y: -0.6 }, square), false);
    },
    "returns false outside the domain": (f) => {
      const t = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
      for (const args of [[{ x: NaN, y: 1 }, t], [{ x: 1, y: 1 }, [t[0], t[1]]], [{ x: 1, y: 1 }, null], [null, t], [{ x: 1, y: 1 }, [...t, { x: Infinity, y: 0 }]], [{ x: 1, y: 1 }, t, -1], [{ x: 1, y: 1 }, t, NaN]]) {
        assert.equal(f(...args), false, JSON.stringify(args));
      }
    },
  },
  overshoot: {
    "starts at 1 with no damping": (f) => assert.equal(f(0), 1),
    "matches a simulated spring": (f) => assertProperty(fc.property(fc.double({ min: 0.05, max: 0.95, noNaN: true }), (zeta) => {
      assert.ok(Math.abs(f(zeta) - simulatedOvershoot(zeta)) < 2e-3, `zeta ${zeta}: ${f(zeta)} against ${simulatedOvershoot(zeta)}`);
    })),
    "falls as damping rises": (f) => assertProperty(fc.property(fc.double({ min: 0, max: 0.999, noNaN: true }), fc.double({ min: 0, max: 0.999, noNaN: true }), (a, b) => {
      const [low, high] = a <= b ? [a, b] : [b, a];
      return f(low) >= f(high);
    })),
    "is a fraction": (f) => assertProperty(fc.property(fc.double({ min: 0, max: 0.999, noNaN: true }), (zeta) => f(zeta) >= 0 && f(zeta) <= 1)),
    "is 0 at and above critical damping": (f) => assertProperty(fc.property(fc.double({ min: 1, max: 1e6, noNaN: true }), (zeta) => f(zeta) === 0)),
    "returns 0 outside the domain": (f) => {
      for (const bad of [-0.5, NaN, -Infinity, Infinity, undefined, "0.5"]) assert.equal(f(bad), 0, String(bad));
    },
  },
  nestedRadius: {
    "shares the center while the inset is at most half the outer radius": (f) => assertProperty(fc.property(cardRadius, inset, ownRadius, (outer, d, own) => {
      fc.pre(d <= outer / 2);
      assert.ok(near(f(outer, d, own), outer - d, outer));
    })),
    "never falls below half the outer radius, or the control's own radius when that is smaller": (f) => assertProperty(fc.property(cardRadius, inset, ownRadius, (outer, d, own) => {
      assert.ok(f(outer, d, own) >= Math.min(outer / 2, own) - 1e-9);
    })),
    "is the control's own radius from twice the outer radius on": (f) => assertProperty(fc.property(cardRadius, inset, ownRadius, (outer, d, own) => {
      fc.pre(d >= 2 * outer);
      assert.ok(near(f(outer, d, own), own, own));
    })),
    "follows the source's chart when the control's own radius is the card's": (f) => assertProperty(fc.property(cardRadius, inset, (outer, d) => {
      const chart = d <= outer / 2 ? outer - d : d <= 1.25 * outer ? outer / 2 : d <= 2 * outer ? outer / 2 + ((d - 1.25 * outer) / (0.75 * outer)) * (outer / 2) : outer;
      assert.ok(near(f(outer, d, outer), chart, outer), `outer ${outer}, inset ${d}: ${f(outer, d, outer)} against ${chart}`);
    })),
    "moves continuously as the inset changes": (f) => assertProperty(fc.property(cardRadius, inset, ownRadius, pixels(0, 2), (outer, d, own, step) => {
      const slope = Math.max(1, own / (1.5 * outer));
      assert.ok(Math.abs(f(outer, d + step, own) - f(outer, d, own)) <= step * slope + 1e-9);
    })),
    "scales with the surfaces": (f) => assertProperty(fc.property(cardRadius, inset, ownRadius, pixels(0.1, 10), (outer, d, own, k) => {
      assert.ok(near(f(outer * k, d * k, own * k), k * f(outer, d, own), outer * k + own * k));
    })),
    "never goes below the minimum": (f) => assertProperty(fc.property(cardRadius, inset, ownRadius, ownRadius, (outer, d, own, min) => f(outer, d, own, min) >= min)),
    "is the control's own radius in a square card": (f) => assertProperty(fc.property(inset, ownRadius, (d, own) => f(0, d, own) === own)),
    "returns 0 outside the domain": (f) => {
      for (const args of [[NaN, 1, 4], [8, NaN, 4], [8, 1, NaN], [-8, 1, 4], [8, -1, 4], [8, 1, -4], [8, 1, 4, -1], [8, 1, 4, NaN], [Infinity, 1, 4], [8, 1], ["8", 1, 4]]) assert.equal(f(...args), 0, JSON.stringify(args));
    },
  },
  cornerLoss: {
    "matches the sampled mean width the two corners take": (f) => assertProperty(fc.property(cornerRadius, half, (r, h) => {
      assert.ok(near(f(r, h), sampledLoss(r, h), h), `r ${r}, half ${h}: ${f(r, h)} against ${sampledLoss(r, h)}`);
    })),
    "is 0 with square corners and half * (1 - pi / 4) for a round end": (f) => assertProperty(fc.property(half, (h) => {
      assert.equal(f(0, h), 0);
      assert.ok(near(f(h, h), h * (1 - Math.PI / 4), h));
    })),
    "a radius beyond the half height takes what a round end takes": (f) => assertProperty(fc.property(half, pixels(1, 100), (h, k) => {
      assert.ok(near(f(h * k, h), f(h, h), h));
      assert.ok(near(f(999, h), f(h, h), h), "999px");
    })),
    "grows with the radius": (f) => assertProperty(fc.property(cornerRadius, cornerRadius, half, (a, b, h) => {
      const [low, high] = a <= b ? [a, b] : [b, a];
      return f(low, h) <= f(high, h);
    })),
    "scales with the button": (f) => assertProperty(fc.property(cornerRadius, half, pixels(0.1, 10), (r, h, k) => {
      assert.ok(near(f(r * k, h * k), k * f(r, h), h * k));
    })),
    "returns 0 outside the domain": (f) => {
      for (const args of [[NaN, 10], [-4, 10], [4, 0], [4, -10], [4, NaN], [Infinity, 10], [4, Infinity], ["4", 10], [4]]) assert.equal(f(...args), 0, JSON.stringify(args));
    },
  },
  pillInsets: {
    "the mean space beside a label at an end is px": (f) => assertProperty(fc.property(button, (b) => {
      const h = halfOf(b);
      const r = Math.min(b.radius ?? h, h);
      const space = b.px + f(b).labelEdge - sampledLoss(r, h);
      assert.ok(near(space, b.px, h), `${JSON.stringify(b)}: ${space}`);
    })),
    "a 1lh icon at an end sits py from the top, the bottom and the end": (f) => assertProperty(fc.property(button, (b) => {
      const { halfHeight, iconEdge } = f(b);
      assert.ok(near(halfHeight, halfOf(b), halfHeight), "the height is 2 * py + lh");
      assert.ok(near(2 * halfHeight - b.lineHeight - b.py, b.py, halfHeight), "bottom");
      assert.ok(near(b.px + iconEdge, b.py, halfHeight), "end");
    })),
    "on a round end the icon's centre is the arc's centre": (f) => assertProperty(fc.property(button, (b) => {
      const { radius, iconEdge, halfHeight } = f({ ...b, radius: undefined });
      assert.ok(near(b.px + iconEdge + b.lineHeight / 2, radius, halfHeight));
      assert.ok(near(b.py + b.lineHeight / 2, halfHeight, halfHeight));
    })),
    "the gap is py or px less the room above the cap, whichever is larger": (f) => assertProperty(fc.property(button, (b) => {
      const { gap } = f(b);
      assert.ok(gap >= b.py);
      assert.ok(near(gap, Math.max(b.py, b.px - (b.lineHeight - b.capHeight) / 2), b.px));
    })),
    "with no radius, or one beyond the half height, the ends are round": (f) => assertProperty(fc.property(button, pixels(1, 100), (b, k) => {
      const plain = { py: b.py, px: b.px, lineHeight: b.lineHeight, capHeight: b.capHeight };
      const round = f(plain);
      assert.ok(near(round.radius, halfOf(b), halfOf(b)));
      assert.deepEqual(f({ ...plain, radius: halfOf(b) * k }), round);
    })),
    "returns zeros outside the domain": (f) => {
      const ok = { py: 8, px: 16, lineHeight: 20, capHeight: 14 };
      const zeros = { halfHeight: 0, radius: 0, labelEdge: 0, iconEdge: 0, gap: 0 };
      assert.ok(f(ok).halfHeight > 0);
      for (const patch of [{ py: -1 }, { px: NaN }, { lineHeight: 0 }, { lineHeight: -20 }, { capHeight: 21 }, { capHeight: -1 }, { radius: -2 }, { radius: NaN }, { py: Infinity }, { lineHeight: "20" }]) {
        assert.deepEqual(f({ ...ok, ...patch }), zeros, JSON.stringify(patch));
      }
      for (const bad of [undefined, null, 3, "pill", []]) assert.deepEqual(f(bad), zeros, String(bad));
    },
  },
  boxInsets: {
    "the space seen around one line of text is the same on every side": (f) => assertProperty(fc.property(textBox, (b) => {
      const at = laidOut(b, f(b));
      assert.ok(near(at.textStart, at.textTop, at.height), `${JSON.stringify(b)}: side ${at.textStart}, top ${at.textTop}`);
    })),
    "an icon has the same space above it, before it and before the text": (f) => assertProperty(fc.property(textBox, (b) => {
      const at = laidOut(b, f(b));
      assert.ok(near(at.iconStart, at.iconTop, at.height), "before the icon");
      assert.ok(near(at.iconToText, at.iconTop, at.height), "between the icon and the text");
    })),
    "icons of any size share one centre, on the first line": (f) => assertProperty(fc.property(textBox, pixels(1, 80), (b, other) => {
      const a = laidOut(b, f(b));
      const c = laidOut({ ...b, iconSize: other }, f({ ...b, iconSize: other }));
      assert.ok(near(a.iconCentreX, c.iconCentreX, a.height), "the same vertical line");
      assert.ok(near(a.iconCentreY, b.py + b.lineHeight / 2, a.height), "the middle of the first line");
    })),
    "a box with only an icon is square": (f) => assertProperty(fc.property(textBox, (b) => {
      const at = laidOut(b, f(b));
      assert.ok(near(at.iconOnlyWidth, at.height, at.height));
    })),
    "a 1lh icon sits py from the top, the start and the text, as pillInsets has it": (f) => assertProperty(fc.property(textBox, (b) => {
      const plain = { py: b.py, lineHeight: b.lineHeight, capHeight: b.capHeight };
      const r = f(plain);
      const at = laidOut(plain, r);
      for (const [name, value] of [["top", at.iconTop], ["start", at.iconStart], ["text", at.iconToText]]) assert.ok(near(value, b.py, at.height), name);
      const pill = real.pillInsets({ ...plain, px: r.px });
      assert.ok(near(pill.iconEdge, r.iconMarginInline, at.height), "pillInsets' icon edge");
      assert.ok(near(pill.gap, r.iconMarginInline + r.gap, at.height), "pillInsets' gap");
    })),
    "returns zeros outside the domain": (f) => {
      const ok = { py: 8, lineHeight: 24, capHeight: 11.5 };
      const zeros = { px: 0, gap: 0, iconMarginBlock: 0, iconMarginInline: 0 };
      assert.ok(f(ok).px > 0);
      for (const patch of [{ py: -1 }, { py: NaN }, { lineHeight: 0 }, { lineHeight: -24 }, { capHeight: 25 }, { capHeight: -1 }, { iconSize: 0 }, { iconSize: -4 }, { iconSize: NaN }, { lineHeight: "24" }, { py: Infinity }]) {
        assert.deepEqual(f({ ...ok, ...patch }), zeros, JSON.stringify(patch));
      }
      for (const bad of [undefined, null, 3, "box", []]) assert.deepEqual(f(bad), zeros, String(bad));
    },
  },
  checkNotch: {
    "the cut is gap from the check all the way round": (f) => assertProperty(fc.property(notchInput, (n) => {
      const { radius, offset } = f(n);
      const { vertices } = notchCard(radius, offset);
      for (const at of [1, 2]) {
        const v = vertices[at];
        assert.ok(near(v.radius, radius, radius), `vertex ${at} rounded to ${v.radius}, not ${radius}`);
        assert.ok(near(v.centre[0], offset, offset) && near(v.centre[1], offset, offset), `vertex ${at} centred at ${v.centre}, the check at ${offset}`);
        assert.ok(near(v.radius - n.check / 2, n.gap, radius), "the gap");
      }
    })),
    "the cut is one smooth curve from edge to edge": (f) => assertProperty(fc.property(notchInput, (n) => {
      const { radius, offset } = f(n);
      const { points, vertices } = notchCard(radius, offset);
      for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) {
        const edge = length(minus(points[b], points[a]));
        assert.ok(near(vertices[a].tangent + vertices[b].tangent, edge, edge), `no straight piece between vertices ${a} and ${b}`);
      }
    })),
    "scales with the check and the gap": (f) => assertProperty(fc.property(notchInput, fc.integer({ min: 1, max: 8 }), (n, k) => {
      const one = f(n);
      const many = f({ check: n.check * k, gap: n.gap * k });
      assert.ok(near(many.radius, one.radius * k, many.radius) && near(many.offset, one.offset * k, many.offset));
    })),
    "returns zeros outside the domain": (f) => {
      const ok = { check: 16, gap: 3 };
      assert.ok(f(ok).radius > 0);
      for (const patch of [{ check: 0 }, { check: -4 }, { check: NaN }, { gap: -1 }, { gap: Infinity }, { check: "16" }]) {
        assert.deepEqual(f({ ...ok, ...patch }), { radius: 0, offset: 0 }, JSON.stringify(patch));
      }
      for (const bad of [undefined, null, 3, "notch", []]) assert.deepEqual(f(bad), { radius: 0, offset: 0 }, String(bad));
    },
  },
  pressScale: {
    "each axis comes in by the inset, whatever the size": (f) => assertProperty(fc.property(pressInput, (p) => {
      fc.pre(p.width > (p.inset ?? 1) && p.height > (p.inset ?? 1));
      const r = f(p);
      const inset = p.inset ?? 1;
      assert.ok(near(p.width * r.scaleX, p.width - inset, p.width), `width ${p.width * r.scaleX}`);
      assert.ok(near(p.height * r.scaleY, p.height - inset, p.height), `height ${p.height * r.scaleY}`);
    })),
    "the inset is 1px unless given": (f) => assertProperty(fc.property(pressInput, (p) => {
      const { inset, ...plain } = p;
      fc.pre(plain.width > 1 && plain.height > 1);
      assert.deepEqual(f(plain), f({ ...plain, inset: 1 }));
    })),
    "returns no scaling outside the domain": (f) => {
      const ok = { width: 120, height: 32 };
      const none = { scaleX: 1, scaleY: 1 };
      assert.ok(f(ok).scaleX < 1);
      for (const patch of [{ width: 0 }, { height: -3 }, { width: 1 }, { height: 0.5, inset: 1 }, { inset: 0 }, { inset: -1 }, { inset: NaN }, { width: Infinity }, { width: "120" }]) {
        assert.deepEqual(f({ ...ok, ...patch }), none, JSON.stringify(patch));
      }
      for (const bad of [undefined, null, 3, "press", []]) assert.deepEqual(f(bad), none, String(bad));
    },
  },
  keycap: {
    "the lip is darker and the dish lighter by the source's steps": (f) => assertProperty(fc.property(faceInput, keySize, (face, fontSize) => {
      const r = f({ face, fontSize });
      const steps = face.l <= 0.65 ? { lip: 0.08, dish: 0.08 } : face.l >= 0.66 ? { lip: 0.17, dish: 0.05 } : null;
      if (steps) {
        assert.ok(near(r.lip.l, Math.max(0, face.l - steps.lip)), `lip ${r.lip.l} at l ${face.l}`);
        assert.ok(near(r.dish.l, Math.min(1, face.l + steps.dish)), `dish ${r.dish.l} at l ${face.l}`);
      } else {
        assert.ok(r.lip.l <= face.l - 0.08 + 1e-9 && r.lip.l >= face.l - 0.17 - 1e-9, `lip ${r.lip.l} on the ramp`);
        assert.ok(r.dish.l <= face.l + 0.08 + 1e-9 && r.dish.l >= face.l + 0.05 - 1e-9, `dish ${r.dish.l} on the ramp`);
      }
    })),
    "lip, face and dish keep the face's chroma and hue and stay in order inside 0 to 1": (f) => assertProperty(fc.property(faceInput, keySize, (face, fontSize) => {
      const r = f({ face, fontSize });
      for (const part of [r.lip, r.dish]) assert.ok(part.c === face.c && part.h === face.h, "chroma and hue");
      assert.ok(r.lip.l >= 0 && r.lip.l <= face.l && face.l <= r.dish.l && r.dish.l <= 1, `${r.lip.l} ${face.l} ${r.dish.l}`);
    })),
    "lip and dish change continuously with the face, across the ramp too": (f) => assertProperty(fc.property(faceInput, fc.integer({ min: 6480, max: 6600 }), keySize, (face, ramp, fontSize) => {
      for (const [a, b] of [[face.l, Math.min(1, face.l + 0.0001)], [ramp / 10000, ramp / 10000 + 0.002]]) {
        const x = f({ face: { ...face, l: a }, fontSize });
        const y = f({ face: { ...face, l: b }, fontSize });
        assert.ok(Math.abs(x.lip.l - y.lip.l) <= LIP_SLOPE * (b - a) + 1e-9, `lip jumps between ${a} and ${b}`);
        assert.ok(Math.abs(x.dish.l - y.dish.l) <= DISH_SLOPE * (b - a) + 1e-9, `dish jumps between ${a} and ${b}`);
      }
    })),
    "the text is the one of white and black with more contrast against the face": (f) => assertProperty(fc.property(rgb, keySize, (colour, fontSize) => {
      const { white, black } = contrasts(colour);
      fc.pre(Math.abs(white - black) > 0.05);
      const r = f({ face: toOklch(colour), fontSize });
      assert.equal(r.text, black > white ? "black" : "white", `rgb(${colour}): white ${white.toFixed(2)}, black ${black.toFixed(2)}`);
      assert.ok(Math.max(white, black) >= Math.sqrt(21) - 1e-9);
    })),
    "the fallback text is white on a dark face and black on a light one": (f) => assertProperty(fc.property(faceInput, keySize, (face, fontSize) => {
      const r = f({ face, fontSize });
      assert.equal(r.fallbackText.c, 0);
      if (face.l <= 0.65) assert.ok(near(r.fallbackText.l, 1));
      if (face.l >= 0.66) assert.ok(near(r.fallbackText.l, 0));
    })),
    "edge and corners follow the text size, the edge never under 1px": (f) => assertProperty(fc.property(faceInput, keySize, fc.integer({ min: 2, max: 6 }), (face, fontSize, k) => {
      const one = f({ face, fontSize });
      const big = f({ face, fontSize: fontSize * k });
      assert.ok(one.edge >= 1 && near(one.edge, Math.max(1, 0.2 * fontSize), fontSize));
      if (fontSize >= 5) assert.ok(near(big.edge, k * one.edge, big.edge), "the edge scales above 5px");
      big.radius.forEach((value, at) => assert.ok(near(value, k * one.radius[at], value), `corner ${at}`));
      assert.ok(near(one.radius[0], one.radius[1], fontSize) && near(one.radius[2], one.radius[3], fontSize) && one.radius[2] > one.radius[0], "top corners tighter than the bottom ones");
      assert.ok(near(one.radius[2] / fontSize, 0.4, 1) && near(one.radius[0] / fontSize, 0.27, 1), "0.27em and 0.4em");
    })),
    "returns null outside the domain": (f) => {
      const ok = { face: { l: 0.3, c: 0.02, h: 260 }, fontSize: 14 };
      assert.ok(f(ok));
      for (const patch of [{ face: { l: 1.2, c: 0, h: 0 } }, { face: { l: -0.1, c: 0, h: 0 } }, { face: { l: 0.5, c: -0.1, h: 0 } }, { face: { l: 0.5, c: 0, h: NaN } }, { face: null }, { fontSize: 0 }, { fontSize: -14 }, { fontSize: "14" }]) {
        assert.equal(f({ ...ok, ...patch }), null, JSON.stringify(patch));
      }
      for (const bad of [undefined, null, 3, "kbd", []]) assert.equal(f(bad), null, String(bad));
    },
  },
  stepContinuity: {
    "is the largest absolute difference between neighbouring samples": (f) => assertProperty(fc.property(pathInts, fc.integer({ min: 0, max: 3000 }), (list, limit) => {
      const steps = stepsOf(list);
      const largest = Math.max(...steps);
      const result = f(list, limit);
      assert.equal(result.step, largest);
      assert.equal(result.ok, largest <= limit);
    })),
    "names the later sample of the largest step, the first one on a tie": (f) => assertProperty(fc.property(pathInts, (list) => {
      const steps = stepsOf(list);
      assert.equal(f(list, 0).index, steps.indexOf(Math.max(...steps)) + 1);
    })),
    "a path with one step above the limit does not pass and names that step": (f) => assertProperty(fc.property(fc.integer({ min: 2, max: 25 }), fc.integer({ min: 1, max: 24 }), fc.integer({ min: 1, max: 100 }), fc.boolean(), (length, jumpAt, limit, down) => {
      fc.pre(jumpAt < length);
      const list = Array.from({ length }, (_, at) => (at < jumpAt ? 0 : (down ? -1 : 1) * (limit + 1)));
      const result = f(list, limit);
      assert.deepEqual([result.ok, result.step, result.index], [false, limit + 1, jumpAt]);
    })),
    "passes exactly at the limit and fails just under the largest step": (f) => assertProperty(fc.property(pathInts, (list) => {
      const largest = Math.max(...stepsOf(list));
      assert.equal(f(list, largest).ok, true);
      if (largest > 0) assert.equal(f(list, largest - 1).ok, false);
    })),
    "does not change when every sample moves by the same amount": (f) => assertProperty(fc.property(pathInts, fc.integer({ min: -500, max: 500 }), fc.integer({ min: 0, max: 3000 }), (list, by, limit) => {
      assert.deepEqual(f(list.map((value) => value + by), limit), f(list, limit));
    })),
    "does not change its largest step when the path is run backwards": (f) => assertProperty(fc.property(pathInts, fc.integer({ min: 0, max: 3000 }), (list, limit) => {
      const forward = f(list, limit);
      const backward = f(mirror(list), limit);
      assert.equal(backward.step, forward.step);
      assert.equal(backward.ok, forward.ok);
    })),
    "pinned: equal steps name the first of them, a limit of 28 passes 28 and fails 27": (f) => {
      assert.deepEqual(f([0, 5, 10, 15], 5), { ok: true, step: 5, index: 1 });
      assert.deepEqual(f([0, 10, 12, 40, 41], 28), { ok: true, step: 28, index: 3 });
      assert.deepEqual(f([0, 10, 12, 40, 41], 27), { ok: false, step: 28, index: 3 });
      assert.deepEqual(f([[0, 0], [3, 4]], 3), { ok: false, step: 4, index: 1 });
    },
    "a sample of several numbers steps by its largest coordinate difference": (f) => assertProperty(fc.property(boxPath, (list) => {
      const steps = list.slice(1).map((box, at) => Math.max(...box.map((value, i) => Math.abs(value - list[at][i]))));
      const result = f(list, 0);
      assert.equal(result.step, Math.max(...steps));
      assert.equal(result.index, steps.indexOf(Math.max(...steps)) + 1);
    })),
    "returns a path that does not pass, with no step, outside the domain": (f) => {
      for (const args of [[[], 1], [[5], 1], [[1, NaN], 1], [[1, Infinity], 1], [[1, "2"], 1], [[[1, 2], [3]], 1], [[[1, 2], 3], 1], [[1, 2], -1], [[1, 2], NaN], [[1, 2], Infinity], [[1, 2], "1"], [null, 1], [undefined, 1], [{ length: 2 }, 1]]) {
        assert.deepEqual(f(...args), { ok: false, step: 0, index: -1 }, JSON.stringify(args));
      }
    },
  },
  endShift: {
    "is after minus before": (f) => assertProperty(fc.property(fc.integer({ min: -10000, max: 10000 }), fc.integer({ min: -10000, max: 10000 }), (before, after) => f(before, after) === after - before)),
    "changes sign when the two are swapped": (f) => assertProperty(fc.property(fc.integer({ min: -10000, max: 10000 }), fc.integer({ min: -10000, max: 10000 }), (a, b) => f(a, b) === -f(b, a))),
    "adds along a chain": (f) => assertProperty(fc.property(fc.integer({ min: -10000, max: 10000 }), fc.integer({ min: -10000, max: 10000 }), fc.integer({ min: -10000, max: 10000 }), (a, b, c) => f(a, b) + f(b, c) === f(a, c))),
    "is 0 when nothing moved, and keeps a fraction": (f) => {
      assert.equal(f(12.5, 12.5), 0);
      assert.equal(f(100, 180.25), 80.25);
      assert.equal(f(180, 100), -80);
    },
    "returns 0 outside the domain": (f) => {
      for (const args of [[NaN, 1], [1, NaN], [Infinity, 1], [1, -Infinity], ["1", 2], [1, null], [undefined, undefined], [[1], [2]]]) assert.equal(f(...args), 0, JSON.stringify(args));
    },
  },
  retraces: {
    "is true for a path against its mirror, with no tolerance": (f) => assertProperty(fc.property(pathInts, (list) => f(list, mirror(list), 0))),
    "is true for boxes against their mirror": (f) => assertProperty(fc.property(boxPath, (list) => f(list, mirror(list), 0))),
    "a path against itself retraces only when it reads the same both ways": (f) => assertProperty(fc.property(pathInts, tolerance, (list, within) => {
      const palindrome = list.every((value, at) => Math.abs(value - list[list.length - 1 - at]) <= within);
      assert.equal(f(list, list, within), palindrome);
    })),
    "stays true while every sample moves by no more than the tolerance": (f) => assertProperty(fc.property(pathInts, fc.integer({ min: 1, max: 20 }), fc.infiniteStream(fc.integer({ min: -20, max: 20 })), (list, within, noise) => {
      const nudged = mirror(list).map((value) => value + Math.max(-within, Math.min(within, noise.next().value)));
      assert.equal(f(list, nudged, within), true);
    })),
    "turns false once one sample is further than the tolerance": (f) => assertProperty(fc.property(pathInts, tolerance, fc.nat(), fc.boolean(), (list, within, pick, up) => {
      const back = mirror(list);
      back[pick % back.length] += (up ? 1 : -1) * (within + 1);
      assert.equal(f(list, back, within), false);
    })),
    "is false for paths of different length": (f) => assertProperty(fc.property(pathInts, tolerance, (list, within) => f(list, [...mirror(list), 0], within) === false && f(list, mirror(list).slice(1), within) === false)),
    "does not depend on which path is called the forward one": (f) => assertProperty(fc.property(pathInts, pathInts, tolerance, (a, b, within) => f(a, b, within) === f(b, a, within))),
    "a larger tolerance never rejects what a smaller one accepted": (f) => assertProperty(fc.property(pathInts, pathInts, tolerance, tolerance, (a, b, x, y) => {
      const [small, large] = x <= y ? [x, y] : [y, x];
      return !f(a, b, small) || f(a, b, large);
    })),
    "a box differing in one coordinate beyond the tolerance does not retrace": (f) => assertProperty(fc.property(boxPath, tolerance, fc.nat(), fc.integer({ min: 0, max: 3 }), (list, within, pick, coordinate) => {
      const back = mirror(list).map((box) => [...box]);
      back[pick % back.length][coordinate] += within + 1;
      assert.equal(f(list, back, within), false);
    })),
    "returns false outside the domain": (f) => {
      for (const args of [[[], [], 0], [[1, NaN], [1, 2], 0], [[1, 2], [2, 1], -1], [[1, 2], [2, 1], NaN], [[1, 2], [2, 1]], [null, [1], 0], [[1, 2], "21", 0], [[[1, 2], [3, 4]], [[3], [1]], 0], [[[1, 2], [3, 4]], [3, 4, 1, 2], 0], [[1, 2], [[2, 1]], 0], [[1, 2, 3], [2, 1], 0], [[1, 2], [3, 2, 1], 0]]) {
        assert.equal(f(...args), false, JSON.stringify(args));
      }
    },
  },
  easesOut: {
    "pinned: the keyword table": (f) => {
      for (const [keyword, answer] of Object.entries({ linear: false, ease: true, "ease-in": false, "ease-out": true, "ease-in-out": false, "step-start": false, "step-end": false })) assert.equal(f(keyword), answer, keyword);
    },
    "pinned: common authored curves": (f) => {
      for (const [text, answer] of Object.entries({
        "cubic-bezier(0.16, 1, 0.3, 1)": true, "cubic-bezier(0.23, 1, 0.32, 1)": true, "cubic-bezier(0, 0, 0.2, 1)": true, "cubic-bezier(0.4, 0, 1, 1)": false,
        "cubic-bezier(0.4, 0, 0.2, 1)": false, "cubic-bezier(0.2, 0, 0, 1)": false, "cubic-bezier(0.3, 0.1, 0.7, 0.9)": false, "cubic-bezier(0, 1, 1, 0)": false, "cubic-bezier(0, 0.5, 1, 1)": true,
      })) assert.equal(f(text), answer, text);
    },
    "agrees with the sampled speeds at both ends for any curve whose ends clearly differ": (f) => assertProperty(fc.property(curve, (points) => {
      const speeds = sampledSpeeds(points);
      fc.pre(clearGap(speeds));
      assert.equal(f(writeCurve(points)), speeds.start > speeds.end, `${writeCurve(points)}: start ${speeds.start}, end ${speeds.end}`);
    })),
    "the mirrored curve answers the opposite when the ends clearly differ": (f) => assertProperty(fc.property(curve, (points) => {
      fc.pre(clearGap(sampledSpeeds(points)));
      assert.notEqual(f(writeCurve(points)), f(writeCurve(mirrorCurve(points))));
    })),
    "a curve with equal end speeds, linear in any spelling, is false": (f) => assertProperty(fc.property(innerX, innerX, (a, b) => {
      assert.equal(f(`cubic-bezier(${a}, ${a}, ${b}, ${b})`), false);
    })),
    "reads case and spacing": (f) => {
      assert.equal(f("  EASE-OUT "), true);
      assert.equal(f("Cubic-Bezier( 0.16 ,1,  0.3 , 1 )"), true);
      assert.equal(f("cubic-bezier(.16,1,.3,1)"), true);
      assert.equal(f("cubic-bezier(1.6e-1, 1, 3e-1, 1)"), true);
    },
    "returns false outside the domain": (f) => {
      for (const bad of ["", "ease-out-back", "steps(4, end)", "linear(0, 0.5, 1)", "cubic-bezier(0, 0, 1)", "cubic-bezier(0, 0, 1, 1, 1)", "cubic-bezier(1.2, 0, 0, 1)", "cubic-bezier(1.2, 1, 0, 1)", "cubic-bezier(0, 1, 1.5, 1)", "cubic-bezier(0, 0, -0.1, 1)", "cubic-bezier(a, 0, 0, 1)", "cubic-bezier(0, 1, 0.3, 1) 2", null, undefined, 3, ["ease-out"], { x: 1 }]) assert.equal(f(bad), false, String(bad));
    },
  },
  rectsEqual: {
    "a box equals itself, with no tolerance": (f) => assertProperty(fc.property(boxOf, (b) => f(b, { ...b }, 0) === true)),
    "does not depend on which box is called first": (f) => assertProperty(fc.property(boxOf, boxOf, slack, (a, b, tol) => f(a, b, tol) === f(b, a, tol))),
    "agrees with the edge by edge comparison": (f) => assertProperty(fc.property(boxOf, boxOf, slack, (a, b, tol) => f(a, b, tol) === EDGE_NAMES.every((edge) => Math.abs(a[edge] - b[edge]) <= tol))),
    "stays true while every edge moves by no more than the tolerance": (f) => assertProperty(fc.property(boxOf, slack, fc.nat(), (b, tol, pick) => {
      const moved = grown(b, EDGE_NAMES[pick % 4], tol);
      assert.equal(f(b, moved, tol), true);
    })),
    "turns false once one edge, whichever it is, moves further than the tolerance": (f) => assertProperty(fc.property(boxOf, slack, fc.integer({ min: 0, max: 3 }), (b, tol, which) => {
      assert.equal(f(b, grown(b, EDGE_NAMES[which], tol + 1), tol), false);
      assert.equal(f(grown(b, EDGE_NAMES[which], tol + 1), b, tol), false);
    })),
    "a box of the same size in another place is not equal": (f) => assertProperty(fc.property(boxOf, fc.integer({ min: 1, max: 20 }), fc.boolean(), (b, by, sideways) => {
      const moved = sideways ? { ...b, left: b.left + by, right: b.right + by } : { ...b, top: b.top + by, bottom: b.bottom + by };
      assert.equal(f(b, moved, by - 1), false);
      assert.equal(f(b, moved, by), true);
    })),
    "a larger tolerance never rejects what a smaller one accepted": (f) => assertProperty(fc.property(boxOf, boxOf, slack, slack, (a, b, x, y) => {
      const [small, large] = x <= y ? [x, y] : [y, x];
      return !f(a, b, small) || f(a, b, large);
    })),
    "returns false outside the domain": (f) => {
      for (const bad of BAD_BOXES) {
        assert.equal(f(bad, UNIT, 1), false, JSON.stringify(bad));
        assert.equal(f(UNIT, bad, 1), false, JSON.stringify(bad));
      }
      for (const tol of [-1, NaN, Infinity, "1", null, undefined]) assert.equal(f(UNIT, UNIT, tol), false, String(tol));
      assert.equal(f(UPSIDE_DOWN, UNIT, 10), false, "an upside down box is not a box, even when its edges are close");
    },
  },
  overlapArea: {
    "is the number of unit cells both boxes cover": (f) => assertProperty(fc.property(boxOf, boxOf, (a, b) => f(a, b) === cellsInBoth(a, b))),
    "does not depend on which box is called first": (f) => assertProperty(fc.property(boxOf, boxOf, (a, b) => f(a, b) === f(b, a))),
    "a box overlaps itself by its own area": (f) => assertProperty(fc.property(boxOf, (b) => f(b, { ...b }) === areaOf(b))),
    "is 0 for boxes apart in x, apart in y, or apart in both": (f) => assertProperty(fc.property(boxOf, fc.integer({ min: 0, max: 20 }), fc.integer({ min: 0, max: 20 }), fc.constantFrom("x", "y", "both"), (a, gapX, gapY, where) => {
      const dx = a.right - a.left + gapX;
      const dy = a.bottom - a.top + gapY;
      const b = where === "x" ? { ...a, left: a.left + dx, right: a.right + dx } : where === "y" ? { ...a, top: a.top + dy, bottom: a.bottom + dy } : { left: a.left + dx, right: a.right + dx, top: a.top + dy, bottom: a.bottom + dy };
      assert.equal(f(a, b), 0);
      assert.equal(f(b, a), 0);
    })),
    "boxes that only share an edge or a corner do not overlap": (f) => {
      assert.equal(f(UNIT, { left: 10, top: 0, right: 20, bottom: 10 }), 0);
      assert.equal(f(UNIT, { left: 0, top: 10, right: 10, bottom: 20 }), 0);
      assert.equal(f(UNIT, { left: 10, top: 10, right: 20, bottom: 20 }), 0);
    },
    "a box inside another overlaps by its own area": (f) => assertProperty(fc.property(boxOf, fc.integer({ min: 0, max: 10 }), fc.integer({ min: 0, max: 10 }), (outer, a, b) => {
      const inner = { left: outer.left + Math.min(a, outer.right - outer.left), top: outer.top + Math.min(b, outer.bottom - outer.top), right: outer.right, bottom: outer.bottom };
      assert.equal(f(outer, inner), areaOf(inner));
    })),
    "is never more than the smaller box": (f) => assertProperty(fc.property(boxOf, boxOf, (a, b) => f(a, b) <= Math.min(areaOf(a), areaOf(b)))),
    "pinned: the unit box and a box offset by 4 and 6": (f) => {
      assert.equal(f(UNIT, { left: 4, top: 6, right: 14, bottom: 16 }), 24);
      assert.equal(f(UNIT, { left: -4, top: -6, right: 6, bottom: 4 }), 24);
      assert.equal(f({ left: 0, top: 0, right: 30, bottom: 2 }, { left: 5, top: -10, right: 7, bottom: 10 }), 4);
    },
    "returns 0 outside the domain": (f) => {
      for (const bad of BAD_BOXES) {
        assert.equal(f(bad, UNIT), 0, JSON.stringify(bad));
        assert.equal(f(UNIT, bad), 0, JSON.stringify(bad));
      }
    },
  },
  containsRect: {
    "a box contains itself, with no tolerance": (f) => assertProperty(fc.property(boxOf, (b) => f(b, { ...b }, 0) === true)),
    "agrees with the edge by edge comparison": (f) => assertProperty(fc.property(boxOf, boxOf, slack, (outer, inner, tol) => {
      const expected = inner.left >= outer.left - tol && inner.top >= outer.top - tol && inner.right <= outer.right + tol && inner.bottom <= outer.bottom + tol;
      assert.equal(f(outer, inner, tol), expected);
    })),
    "two boxes that contain each other with no tolerance are the same box": (f) => assertProperty(fc.property(boxOf, boxOf, (a, b) => {
      assert.equal(f(a, b, 0) && f(b, a, 0), EDGE_NAMES.every((edge) => a[edge] === b[edge]));
    })),
    "a box shrunk on every side is contained, and not the other way round when it is smaller": (f) => assertProperty(fc.property(boxOf, fc.integer({ min: 1, max: 10 }), (b, by) => {
      fc.pre(b.right - b.left >= 2 * by && b.bottom - b.top >= 2 * by);
      const inner = { left: b.left + by, top: b.top + by, right: b.right - by, bottom: b.bottom - by };
      assert.equal(f(b, inner, 0), true);
      assert.equal(f(inner, b, 0), false);
    })),
    "stays true while every edge sticks out by no more than the tolerance": (f) => assertProperty(fc.property(boxOf, slack, fc.nat(), (b, tol, pick) => {
      assert.equal(f(b, grown(b, EDGE_NAMES[pick % 4], tol), tol), true);
    })),
    "turns false once one edge, whichever it is, sticks out by more than the tolerance": (f) => assertProperty(fc.property(boxOf, slack, fc.integer({ min: 0, max: 3 }), (b, tol, which) => {
      assert.equal(f(b, grown(b, EDGE_NAMES[which], tol + 1), tol), false);
    })),
    "a box that only overlaps is not contained": (f) => assertProperty(fc.property(boxOf, fc.integer({ min: 1, max: 10 }), (b, by) => {
      assert.equal(f(b, { ...b, right: b.right + by, left: b.left + by }, 0), false);
    })),
    "a larger tolerance never rejects what a smaller one accepted": (f) => assertProperty(fc.property(boxOf, boxOf, slack, slack, (a, b, x, y) => {
      const [small, large] = x <= y ? [x, y] : [y, x];
      return !f(a, b, small) || f(a, b, large);
    })),
    "returns false outside the domain": (f) => {
      for (const bad of BAD_BOXES) {
        assert.equal(f(bad, UNIT, 1), false, JSON.stringify(bad));
        assert.equal(f(UNIT, bad, 1), false, JSON.stringify(bad));
      }
      for (const tol of [-1, NaN, Infinity, "1", null, undefined]) assert.equal(f(UNIT, UNIT, tol), false, String(tol));
    },
  },
  orderedNonDecreasing: {
    "agrees with sorting when no tolerance is allowed": (f) => assertProperty(fc.property(ladder, (list) => {
      const sorted = [...list].sort((a, b) => a - b);
      assert.equal(f(list, 0), list.every((value, at) => value === sorted[at]));
    })),
    "a sorted list is ordered whatever the tolerance": (f) => assertProperty(fc.property(ladder, slack, (list, tol) => f([...list].sort((a, b) => a - b), tol) === true)),
    "a list of one value is ordered": (f) => assertProperty(fc.property(fc.integer({ min: -1000, max: 1000 }), slack, (value, tol) => f([value], tol) === true)),
    "a strictly falling list of two or more is not": (f) => assertProperty(fc.property(fc.uniqueArray(fc.integer({ min: -50, max: 50 }), { minLength: 2, maxLength: 10 }), (list) => {
      assert.equal(f([...list].sort((a, b) => b - a), 0), false);
    })),
    "a drop of exactly the tolerance is allowed and one more is not": (f) => assertProperty(fc.property(fc.integer({ min: -50, max: 50 }), slack, (top, tol) => {
      assert.equal(f([top - 10, top, top - tol], tol), true);
      assert.equal(f([top - 10, top, top - tol - 1], tol), false);
    })),
    "small drops do not add up to a forgiven one: each value is held to the largest before it": (f) => assertProperty(fc.property(fc.integer({ min: -50, max: 50 }), fc.integer({ min: 1, max: 12 }), (top, tol) => {
      assert.equal(f([top, top - tol, top - 2 * tol], tol), false);
      assert.equal(f([top, top - tol, top - tol], tol), true);
    })),
    "appending a value no smaller than the largest keeps a list ordered": (f) => assertProperty(fc.property(ladder, slack, fc.nat(30), (list, tol, more) => {
      fc.pre(f(list, tol));
      assert.equal(f([...list, Math.max(...list) + more], tol), true);
    })),
    "a larger tolerance never rejects what a smaller one accepted": (f) => assertProperty(fc.property(ladder, slack, slack, (list, x, y) => {
      const [small, large] = x <= y ? [x, y] : [y, x];
      return !f(list, small) || f(list, large);
    })),
    "pinned: the comfortable density that is tighter than the compact one": (f) => {
      assert.equal(f([32, 40, 48], 0.5), true);
      assert.equal(f([40, 40, 48], 0.5), true);
      assert.equal(f([32, 48, 40], 0.5), false);
      assert.equal(f([32, 31.6, 40], 0.5), true);
      assert.equal(f([32, 31.4, 40], 0.5), false);
    },
    "returns false outside the domain": (f) => {
      for (const list of [[], [1, NaN], [NaN], [1, Infinity], [-Infinity, 1], ["1", 2], [1, null], [1, undefined], null, undefined, 3, "123", { length: 2, 0: 1, 1: 2 }]) assert.equal(f(list, 0), false, JSON.stringify(list));
      for (const tol of [-1, NaN, Infinity, "1", null, undefined]) assert.equal(f([1, 2], tol), false, String(tol));
    },
  },
};

const radius = fc.double({ min: 0, max: 1000, noNaN: true });
const point = fc.record({ x: fc.integer({ min: -50, max: 250 }), y: fc.integer({ min: -50, max: 250 }) });
const triangle = fc.tuple(point, point, point);
const area = (a, b, c) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;

// Peak of the step response of x'' + 2*zeta*x' + x = 1 from rest (RK4), minus 1.
function simulatedOvershoot(zeta) {
  const step = 0.002;
  const derivative = ([x, v]) => [v, 1 - 2 * zeta * v - x];
  const add = (s, d, h) => [s[0] + d[0] * h, s[1] + d[1] * h];
  let state = [0, 0];
  let peak = 0;
  for (let t = 0; t < 40; t += step) {
    const k1 = derivative(state);
    const k2 = derivative(add(state, k1, step / 2));
    const k3 = derivative(add(state, k2, step / 2));
    const k4 = derivative(add(state, k3, step));
    state = [state[0] + (step / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), state[1] + (step / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
    peak = Math.max(peak, state[0]);
  }
  return peak - 1;
}

// ---------- mutants ----------

const NONE = { digits: 0, minus: 0, separators: 0, point: 0 };
// The definition of digitRoom written as a formula, with one switch per way to get it wrong.
function formulaDigitRoom({ round = Math.round, onlyHigh = false, onlyLow = false, minusOfZero = true, separators = true, pointCount = true } = {}) {
  return (min, max, { decimals: places = 0, grouping = true } = {}) => {
    if (![min, max].every(Number.isFinite) || min > max || !Number.isInteger(places) || places < 0) return { low: { ...NONE }, high: { ...NONE } };
    const counts = (v) => {
      const integer = String(Math.trunc(round(Math.abs(v) * 10 ** places) / 10 ** places)).length;
      return {
        digits: integer + places,
        minus: v < 0 || (minusOfZero && Object.is(v, -0)) ? 1 : 0,
        separators: grouping && separators ? Math.floor((integer - 1) / 3) : 0,
        point: places > 0 && pointCount ? 1 : 0,
      };
    };
    return { low: counts(onlyHigh ? max : min), high: counts(onlyLow ? min : max) };
  };
}


const distance = (a, b) => [].concat(a).reduce((largest, value, at) => Math.max(largest, Math.abs(value - [].concat(b)[at])), 0);
const isPathLike = (forward, backward) => Array.isArray(forward) && Array.isArray(backward) && forward.length === backward.length && forward.length > 0 && forward.every((sample) => Number.isFinite([].concat(sample)[0])) && backward.every((sample) => Number.isFinite([].concat(sample)[0])) && real.retraces(forward, forward.map((_, at) => forward[forward.length - 1 - at]), 1e9);
const KEYWORD_CURVES = { linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], "ease-in": [0.42, 0, 1, 1], "ease-out": [0, 0, 0.58, 1], "ease-in-out": [0.42, 0, 0.58, 1] };
function curveOf(text, anyX = false) {
  const keyword = KEYWORD_CURVES[String(text).trim().toLowerCase()];
  if (keyword) return keyword;
  const match = /^cubic-bezier\(\s*([-\d.e+]+)\s*,\s*([-\d.e+]+)\s*,\s*([-\d.e+]+)\s*,\s*([-\d.e+]+)\s*\)$/i.exec(String(text).trim());
  const points = match ? match.slice(1).map(Number) : null;
  return points && points.every(Number.isFinite) && (anyX || (points[0] >= 0 && points[0] <= 1 && points[2] >= 0 && points[2] <= 1)) ? points : null;
}
const mirrorOf = (text) => { const c = curveOf(text); return c ? mirrorCurve(c) : [0, 0, 1, 1]; };

const mutants = {
  reserve: {
    "smallest instead of largest": (list) => (list.length ? Math.min(...list) : 0),
    "sum instead of largest": (list) => list.reduce((sum, size) => sum + size, 0),
    "last instead of largest": (list) => (list.length ? list[list.length - 1] : 0),
    "first instead of largest": (list) => (list.length ? list[0] : 0),
    "drops the last state": (list) => real.reserve(list.slice(0, -1)),
    "domain: NaN size accepted": (list) => (list.some(Number.isNaN) ? NaN : real.reserve(list)),
    "throws on an empty list": (list) => Math.max(...list.map((size) => size), list[0].valueOf()),
  },
  digitRoom: {
    "truncates instead of rounding": formulaDigitRoom({ round: Math.trunc }),
    "only the maximum endpoint": formulaDigitRoom({ onlyHigh: true }),
    "only the minimum endpoint": formulaDigitRoom({ onlyLow: true }),
    "ignores the sign of -0": formulaDigitRoom({ minusOfZero: false }),
    "no separators": formulaDigitRoom({ separators: false }),
    "no decimal point": formulaDigitRoom({ pointCount: false }),
    "reads the minus off the larger magnitude only": (min, max, options) => {
      const room = real.digitRoom(min, max, options);
      return { low: { ...room.low, minus: 0 }, high: room.high };
    },
    "domain: throws on NaN": (min, max, options) => { if (Number.isNaN(min)) throw new RangeError("NaN"); return real.digitRoom(min, max, options); },
    "domain: min above max accepted": (min, max, options) => real.digitRoom(Math.min(min, max), Math.max(min, max), options),
    "ignores grouping": (min, max, options) => real.digitRoom(min, max, { ...options, grouping: true }),
  },
  insidePolygon: {
    "no buffer": (p, polygon) => real.insidePolygon(p, polygon, 0),
    "buffer twice as wide": (p, polygon, buffer = 0.5) => real.insidePolygon(p, polygon, buffer * 2),
    "ignores the buffer argument": (p, polygon) => real.insidePolygon(p, polygon, 0.5),
    "only the edges, never the interior": (p, polygon, buffer = 0.5) => real.insidePolygon(p, polygon, buffer) && polygon.some((a, i) => {
      const b = polygon[(i + 1) % polygon.length];
      const dx = b.x - a.x; const dy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) <= buffer;
    }),
    "bounding box instead of the polygon": (p, polygon, buffer = 0.5) => {
      const xs = polygon.map((v) => v.x); const ys = polygon.map((v) => v.y);
      return p.x >= Math.min(...xs) - buffer && p.x <= Math.max(...xs) + buffer && p.y >= Math.min(...ys) - buffer && p.y <= Math.max(...ys) + buffer;
    },
    "domain: two vertices count as a segment": (p, polygon, buffer = 0.5) => (polygon.length === 2 ? real.insidePolygon(p, [...polygon, polygon[0]], buffer) : real.insidePolygon(p, polygon, buffer)),
    "inside is inverted": (p, polygon, buffer = 0.5) => !real.insidePolygon(p, polygon, buffer),
    "buffer measured to the vertices only": (p, polygon, buffer = 0.5) => real.insidePolygon(p, polygon, 0) || polygon.some((v) => Math.hypot(p.x - v.x, p.y - v.y) <= buffer),
  },
  overshoot: {
    "no square root": (zeta) => (zeta >= 0 && zeta < 1 ? Math.exp((-Math.PI * zeta) / (1 - zeta * zeta)) : 0),
    "no pi": (zeta) => (zeta >= 0 && zeta < 1 ? Math.exp(-zeta / Math.sqrt(1 - zeta * zeta)) : 0),
    "no damping term": (zeta) => (zeta >= 0 && zeta < 1 ? Math.exp(-Math.PI * zeta) : 0),
    "not 0 at critical damping": (zeta) => (zeta >= 0 ? Math.exp((-Math.PI * zeta) / Math.sqrt(Math.abs(1 - zeta * zeta))) : 0),
    "decay of the second peak": (zeta) => (zeta >= 0 && zeta < 1 ? Math.exp((-2 * Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) : 0),
    "damping taken as bounce": (zeta) => real.overshoot(1 - zeta),
    "domain: negative input accepted": (zeta) => (Number.isNaN(zeta) ? 0 : zeta < 0 ? 1 : real.overshoot(zeta)),
  },
  nestedRadius: {
    "padding subtraction only": (outer, d, own, min = 0) => (radii(outer, d, own, min) ? Math.max(outer - d, min) : 0),
    "no floor": (outer, d, own, min = 0) => (radii(outer, d, own, min) && outer > 0 ? Math.max(outer - d, own * rampOf(outer, d, 0.5, 1.5), min) : real.nestedRadius(outer, d, own, min)),
    "a third of the outer radius as the floor": (outer, d, own, min = 0) => (radii(outer, d, own, min) && outer > 0 ? Math.max(outer - d, Math.min(outer / 3, own), own * rampOf(outer, d, 0.5, 1.5), min) : real.nestedRadius(outer, d, own, min)),
    "half the outer radius as the floor even above the control's own": (outer, d, own, min = 0) => (radii(outer, d, own, min) && outer > 0 ? Math.max(outer - d, outer / 2, own * rampOf(outer, d, 0.5, 1.5), min) : real.nestedRadius(outer, d, own, min)),
    "its own radius only at three times the outer": (outer, d, own, min = 0) => (radii(outer, d, own, min) && outer > 0 ? Math.max(outer - d, Math.min(outer / 2, own), own * rampOf(outer, d, 0.5, 2.5), min) : real.nestedRadius(outer, d, own, min)),
    "the ramp starts at the outer radius": (outer, d, own, min = 0) => (radii(outer, d, own, min) && outer > 0 ? Math.max(outer - d, Math.min(outer / 2, own), own * rampOf(outer, d, 1, 1), min) : real.nestedRadius(outer, d, own, min)),
    "jumps to its own radius at twice the outer": (outer, d, own, min = 0) => (radii(outer, d, own, min) && outer > 0 ? (d >= 2 * outer ? Math.max(own, min) : Math.max(outer - d, Math.min(outer / 2, own), min)) : real.nestedRadius(outer, d, own, min)),
    "ignores the minimum": (outer, d, own) => real.nestedRadius(outer, d, own, 0),
    "domain: a negative inset read as zero": (outer, d, own, min = 0) => real.nestedRadius(outer, typeof d === "number" && d < 0 ? 0 : d, own, min),
  },
  cornerLoss: {
    "no r / halfHeight factor": (r, h) => (real.cornerLoss(r, h) === 0 ? 0 : Math.min(r, h) * (1 - Math.PI / 4)),
    "pi / 2 for pi / 4": (r, h) => (real.cornerLoss(r, h) === 0 ? 0 : (Math.min(r, h) ** 2 * (1 - Math.PI / 2)) / h),
    "one corner only, or divided by the full height": (r, h) => real.cornerLoss(r, h) / 2,
    "no clamp at the half height": (r, h) => (real.cornerLoss(r, h) === 0 ? 0 : (r * r * (1 - Math.PI / 4)) / h),
    "the whole corner square": (r, h) => (real.cornerLoss(r, h) === 0 ? 0 : Math.min(r, h) ** 2 / h),
    "domain: a negative radius read as its size": (r, h) => real.cornerLoss(typeof r === "number" ? Math.abs(r) : r, h),
    "domain: a zero height divides": (r, h) => (h === 0 && r > 0 ? Infinity : real.cornerLoss(r, h)),
  },
  pillInsets: {
    "the icon edge's sign flipped": (b) => { const r = real.pillInsets(b); return r.halfHeight ? { ...r, iconEdge: -r.iconEdge } : r; },
    "the half height counts the whole line": (b) => { const r = real.pillInsets(b); if (!r.halfHeight) return r; const h = b.py + b.lineHeight; const radius = Math.min(b.radius ?? h, h); return { ...r, halfHeight: h, radius, labelEdge: real.cornerLoss(radius, h) }; },
    "the gap has no floor": (b) => { const r = real.pillInsets(b); return r.halfHeight ? { ...r, gap: b.px - (b.lineHeight - b.capHeight) / 2 } : r; },
    "the gap adds the room above the cap": (b) => { const r = real.pillInsets(b); return r.halfHeight ? { ...r, gap: Math.max(b.py, b.px + (b.lineHeight - b.capHeight) / 2) } : r; },
    "the label edge ignores the radius": (b) => { const r = real.pillInsets(b); return r.halfHeight ? { ...r, labelEdge: real.cornerLoss(r.halfHeight, r.halfHeight) } : r; },
    "the radius is not clamped": (b) => { const r = real.pillInsets(b); return r.halfHeight && b.radius !== undefined ? { ...r, radius: b.radius } : r; },
    "no label edge": (b) => { const r = real.pillInsets(b); return { ...r, labelEdge: 0 }; },
    "domain: a cap above the line accepted": (b) => (b && b.capHeight > b.lineHeight ? real.pillInsets({ ...b, capHeight: b.lineHeight }) : real.pillInsets(b)),
    "domain: throws on null": (b) => { if (b === null) throw new TypeError("null"); return real.pillInsets(b); },
  },
  boxInsets: {
    "px is py": (b) => { const r = real.boxInsets(b); return r.px ? { ...r, px: b.py, gap: b.py } : r; },
    "px adds the whole leading": (b) => { const r = real.boxInsets(b); return r.px ? { ...r, px: b.py + (b.lineHeight - b.capHeight), gap: b.py + (b.lineHeight - b.capHeight) } : r; },
    "the icon is centred on the caps": (b) => { const r = real.boxInsets(b); return r.px ? { ...r, iconMarginBlock: (b.capHeight - (b.iconSize ?? b.lineHeight)) / 2 } : r; },
    "the icon is a line high in the inline direction": (b) => { const r = real.boxInsets(b); return r.px ? { ...r, iconMarginInline: (b.lineHeight - (b.iconSize ?? b.lineHeight)) / 2 } : r; },
    "no inline margin on the icon": (b) => { const r = real.boxInsets(b); return r.px ? { ...r, iconMarginInline: 0 } : r; },
    "the inline margin's sign flipped": (b) => { const r = real.boxInsets(b); return r.px ? { ...r, iconMarginInline: -r.iconMarginInline } : r; },
    "the gap is py": (b) => { const r = real.boxInsets(b); return r.px ? { ...r, gap: b.py } : r; },
    "domain: a cap above the line accepted": (b) => (b && b.capHeight > b.lineHeight ? real.boxInsets({ ...b, capHeight: b.lineHeight }) : real.boxInsets(b)),
    "domain: an icon of no size accepted": (b) => (b && b.iconSize === 0 ? { ...real.boxInsets({ ...b, iconSize: undefined }), iconMarginBlock: b.lineHeight / 2 } : real.boxInsets(b)),
  },
  checkNotch: {
    "the offset is the radius": (n) => { const r = real.checkNotch(n); return { ...r, offset: r.radius }; },
    "the offset is twice the radius": (n) => { const r = real.checkNotch(n); return { ...r, offset: 2 * r.radius }; },
    "no gap in the radius": (n) => { const r = real.checkNotch(n); return r.radius ? { radius: n.check / 2, offset: (n.check / 2) * Math.SQRT2 } : r; },
    "the gap counted twice": (n) => { const r = real.checkNotch(n); return r.radius ? { radius: n.check / 2 + 2 * n.gap, offset: (n.check / 2 + 2 * n.gap) * Math.SQRT2 } : r; },
    "the gap added after the root": (n) => { const r = real.checkNotch(n); return r.radius ? { ...r, offset: (n.check / 2) * Math.SQRT2 + n.gap } : r; },
    "domain: a negative gap accepted": (n) => (n && n.gap < 0 && n.check > 0 ? { radius: n.check / 2 + n.gap, offset: (n.check / 2 + n.gap) * Math.SQRT2 } : real.checkNotch(n)),
    "domain: throws on null": (n) => { if (n === null) throw new TypeError("null"); return real.checkNotch(n); },
  },
  pressScale: {
    "one scale for both axes, from the longer side": (p) => { const r = real.pressScale(p); return r.scaleX === 1 ? r : { scaleX: Math.max(r.scaleX, r.scaleY), scaleY: Math.max(r.scaleX, r.scaleY) }; },
    "a fixed 97%": (p) => { const r = real.pressScale(p); return r.scaleX === 1 ? r : { scaleX: 0.97, scaleY: 0.97 }; },
    "the inset on each side": (p) => { const r = real.pressScale(p); const inset = p.inset ?? 1; return r.scaleX === 1 ? r : { scaleX: 1 - (2 * inset) / p.width, scaleY: 1 - (2 * inset) / p.height }; },
    "the inset taken as 2px unless given": (p) => real.pressScale(p && p.inset === undefined ? { ...p, inset: 2 } : p),
    "domain: an inset as large as the control accepted": (p) => {
      const inset = p && p.inset !== undefined ? p.inset : 1;
      const small = p && [p.width, p.height].every((v) => typeof v === "number" && v > 0 && Number.isFinite(v)) && inset > 0 && Math.min(p.width, p.height) <= inset;
      return small ? { scaleX: 1 - inset / p.width, scaleY: 1 - inset / p.height } : real.pressScale(p);
    },
    "domain: throws on null": (p) => { if (p === null) throw new TypeError("null"); return real.pressScale(p); },
  },
  keycap: {
    "the lip skips the light step": (k) => { const r = real.keycap(k); return r ? { ...r, lip: { ...r.lip, l: Math.max(0, k.face.l - 0.08) } } : r; },
    "the dish skips the light step": (k) => { const r = real.keycap(k); return r ? { ...r, dish: { ...r.dish, l: Math.min(1, k.face.l + 0.08) } } : r; },
    "light switches at once at 0.65": (k) => { if (!real.keycap(k)) return null; const light = k.face.l > 0.65 ? 1 : 0; const r = real.keycap(k); return { ...r, light, lip: { ...r.lip, l: Math.max(0, k.face.l - 0.08 - 0.09 * light) }, dish: { ...r.dish, l: Math.min(1, k.face.l + 0.08 - 0.03 * light) } }; },
    "the text follows the fallback": (k) => { const r = real.keycap(k); return r ? { ...r, text: r.light >= 0.5 ? "black" : "white" } : r; },
    "the text is always white": (k) => { const r = real.keycap(k); return r ? { ...r, text: "white" } : r; },
    "the lip loses its chroma": (k) => { const r = real.keycap(k); return r ? { ...r, lip: { ...r.lip, c: 0 } } : r; },
    "lightness not clamped": (k) => { const r = real.keycap(k); return r ? { ...r, dish: { ...r.dish, l: k.face.l + 0.08 - 0.03 * r.light }, lip: { ...r.lip, l: k.face.l - 0.08 - 0.09 * r.light } } : r; },
    "the edge has no 1px floor": (k) => { const r = real.keycap(k); return r ? { ...r, edge: 0.2 * k.fontSize } : r; },
    "one radius for every corner": (k) => { const r = real.keycap(k); return r ? { ...r, radius: r.radius.map(() => 0.27 * k.fontSize) } : r; },
    "domain: a lightness above 1 accepted": (k) => (k && k.face && k.face.l > 1 ? { light: 1, lip: { ...k.face }, dish: { ...k.face }, text: "black", fallbackText: { l: 0, c: 0, h: 0 }, edge: 1, radius: [0, 0, 0, 0] } : real.keycap(k)),
    "domain: throws on null": (k) => { if (k === null) throw new TypeError("null"); return real.keycap(k); },
  },
  stepContinuity: {
    "first step only": (list, limit) => (list.length > 1 ? { ok: Math.abs(list[1] - list[0]) <= limit, step: Math.abs(list[1] - list[0]), index: 1 } : { ok: false, step: 0, index: -1 }),
    "last step only": (list, limit) => { const step = Math.abs(list[list.length - 1] - list[list.length - 2]); return { ok: step <= limit, step, index: list.length - 1 }; },
    "sum of the steps instead of the largest": (list, limit) => { const step = stepsOf(list).reduce((sum, value) => sum + value, 0); return { ...real.stepContinuity(list, limit), step, ok: step <= limit }; },
    "signed difference instead of the absolute one": (list, limit) => { const step = Math.max(0, ...list.slice(1).map((value, at) => value - list[at])); return { ...real.stepContinuity(list, limit), step, ok: step <= limit }; },
    "distance from the first sample instead of from the neighbour": (list, limit) => { const step = Math.max(...list.slice(1).map((value) => Math.abs(value - list[0]))); return { ...real.stepContinuity(list, limit), step, ok: step <= limit }; },
    "fails at the limit": (list, limit) => { const result = real.stepContinuity(list, limit); return { ...result, ok: result.step < limit }; },
    "one pixel of slack": (list, limit) => { const result = real.stepContinuity(list, limit); return { ...result, ok: result.step <= limit + 1 }; },
    "the earlier sample of the step": (list, limit) => { const result = real.stepContinuity(list, limit); return { ...result, index: result.index - 1 }; },
    "the last of equal largest steps": (list, limit) => { const steps = stepsOf(list); return { ...real.stepContinuity(list, limit), index: steps.lastIndexOf(Math.max(...steps)) + 1 }; },
    "the first coordinate only": (list, limit) => real.stepContinuity(list.map((sample) => (Array.isArray(sample) ? sample[0] : sample)), limit),
    "domain: a single sample passes": (list, limit) => (Array.isArray(list) && list.length === 1 ? { ok: true, step: 0, index: -1 } : real.stepContinuity(list, limit)),
    "domain: a negative limit accepted": (list, limit) => (limit < 0 && Array.isArray(list) ? { ok: false, step: Math.max(...stepsOf(list)), index: 1 } : real.stepContinuity(list, limit)),
    "domain: a NaN sample read as a step of 0": (list, limit) => (Array.isArray(list) && list.some(Number.isNaN) ? real.stepContinuity(list.map((value) => (Number.isNaN(value) ? 0 : value)), limit) : real.stepContinuity(list, limit)),
    "domain: throws on an empty path": (list, limit) => { if (!list || !list.length) throw new RangeError("empty"); return real.stepContinuity(list, limit); },
  },
  endShift: {
    "before minus after": (before, after) => (Number.isFinite(before) && Number.isFinite(after) ? before - after : 0),
    "absolute value": (before, after) => Math.abs(real.endShift(before, after)),
    "ignores the start": (before, after) => (Number.isFinite(before) && Number.isFinite(after) ? after : 0),
    "rounds to whole pixels": (before, after) => Math.round(real.endShift(before, after)),
    "drops a shrink": (before, after) => Math.max(0, real.endShift(before, after)),
    "domain: NaN passes through": (before, after) => (typeof before === "number" && typeof after === "number" ? after - before : 0),
  },
  retraces: {
    "no mirror, the same order": (forward, backward, within) => real.retraces(forward, mirror(backward), within),
    "first sample only": (forward, backward, within) => (Array.isArray(forward) && Array.isArray(backward) && forward.length === backward.length ? real.retraces([forward[0]], [backward[backward.length - 1]], within) : real.retraces(forward, backward, within)),
    "skips the last sample": (forward, backward, within) => (Array.isArray(forward) && Array.isArray(backward) && forward.length === backward.length && forward.length > 1 ? real.retraces(forward.slice(0, -1), backward.slice(1), within) : real.retraces(forward, backward, within)),
    "one sample off the mirror": (forward, backward, within) => (Array.isArray(forward) && Array.isArray(backward) && forward.length === backward.length && forward.length > 2 ? real.retraces(forward.slice(1), backward.slice(0, -1).map((_, at) => backward[at + 1]), within) && real.retraces(forward, backward, within + 0) : real.retraces(forward, backward, within)),
    "tolerance ignored": (forward, backward) => real.retraces(forward, backward, 0),
    "tolerance doubled": (forward, backward, within) => real.retraces(forward, backward, within * 2),
    "tolerance excluded": (forward, backward, within) => real.retraces(forward, backward, within) && (within === 0 || !forward.some((sample, at) => distance(sample, backward[forward.length - 1 - at]) === within)),
    "some sample within the tolerance instead of every one": (forward, backward, within) => (isPathLike(forward, backward) ? forward.some((sample, at) => distance(sample, backward[forward.length - 1 - at]) <= within) : real.retraces(forward, backward, within)),
    "total difference instead of each sample": (forward, backward, within) => (isPathLike(forward, backward) ? forward.reduce((sum, sample, at) => sum + distance(sample, backward[forward.length - 1 - at]), 0) <= within : real.retraces(forward, backward, within)),
    "the first coordinate only": (forward, backward, within) => (isPathLike(forward, backward) ? real.retraces(forward.map((sample) => [].concat(sample)[0]), backward.map((sample) => [].concat(sample)[0]), within) : real.retraces(forward, backward, within)),
    "domain: the shorter path decides": (forward, backward, within) => (Array.isArray(forward) && Array.isArray(backward) && forward.length !== backward.length && forward.length && backward.length ? real.retraces(forward.slice(0, Math.min(forward.length, backward.length)), mirror(mirror(backward).slice(0, Math.min(forward.length, backward.length))), within) : real.retraces(forward, backward, within)),
    "domain: a missing tolerance is 0": (forward, backward, within) => real.retraces(forward, backward, within === undefined ? 0 : within),
  },
  easesOut: {
    "start and end swapped": (text) => real.easesOut(writeCurve(mirrorOf(text))),
    "the control points read as speeds": (text) => { const c = curveOf(text); return c ? c[1] > 1 - c[3] : real.easesOut(text); },
    "x and y swapped in the slopes": (text) => { const c = curveOf(text); return c ? c[0] / (c[1] || 1e-9) > (1 - c[2]) / (1 - c[3] || 1e-9) : real.easesOut(text); },
    "ease-in-out counts": (text) => text.trim().toLowerCase() === "ease-in-out" || real.easesOut(text),
    "linear counts": (text) => text.trim().toLowerCase() === "linear" || real.easesOut(text),
    "ease-in counts": (text) => text.trim().toLowerCase() === "ease-in" || real.easesOut(text),
    "ease does not count": (text) => text.trim().toLowerCase() !== "ease" && real.easesOut(text),
    "no allowance for rounding": (text) => { const c = curveOf(text); return c ? c[1] / c[0] > (1 - c[3]) / (1 - c[2]) : real.easesOut(text); },
    "an equal speed counts": (text) => { const c = curveOf(text); return c && c[1] / c[0] >= (1 - c[3]) / (1 - c[2]) && Number.isFinite(c[1] / c[0]) ? true : real.easesOut(text); },
    "case sensitive": (text) => (text !== text.toLowerCase() ? false : real.easesOut(text)),
    "does not trim": (text) => (text !== text.trim() ? false : real.easesOut(text)),
    "a flat start leg ignored": (text) => { const c = curveOf(text); return c && (c[0] === 0 || c[1] === 0) ? false : real.easesOut(text); },
    "domain: x beyond 1 accepted": (text) => { const c = curveOf(text, true); return c && (c[0] > 1 || c[2] > 1) ? c[1] / c[0] > (1 - c[3]) / (1 - c[2]) : real.easesOut(text); },
    "domain: steps counted as ease out": (text) => (/^steps\(/i.test(String(text).trim()) ? true : real.easesOut(text)),
    "domain: throws on a non-string": (text) => { if (typeof text !== "string") throw new TypeError("not a string"); return real.easesOut(text); },
  },
  rectsEqual: {
    "the left and right edges only": (a, b, tol) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.rectsEqual(a, b, tol) : real.rectsEqual({ ...a, top: 0, bottom: 0 }, { ...b, top: 0, bottom: 0 }, tol)),
    "the top and bottom edges only": (a, b, tol) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.rectsEqual(a, b, tol) : real.rectsEqual({ ...a, left: 0, right: 0 }, { ...b, left: 0, right: 0 }, tol)),
    "the size only, not the place": (a, b, tol) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.rectsEqual(a, b, tol) : real.rectsEqual({ left: 0, top: 0, right: a.right - a.left, bottom: a.bottom - a.top }, { left: 0, top: 0, right: b.right - b.left, bottom: b.bottom - b.top }, tol)),
    "the left edge only": (a, b, tol) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.rectsEqual(a, b, tol) : real.rectsEqual({ ...UNIT, left: a.left }, { ...UNIT, left: b.left }, tol)),
    "the top left corner only": (a, b, tol) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.rectsEqual(a, b, tol) : Math.abs(a.left - b.left) <= tol && Math.abs(a.top - b.top) <= tol),
    "the tolerance is ignored": (a, b) => real.rectsEqual(a, b, 0),
    "the tolerance is doubled": (a, b, tol) => real.rectsEqual(a, b, tol * 2),
    "the tolerance excludes its boundary": (a, b, tol) => real.rectsEqual(a, b, tol) && !(tol > 0 && EDGE_NAMES.some((edge) => Math.abs(a[edge] - b[edge]) === tol)),
    "the differences are added up": (a, b, tol) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.rectsEqual(a, b, tol) : EDGE_NAMES.reduce((sum, edge) => sum + Math.abs(a[edge] - b[edge]), 0) <= tol),
    "one edge within the tolerance is enough": (a, b, tol) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.rectsEqual(a, b, tol) : EDGE_NAMES.some((edge) => Math.abs(a[edge] - b[edge]) <= tol)),
    "domain: a missing tolerance is 0": (a, b, tol) => real.rectsEqual(a, b, tol === undefined ? 0 : tol),
    "domain: an upside down box accepted": (a, b, tol) => (a && b && a.right < a.left ? EDGE_NAMES.every((edge) => Math.abs(a[edge] - b[edge]) <= tol) : real.rectsEqual(a, b, tol)),
    "domain: a negative tolerance read as its size": (a, b, tol) => real.rectsEqual(a, b, tol < 0 ? -tol : tol),
    "domain: throws on a missing box": (a, b, tol) => { if (a == null || b == null) throw new TypeError("no box"); return real.rectsEqual(a, b, tol); },
  },
  overlapArea: {
    "the signed extents multiplied, so boxes apart in both axes overlap": (a, b) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.overlapArea(a, b) : (Math.min(a.right, b.right) - Math.max(a.left, b.left)) * (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))),
    "the width of the overlap only": (a, b) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.overlapArea(a, b) : Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))),
    "the width and the height added": (a, b) => { const area = real.overlapArea(a, b); return area === 0 ? 0 : Math.min(a.right, b.right) - Math.max(a.left, b.left) + Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); },
    "the smaller box whenever they touch at all": (a, b) => { const area = real.overlapArea(a, b); return area === 0 ? 0 : Math.min(areaOf(a), areaOf(b)); },
    "the union's bounding box": (a, b) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.overlapArea(a, b) : real.overlapArea(a, b) === 0 ? 0 : (Math.max(a.right, b.right) - Math.min(a.left, b.left)) * (Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top))),
    "the first box's area whenever they overlap": (a, b) => (real.overlapArea(a, b) === 0 ? 0 : areaOf(a)),
    "the overlap counted from the first box's own edges": (a, b) => (BAD_BOXES.includes(a) || BAD_BOXES.includes(b) ? real.overlapArea(a, b) : Math.max(0, Math.min(a.right, b.right) - a.left) * Math.max(0, Math.min(a.bottom, b.bottom) - a.top)),
    "a shared edge counts as overlapping one cell": (a, b) => { const area = real.overlapArea(a, b); return area === 0 && !BAD_BOXES.includes(a) && !BAD_BOXES.includes(b) && a.right === b.left && a.top < b.bottom && b.top < a.bottom ? 1 : area; },
    "domain: an upside down box accepted": (a, b) => (a && b && Number.isFinite(a.left) && a.right < a.left ? real.overlapArea({ ...a, right: a.left }, b) + 1 : real.overlapArea(a, b)),
    "domain: throws on a missing box": (a, b) => { if (a == null || b == null) throw new TypeError("no box"); return real.overlapArea(a, b); },
  },
  containsRect: {
    "the boxes swapped": (outer, inner, tol) => real.containsRect(inner, outer, tol),
    "any overlap counts": (outer, inner, tol) => (BAD_BOXES.includes(outer) || BAD_BOXES.includes(inner) || !(tol >= 0) ? real.containsRect(outer, inner, tol) : real.overlapArea(outer, inner) > 0),
    "the top left corner only": (outer, inner, tol) => (BAD_BOXES.includes(outer) || BAD_BOXES.includes(inner) || !(tol >= 0) ? real.containsRect(outer, inner, tol) : inner.left >= outer.left - tol && inner.top >= outer.top - tol),
    "the bottom right corner only": (outer, inner, tol) => (BAD_BOXES.includes(outer) || BAD_BOXES.includes(inner) || !(tol >= 0) ? real.containsRect(outer, inner, tol) : inner.right <= outer.right + tol && inner.bottom <= outer.bottom + tol),
    "the horizontal edges only": (outer, inner, tol) => (BAD_BOXES.includes(outer) || BAD_BOXES.includes(inner) || !(tol >= 0) ? real.containsRect(outer, inner, tol) : inner.left >= outer.left - tol && inner.right <= outer.right + tol),
    "the size only, not the place": (outer, inner, tol) => (BAD_BOXES.includes(outer) || BAD_BOXES.includes(inner) || !(tol >= 0) ? real.containsRect(outer, inner, tol) : inner.right - inner.left <= outer.right - outer.left + tol && inner.bottom - inner.top <= outer.bottom - outer.top + tol),
    "the tolerance is ignored": (outer, inner) => real.containsRect(outer, inner, 0),
    "the tolerance shrinks the outer box": (outer, inner, tol) => (BAD_BOXES.includes(outer) || BAD_BOXES.includes(inner) || !(tol >= 0) ? real.containsRect(outer, inner, tol) : inner.left >= outer.left + tol && inner.top >= outer.top + tol && inner.right <= outer.right - tol && inner.bottom <= outer.bottom - tol),
    "the tolerance is doubled": (outer, inner, tol) => real.containsRect(outer, inner, tol * 2),
    "the edges must be strictly inside": (outer, inner, tol) => (BAD_BOXES.includes(outer) || BAD_BOXES.includes(inner) || !(tol >= 0) ? real.containsRect(outer, inner, tol) : inner.left > outer.left - tol && inner.top > outer.top - tol && inner.right < outer.right + tol && inner.bottom < outer.bottom + tol),
    "domain: a missing tolerance is 0": (outer, inner, tol) => real.containsRect(outer, inner, tol === undefined ? 0 : tol),
    "domain: a NaN edge passes": (outer, inner, tol) => (outer && inner && [outer, inner].some((b) => Number.isNaN(b.left)) ? true : real.containsRect(outer, inner, tol)),
    "domain: throws on a missing box": (outer, inner, tol) => { if (outer == null || inner == null) throw new TypeError("no box"); return real.containsRect(outer, inner, tol); },
  },
  orderedNonDecreasing: {
    "each value against the one before only, so small drops add up": (list, tol) => (Array.isArray(list) && list.length && list.every(Number.isFinite) && tol >= 0 ? list.every((value, at) => at === 0 || value >= list[at - 1] - tol) : real.orderedNonDecreasing(list, tol)),
    "strictly increasing": (list, tol) => real.orderedNonDecreasing(list, tol) && (!Array.isArray(list) || list.every((value, at) => at === 0 || value !== list[at - 1] || tol > 0)),
    "non-increasing instead": (list, tol) => (Array.isArray(list) && list.length && list.every(Number.isFinite) && tol >= 0 ? list.every((value, at) => at === 0 || value <= list[at - 1] + tol) : real.orderedNonDecreasing(list, tol)),
    "the first against the last only": (list, tol) => (Array.isArray(list) && list.length && list.every(Number.isFinite) && tol >= 0 ? list[list.length - 1] >= list[0] - tol : real.orderedNonDecreasing(list, tol)),
    "the first two values only": (list, tol) => (Array.isArray(list) && list.length && list.every(Number.isFinite) && tol >= 0 ? real.orderedNonDecreasing(list.slice(0, 2), tol) : real.orderedNonDecreasing(list, tol)),
    "the last value is not read": (list, tol) => (Array.isArray(list) && list.length > 1 && list.every(Number.isFinite) && tol >= 0 ? real.orderedNonDecreasing(list.slice(0, -1), tol) : real.orderedNonDecreasing(list, tol)),
    "the tolerance is ignored": (list) => real.orderedNonDecreasing(list, 0),
    "the tolerance is doubled": (list, tol) => real.orderedNonDecreasing(list, tol * 2),
    "the tolerance excludes its boundary": (list, tol) => (Array.isArray(list) && list.length && list.every(Number.isFinite) && tol >= 0 ? list.every((value, at) => value > Math.max(...list.slice(0, at + 1)) - tol || at === 0 || value >= Math.max(...list.slice(0, at)) ) && real.orderedNonDecreasing(list, tol) && !list.some((value, at) => at > 0 && tol > 0 && value === Math.max(...list.slice(0, at)) - tol) : real.orderedNonDecreasing(list, tol)),
    "the smallest value first, ignoring the order": (list, tol) => (Array.isArray(list) && list.length && list.every(Number.isFinite) && tol >= 0 ? Math.min(...list) === list[0] || list[0] - Math.min(...list) <= tol : real.orderedNonDecreasing(list, tol)),
    "domain: an empty list is ordered": (list, tol) => (Array.isArray(list) && !list.length && tol >= 0 ? true : real.orderedNonDecreasing(list, tol)),
    "domain: a NaN value is skipped": (list, tol) => (Array.isArray(list) && list.some(Number.isNaN) ? real.orderedNonDecreasing(list.filter((value) => !Number.isNaN(value)), tol) : real.orderedNonDecreasing(list, tol)),
    "domain: a missing tolerance is 0": (list, tol) => real.orderedNonDecreasing(list, tol === undefined ? 0 : tol),
    "domain: a negative tolerance accepted": (list, tol) => (tol < 0 ? Array.isArray(list) && list.length > 0 && list.every(Number.isFinite) && list.every((value, at) => at === 0 || value >= list[at - 1]) : real.orderedNonDecreasing(list, tol)),
    "domain: throws on a missing list": (list, tol) => { if (list == null) throw new TypeError("no list"); return real.orderedNonDecreasing(list, tol); },
  },
};

// Recorded by running the test with each mutant on 2026-12-06 (seed 406): the property that rejects
// it first. Several reject most mutants; the ones that only one property catches are marked (only).
//   reserve      smallest, last, first, drops the last -> "is at least every size"
//                sum -> "is one of the sizes"; throws on an empty list -> "is one of the sizes"
//                domain: NaN size accepted -> "returns 0 outside the domain" (only)
//   digitRoom    truncates, no separators, ignores grouping -> "each endpoint counts exactly what Intl prints"
//                only max / only min endpoint, ignores -0, reads minus off one end -> "each endpoint ..."
//                no decimal point -> "each endpoint ..." and "never narrows when a decimal place is added"
//                domain: throws on NaN, min above max accepted -> "returns zero counts outside the domain" (only)
//   insidePolygon no buffer, buffer twice as wide, ignores the buffer argument, bounding box, vertices only
//                -> "a step outward from an edge midpoint ..."
//                only the edges -> "contains the centroid of a triangle"; inverted -> every geometric property
//                domain: two vertices as a segment -> "returns false outside the domain" (only)
//   overshoot    no square root, no pi, no damping term, second peak -> "matches a simulated spring" (only)
//                not 0 at critical damping -> "is 0 at and above critical damping" (only)
//                damping taken as bounce -> "starts at 1 with no damping" and three more
//                domain: negative input accepted -> "returns 0 outside the domain" (only)
//   nestedRadius padding subtraction only -> the floor, "is the control's own radius from twice ...", the chart and the square card
//                no floor, a third as the floor -> the floor and the chart; half the outer as the floor even above the control's
//                own -> "is the control's own radius from twice ..." (only); its own radius only at three times -> that and the chart;
//                the ramp starts at the outer radius -> the chart and "moves continuously ..."; jumps to its own radius at twice
//                the outer -> the chart (only); ignores the minimum -> "never goes below the minimum" (only)
//                domain: a negative inset read as zero -> "returns 0 outside the domain" (only)
//   cornerLoss   no r / halfHeight factor -> "matches the sampled mean width ..." (only); pi / 2 (also "grows with the radius"), one corner, the whole
//                corner square -> "matches the sampled mean width ..." and "is 0 with square corners ..."; no clamp -> "a radius beyond ..."
//                domain: negative radius read as its size, a zero height divides -> "returns 0 outside the domain" (only)
//   pillInsets   the icon edge's sign flipped -> "a 1lh icon at an end sits py ..." and "on a round end ..."; the half height counts
//                the whole line -> four properties; the gap with no floor or adding the room above the cap -> "the gap is py or ..." (only)
//                the label edge ignores the radius, no label edge -> "the mean space beside a label ..." (only); the radius is not clamped
//                -> "with no radius, or one beyond ..." (only); domain: a cap above the line, throws on null -> "returns zeros outside the domain" (only)
//   boxInsets    px is py, px adds the whole leading -> every property but the shared centre; the icon centred on the caps
//                -> the icon's even space, the shared centre and the 1lh icon; a line-high inline slot -> the icon's even space,
//                the square and the 1lh icon; no inline margin, the sign flipped -> the icon's even space, the shared centre, the
//                square and the 1lh icon; the gap is py -> the icon's even space and the 1lh icon
//                domain: a cap above the line, an icon of no size -> "returns zeros outside the domain" (only)
//   checkNotch   the offset is the radius, no gap, the gap twice or after the root -> "the cut is gap from the check ...";
//                the offset twice the radius -> that and "the cut is one smooth curve ..."
//                domain: a negative gap accepted, throws on null -> "returns zeros outside the domain" (only)
//   pressScale   one scale from the longer side, a fixed 97%, the inset on each side -> "each axis comes in by the inset ...";
//                2px unless given -> that and "the inset is 1px unless given"
//                domain: an inset as large as the control accepted, throws on null -> "returns no scaling outside the domain" (only)
//   keycap       the lip or the dish skips the light step -> "the lip is darker and the dish lighter ..."; light switching at
//                once at 0.65 -> "lip and dish change continuously ..."; the text from the fallback or always white -> "the text is
//                the one of white and black ..."; the lip losing its chroma -> "... keep the face's chroma and hue ..."; lightness
//                not clamped -> both of those; no 1px floor, one radius for every corner -> "edge and corners follow the text size ..."
//                domain: a lightness above 1 accepted, throws on null -> "returns null outside the domain" (only)
//   stepContinuity first step, last step, sum, signed, distance from the first sample -> "is the largest absolute difference ..."
//                one pixel of slack, fails at the limit -> "passes exactly at the limit ..."
//                the earlier sample -> "names the later sample ..."; the last of equal steps -> "pinned: equal steps name the first" (also the vector property)
//                the first coordinate only -> "a sample of several numbers ..." (only)
//                domain: single sample, negative limit, NaN sample, throws on an empty path -> "returns a path that does not pass ..." (only)
//   endShift     before minus after, ignores the start, absolute, drops a shrink -> "is after minus before"; rounds -> "is 0 when nothing moved, and keeps a fraction" (only)
//                domain: NaN passes through -> "returns 0 outside the domain" (only)
//   retraces     no mirror, one sample off the mirror -> "is true for a path against its mirror"; first sample only, skips the last, some instead of every,
//                tolerance doubled -> "turns false once one sample is further than the tolerance"; tolerance ignored, tolerance excluded, total difference -> "stays true while every sample moves ..."
//                the first coordinate only -> "a box differing in one coordinate ..." (only)
//                domain: the shorter path decides, a missing tolerance is 0 -> "returns false outside the domain" (only)
//   easesOut     start and end swapped, control points read as speeds, x and y swapped -> "agrees with the sampled speeds at both ends ..."
//                ease-in-out, linear, ease-in count, ease does not count -> "pinned: the keyword table" (only)
//                case sensitive, does not trim -> "reads case and spacing" (only); an equal speed counts -> "a curve with equal end speeds ..."
//                domain: x beyond 1, steps counted, throws on a non-string -> "returns false outside the domain" (only)
//   rectsEqual   left and right only, top and bottom only, the size only, the left edge only, the top left corner only, tolerance ignored or doubled,
//                differences added up, one edge enough -> "agrees with the edge by edge comparison"; size only -> "a box of the same size in another place ..."
//                tolerance excludes its boundary -> "stays true while every edge moves by no more than the tolerance" and "a box of the same size ..."
//                domain: missing tolerance read as 0, an upside down box, a negative tolerance read as its size, throws on a missing box -> "returns false outside the domain" (only)
//   overlapArea  signed extents multiplied (boxes apart in both axes overlap) -> "is 0 for boxes apart in x, apart in y, or apart in both" and "is never more than the smaller box"
//                width only, width plus height, smaller box, bounding box of the union, the first box's area, counted from the first box's edges, a shared edge
//                counts -> "is the number of unit cells both boxes cover" (all of them) and "a box inside another ..."
//                domain: an upside down box, throws on a missing box -> "returns 0 outside the domain" (only)
//   containsRect the boxes swapped, top left only, bottom right only, horizontal edges only, size only, tolerance ignored, shrunk or doubled
//                -> "agrees with the edge by edge comparison"; any overlap counts -> "a box that only overlaps is not contained" and seven more
//                strictly inside -> "stays true while every edge sticks out ..." and "a box contains itself"
//                domain: missing tolerance read as 0, a NaN edge, throws on a missing box -> "returns false outside the domain" (only)
//   orderedNonDecreasing  each value against the one before only (small drops add up) -> "small drops do not add up to a forgiven one ..." (only)
//                strictly increasing, non-increasing, first against last, first two only, last not read, smallest first -> "agrees with sorting ..." and "pinned: ..."
//                tolerance ignored, doubled, or excluding its boundary -> "a drop of exactly the tolerance is allowed and one more is not"
//                domain: empty list ordered, a NaN skipped, missing or negative tolerance, throws on a missing list -> "returns false outside the domain" (only)
// (stepContinuity, endShift, retraces and easesOut recorded 2026-12-08, same seed; rectsEqual, overlapArea, containsRect and orderedNonDecreasing recorded 2026-12-08; cornerLoss and pillInsets recorded 2026-12-10; nestedRadius recorded 2026-12-10, with every generator of these three drawn in hundredths of a pixel; boxInsets, checkNotch, pressScale and keycap recorded 2026-12-10, drawn the same way.)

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
      // A mutant is rejected by a behavioural property unless it is a domain mutant ("domain: ..."),
      // which only the property about inputs outside the domain can tell from the reference.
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

test("the module exports the nineteen functions and nothing else", () => {
  assert.deepEqual(Object.keys(real).sort(), ["boxInsets", "checkNotch", "containsRect", "cornerLoss", "digitRoom", "easesOut", "endShift", "insidePolygon", "keycap", "nestedRadius", "orderedNonDecreasing", "overlapArea", "overshoot", "pillInsets", "pressScale", "rectsEqual", "reserve", "retraces", "stepContinuity"]);
});

test("a mutant listing exists for every function", () => {
  assert.deepEqual(Object.keys(mutants).sort(), Object.keys(real).sort());
  assert.deepEqual(Object.keys(properties).sort(), Object.keys(real).sort());
});

test.after(() => {
  if (process.env.ROOM_MODEL_REJECTIONS) console.log(JSON.stringify(rejections, null, 1));
});
