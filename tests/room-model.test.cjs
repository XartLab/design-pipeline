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
  innerRadius: {
    "never goes below the minimum": (f) => assertProperty(fc.property(radius, radius, radius, (outer, gap, min) => f(outer, gap, min) >= min)),
    "is never negative": (f) => assertProperty(fc.property(radius, radius, (outer, gap) => f(outer, gap) >= 0)),
    "is the outer radius less the gap when that is above the minimum": (f) => assertProperty(fc.property(radius, radius, radius, (outer, gap, min) => {
      fc.pre(outer - gap >= min);
      return f(outer, gap, min) === outer - gap;
    })),
    "equals the outer radius with no gap": (f) => assertProperty(fc.property(radius, (outer) => f(outer, 0) === outer)),
    "shrinks as the gap grows": (f) => assertProperty(fc.property(radius, radius, radius, (outer, a, b) => {
      const [near, far] = a <= b ? [a, b] : [b, a];
      return f(outer, near) >= f(outer, far);
    })),
    "returns 0 outside the domain": (f) => {
      for (const args of [[NaN, 1], [8, NaN], [-8, 1], [8, -1], [8, 1, -1], [8, 1, NaN], [Infinity, 1]]) assert.equal(f(...args), 0, JSON.stringify(args));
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
  innerRadius: {
    "no clamp at the minimum": (outer, gap) => (outer >= 0 && gap >= 0 ? outer - gap : 0),
    "ignores the minimum": (outer, gap) => real.innerRadius(outer, gap, 0),
    "adds the gap": (outer, gap, min = 0) => (outer >= 0 && gap >= 0 ? Math.max(outer + gap, min) : 0),
    "half the gap": (outer, gap, min = 0) => (outer >= 0 && gap >= 0 ? Math.max(outer - gap / 2, min) : 0),
    "smaller of the two instead of larger": (outer, gap, min = 0) => (outer >= 0 && gap >= 0 ? Math.min(outer - gap, min) : 0),
    "domain: negative gap accepted": (outer, gap, min = 0) => (outer >= 0 ? Math.max(outer - gap, min) : 0),
    "keeps the outer radius": (outer, gap, min = 0) => (outer >= 0 && gap >= 0 ? Math.max(outer, min) : 0),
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
//   innerRadius  no clamp, ignores the minimum -> "never goes below the minimum"
//                adds the gap -> "is the outer radius less the gap ..."; half the gap, keeps the outer radius
//                -> "is the outer radius less the gap ..." (only); smaller of the two -> "never goes below the minimum"
//                domain: negative gap accepted -> "returns 0 outside the domain" (only)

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

test("the module exports the five functions and nothing else", () => {
  assert.deepEqual(Object.keys(real).sort(), ["digitRoom", "innerRadius", "insidePolygon", "overshoot", "reserve"]);
});

test("a mutant listing exists for every function", () => {
  assert.deepEqual(Object.keys(mutants).sort(), Object.keys(real).sort());
  assert.deepEqual(Object.keys(properties).sort(), Object.keys(real).sort());
});

test.after(() => {
  if (process.env.ROOM_MODEL_REJECTIONS) console.log(JSON.stringify(rejections, null, 1));
});
