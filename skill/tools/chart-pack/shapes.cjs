"use strict";

// Charts whose shape is not a row of bars: funnel, bridge, calendar, forecast, paths, tokens, dial,
// links, matrix and clock. The same contract as draw.cjs.

const { esc, r1, pct, sum, clamp, number, exactly, textWidth, SMALL, plain, text, line, scaleOf, ticksOf, rangeOf, timeLabels, cut, signed, median } = require("./marks.cjs");

// Members that differ in kind get a colour each where the look has one for them (hues), else one tone.
const member = (tone, index) => `class="bar ${tone} c${index % 6}"`;
const fill = (tone) => `class="bar ${tone}"`;
const polar = (cx, cy, radius, turn) => [cx + radius * Math.sin(turn * 2 * Math.PI), cy - radius * Math.cos(turn * 2 * Math.PI)];
// Words on a solid box of their own, so their contrast can be read off.
const tag = (x, y, width, height, words, look) => `<foreignObject x="${r1(x)}" y="${r1(y)}" width="${r1(width)}" height="${r1(height)}"><div class="tag ${look}"><span>${words}</span></div></foreignObject>`;
const turnOf = (cx, cy, px, py) => (Math.atan2(px - cx, cy - py) / (2 * Math.PI) + 1) % 1;
const sideOf = (turn) => { const x = Math.sin(turn * 2 * Math.PI); return x > 0.2 ? "start" : x < -0.2 ? "end" : "middle"; };
const indexOfMost = (values) => values.reduce((best, value, index) => (value > values[best] ? index : best), 0);

function funnel(spec, width, at) {
  const { data, words } = spec;
  const exact = exactly(data.map((item) => item.value));
  const first = data[0].value;
  const x = scaleOf(0, data.length, 0, width);
  const middle = 142;
  const half = (value) => Math.max(1, (value / first) * 96);
  const keep = 0.42; // the part of a step that stays level before it narrows
  const lost = data.slice(1).map((item, index) => 1 - item.value / data[index].value);
  const edge = (index, sign) => {
    const [from, to] = [half(data[index].value), half((data[index + 1] || data[index]).value)];
    const [a, b, c] = [x(index), x(index + keep), x(index + 1)];
    const m = (b + c) / 2;
    return { a, b, c, m, from: middle + sign * from, to: middle + sign * to };
  };
  const sheet = (index) => { const [u, l] = [edge(index, -1), edge(index, 1)]; return `M${r1(u.a)} ${r1(u.from)}L${r1(u.b)} ${r1(u.from)}C${r1(u.m)} ${r1(u.from)} ${r1(u.m)} ${r1(u.to)} ${r1(u.c)} ${r1(u.to)}L${r1(l.c)} ${r1(l.to)}C${r1(l.m)} ${r1(l.to)} ${r1(l.m)} ${r1(l.from)} ${r1(l.b)} ${r1(l.from)}L${r1(l.a)} ${r1(l.from)}Z`; };
  const gone = [-1, 1].map((sign) => { const e = edge(at, sign); return `M${r1(e.b)} ${r1(e.from)}C${r1(e.m)} ${r1(e.from)} ${r1(e.m)} ${r1(e.to)} ${r1(e.c)} ${r1(e.to)}L${r1(e.c)} ${r1(e.from)}Z`; }).join("");
  const room = x(1) - 12;
  const parts = [
    ...data.map((item, index) => `<path d="${sheet(index)}" ${member("ink", index)}/>`), `<path d="${gone}" ${fill("accent")}/>`,
    ...data.map((item, index) => `<rect x="${r1(x(index))}" y="${r1(middle - half(item.value))}" width="3" height="${r1(2 * half(item.value))}" class="ink"/>`),
    ...lost.map((share, index) => text(x(index + (1 + keep) / 2), 26, `−${pct(share)}`, { at: "middle", tone: index === at ? "accent-text" : "soft", bold: index === at })),
    ...data.flatMap((item, index) => [text(x(index), 268, cut(item.name, room), { tone: index === at || index === at + 1 ? "strong" : "soft" }), text(x(index), 288, exact(item.value), { tone: "strong", bold: true }), text(x(index), 307, pct(item.value / first))]),
  ];
  const [from, to] = [data[at], data[at + 1]];
  return {
    height: 314, body: parts.join(""),
    answer: { value: `−${pct(lost[at])}`, text: words.funnel({ from: from.name, to: to.name, gone: exact(from.value - to.value) + spec.unit, worst: at === indexOfMost(lost) }) },
    facts: [[words.reached, pct(data.at(-1).value / first)], [words.started, exact(first) + spec.unit], [words.ended, exact(data.at(-1).value) + spec.unit]],
    control: { min: 0, max: data.length - 2, step: 1, value: at, text: `${from.name} → ${to.name}: −${pct(lost[at])}`, rows: true, from: (px) => Math.floor(x.back(px)) },
    key: [words.key.funnel],
  };
}

function bridge(spec, width, at) {
  const { data, words } = spec;
  const exact = exactly(data.map((item) => item.value));
  const run = data.reduce((all, item) => [...all, (all.at(-1) ?? 0) + item.value], []);
  const bars = [...data.map((item, index) => ({ name: item.name, from: index ? run[index - 1] : 0, to: run[index], label: index ? signed(item.value, exact) : exact(item.value) })), { name: words.after, from: 0, to: run.at(-1), label: exact(run.at(-1)) }];
  const [low, high] = [Math.min(0, ...run), Math.max(0, ...run)];
  const y = scaleOf(low, high, 268, 34);
  const x = scaleOf(0, bars.length, 0, width);
  const thick = Math.min(72, (x(1) - x(0)) * 0.66);
  const room = x(1) - 8;
  const mid = (index) => (x(index) + x(index + 1)) / 2;
  const parts = [line(0, y(0), width, y(0), "hair"), ...bars.map((bar, index) => {
    const whole = index === 0 || index === bars.length - 1;
    const down = bar.to < bar.from && !whole;
    const top = y(Math.max(bar.from, bar.to));
    const tall = Math.max(1, Math.abs(y(bar.from) - y(bar.to)));
    const on = index === at;
    const tone = on ? "accent" : whole ? "ink" : down ? "faint" : "pale";
    const sheet = on ? fill("accent") : member(tone, index);
    const shape = `x="${r1(mid(index) - thick / 2)}" y="${r1(top)}" width="${r1(thick)}" height="${r1(tall)}"`;
    const next = index < bars.length - 1 ? line(mid(index) + thick / 2, y(bar.to), mid(index + 1) - thick / 2, y(bar.to), "dash") : "";
    return `<rect ${shape} ${sheet}/>${down ? `<rect ${shape} class="window quiet"/>` : ""}${spec.hues ? "" : line(mid(index) - thick / 2, y(bar.to), mid(index) + thick / 2, y(bar.to), on ? "cursor" : "stem")}${next}${text(mid(index), top - 10, bar.label, { at: "middle", tone: on ? "accent-text" : "strong", bold: on || whole })}${text(mid(index), 296, cut(bar.name, room), { at: "middle", tone: on ? "strong" : "soft", bold: on })}`;
  })];
  const last = at === bars.length - 1;
  const changes = data.slice(1).map((item) => item.value);
  return {
    height: 304, body: parts.join(""),
    answer: { value: exact(last ? run.at(-1) : run[at]), unit: spec.unit, text: last ? words.bridgeEnd({ change: signed(run.at(-1) - data[0].value, exact) + spec.unit, from: data[0].name }) : words.bridge({ name: bars[at].name, change: at ? signed(data[at].value, exact) + spec.unit : null }) },
    facts: [[words.added, exact(sum(changes.filter((n) => n > 0))) + spec.unit], [words.taken, exact(Math.abs(sum(changes.filter((n) => n < 0)))) + spec.unit], [words.net, signed(sum(changes), exact) + spec.unit]],
    control: { min: 0, max: bars.length - 1, step: 1, value: at, text: `${bars[at].name}: ${bars[at].label}`, rows: true, from: (px) => Math.floor(x.back(px)) },
    key: [words.key.bridge],
  };
}

const DAY = 86400000;
const dayOf = (x) => Date.parse(`${x}T00:00:00Z`) / DAY;
const weekday = (day) => (day + 3) % 7; // 1970-01-01 was a Thursday; Monday is 0

function calendar(spec, width, at) {
  const { data, words } = spec;
  const exact = exactly(data.map((item) => item.y));
  const days = data.map((item) => dayOf(item.x));
  const start = days[0] - weekday(days[0]);
  const weeks = Math.floor((days.at(-1) - start) / 7) + 1;
  const left = textWidth(words.week[0]) + 12;
  // A year that would be too small to touch is broken into halves or quarters, one under the other.
  const rows = [1, 2, 4].find((n) => (width - left) / Math.ceil(weeks / n) >= 11) || 4;
  const across = Math.ceil(weeks / rows);
  const size = Math.min(40, (width - left) / across);
  const top = 26;
  const band = size * 7 + 30;
  const box = size * (size > 12 ? 0.86 : 0.78);
  const most = Math.max(...data.map((item) => item.y)) || 1;
  const spot = (day) => { const week = Math.floor((day - start) / 7); return [left + (week % across) * size, top + Math.floor(week / across) * band + weekday(day) * size]; };
  const have = new Map(days.map((day, index) => [day, index]));
  const cell = (day, paint) => { const [x, y] = spot(day); return `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(box)}" height="${r1(box)}" rx="${r1(Math.min(3, box / 6))}" ${paint}/>`; };
  const all = Array.from({ length: days.at(-1) - days[0] + 1 }, (_, n) => days[0] + n);
  const months = [];
  for (const day of all) {
    const name = new Date(day * DAY).toISOString().slice(0, 10);
    const [x, y] = spot(day);
    const head = y - weekday(day) * size - 12;
    if ((name.endsWith("-01") || day === days[0]) && (months.at(-1)?.[1] !== head || x - months.at(-1)[0] > 34) && x < width - 26) months.push([x, head, words.month(Number(name.slice(5, 7)))]);
  }
  const [px, py] = spot(days[at]);
  const means = words.week.map((name, n) => { const own = data.filter((item, index) => weekday(days[index]) === n).map((item) => item.y); return own.length ? sum(own) / own.length : -Infinity; });
  let streak = 0;
  let longest = 0;
  data.forEach((item, index) => { streak = item.y > 0 ? (index && days[index] - days[index - 1] === 1 ? streak + 1 : 1) : 0; longest = Math.max(longest, streak); });
  const item = data[at];
  return {
    height: top + rows * band - 26, side: weeks < 27,
    body: [
      ...months.map(([x, y, name]) => text(x, y, name)),
      ...Array.from({ length: rows }, (_, row) => [0, 2, 4].map((n) => text(0, top + row * band + n * size + box / 2 + 4, size > 9 || n !== 2 ? words.week[n] : ""))).flat(),
      ...all.map((day) => cell(day, 'class="track"')),
      ...all.filter((day) => have.has(day)).map((day) => { const { y } = data[have.get(day)]; return y > 0 ? cell(day, `class="ink" fill-opacity="${r1(0.16 + 0.84 * (y / most) ** 0.8)}"`) : ""; }),
      `<rect x="${r1(px - 2)}" y="${r1(py - 2)}" width="${r1(box + 4)}" height="${r1(box + 4)}" rx="4" class="ring"/>`,
    ].join(""),
    answer: { value: exact(item.y), unit: spec.unit, text: words.calendar({ name: item.x, week: words.week[weekday(days[at])], rank: 1 + data.filter((other) => other.y > item.y).length, count: data.length }) },
    facts: [[words.total, number(sum(data.map((entry) => entry.y))) + spec.unit], [words.streak, words.days_(longest)], [words.busiest, words.week[indexOfMost(means)]]],
    control: { min: 0, max: data.length - 1, step: 1, value: at, text: `${item.x}: ${exact(item.y)}`, rows: true, from: (mx, my) => { const row = clamp(Math.floor((my - top + 15) / band), 0, rows - 1); const day = start + (row * across + clamp(Math.floor((mx - left) / size), 0, across - 1)) * 7 + clamp(Math.floor((my - top - row * band) / size), 0, 6); return days.reduce((best, other, index) => (Math.abs(other - day) < Math.abs(days[best] - day) ? index : best), 0); } },
    key: [words.key.calendar],
  };
}

const AHEAD = 18; // months drawn after the last known one
const ratesOf = (data) => data.slice(1).map((item, index) => item.y / data[index].y - 1).sort((a, b) => a - b);
const quartile = (sorted, share) => { const at = (sorted.length - 1) * share; const low = Math.floor(at); return sorted[low] + (sorted[Math.ceil(at)] - sorted[low]) * (at - low); };

// What happens if growth stays at a rate the reader sets: the line itself is the handle.
function forecast(spec, width, at) {
  const { data, words, goal } = spec;
  const exact = exactly(data.map((item) => item.y));
  const rates = ratesOf(data);
  const spread = Math.max(0.005, (quartile(rates, 0.75) - quartile(rates, 0.25)) / 2);
  const last = data.at(-1).y;
  const rate = at / 100;
  const [y0, m0] = data.at(-1).x.split("-").map(Number);
  const month = (k) => { const n = y0 * 12 + m0 - 1 + k; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`; };
  const grow = (by, k) => last * (1 + by) ** k;
  const reach = (by) => { for (let k = 1; k <= AHEAD; k += 1) if (grow(by, k) >= goal) return k; return null; };
  const [hit, soon, late] = [reach(rate), reach(rate + spread), reach(rate - spread)];
  const high = Math.max(goal * 1.5, ...data.map((item) => item.y));
  const ticks = ticksOf(0, high, 4);
  const left = Math.max(...ticks.map((n) => textWidth(plain(n)))) + 14;
  const back = data.length - 1;
  const x = scaleOf(-back, AHEAD, left, width - 6);
  const [top, bottom] = [20, 290];
  const y = scaleOf(0, high, bottom, top);
  const ahead = Array.from({ length: AHEAD + 1 }, (_, k) => k);
  // A curve from today until it leaves the top of the plot.
  const curve = (by) => {
    const points = [];
    for (const k of ahead) {
      const value = grow(by, k);
      if (value > high) { const was = grow(by, k - 1); points.push([x(k - 1 + (high - was) / (value - was)), y(high)]); break; }
      points.push([x(k), y(value)]);
    }
    return points;
  };
  const trail = (points) => points.map(([px, py], index) => `${index ? "L" : "M"}${r1(px)} ${r1(py)}`).join("");
  const [fast, slow] = [curve(rate + spread), curve(rate - spread)];
  const corner = fast.at(-1)[0] < slow.at(-1)[0] && slow.at(-1)[1] > y(high) ? [[slow.at(-1)[0], y(high)]] : [];
  const past = data.map((item, index) => `${index ? "L" : "M"}${r1(x(index - back))} ${r1(y(item.y))}`).join("");
  const mark = hit ?? AHEAD;
  const near = Math.max(0, grow(rate, mark));
  const names = [...data.map((item) => item.x), ...ahead.slice(1).map(month)];
  const label = hit ? month(hit) : "";
  const parts = [
    ...ticks.map((n) => `${line(left, y(n), width - 6, y(n), "hair")}${text(left - 10, y(n) + 4, plain(n), { at: "end" })}`),
    `<path d="${past}L${r1(x(0))} ${bottom}L${r1(x(-back))} ${bottom}Z" ${fill("ink")}/><path d="${past}" class="thread lead"/>`,
    `<path d="${trail([...fast, ...corner, ...slow.toReversed()])}Z" ${fill("pale")} fill-opacity="0.75"/><path d="${trail(curve(rate))}" class="thread guess"/>`,
    line(left, y(goal), width - 6, y(goal), "stem thin"), text(left + 6, y(goal) - 9, `${words.goal} ${plain(goal)}${spec.unit}`, { tone: "strong", bold: true }),
    hit ? line(x(hit), y(near), x(hit), bottom, "cursor") : "",
    `<circle cx="${r1(x(0))}" cy="${r1(y(last))}" r="4.5" class="ink"/>${near <= high ? `<circle cx="${r1(x(mark))}" cy="${r1(y(near))}" r="6" class="accent"/>` : ""}`,
    hit ? text(clamp(x(hit), left + 30, width - 34), bottom + 24, label, { at: "middle", tone: "accent-text", bold: true }) : "",
    ...[[-back, "start"], [0, "middle"], [AHEAD, "end"]].filter(([k]) => !hit || Math.abs(x(k) - x(hit)) > 86).map(([k, anchor]) => text(x(k), bottom + 24, names[k + back], { at: anchor })),
  ];
  const by = `${signed(at, (n) => number(n))}%`;
  return {
    height: bottom + 34, body: parts.join(""),
    answer: { value: hit ? label : words.never, text: hit ? words.forecast({ by, months: hit, goal: plain(goal) + spec.unit, soon: soon && month(soon), late: late && month(late) }) : words.forecastNever({ by, months: AHEAD, value: number(near) + spec.unit }) },
    facts: [[words.now, exact(last) + spec.unit], [words.usual, `${signed(median(rates) * 100, (n) => number(n))}%`], [words.pace, by]],
    control: { min: Math.floor(Math.min(-2, quartile(rates, 0.25) * 100)), max: Math.ceil(Math.max(10, quartile(rates, 0.75) * 250)), step: 0.1, value: at, text: `${by}: ${hit ? label : words.never}`, left: left + 6, right: width - 6, from: (px, py) => { const k = Math.max(1, x.back(px)); return ((Math.max(last * 0.05, y.back(py)) / last) ** (1 / k) - 1) * 100; } },
    key: [words.key.forecast(number(spread * 100))],
  };
}

// The names around a ring: each at its own height, pushed down when the one before is in the way.
function around(items, cx, cy, radius) {
  const placed = items.map((item) => { const [x, y] = polar(cx, cy, radius, item.turn); const side = sideOf(item.turn); return { ...item, x, y: y + 4 + (side === "middle" ? 10 * Math.sign(y - cy) : 0), side }; });
  for (const side of ["start", "end"]) {
    const own = placed.filter((item) => item.side === side).sort((a, b) => a.y - b.y);
    own.forEach((item, index) => { if (index) item.y = Math.max(item.y, own[index - 1].y + 36); });
  }
  return placed;
}

const wrap = (value, width, most) => {
  const lines = [""];
  for (const piece of String(value).match(/[\u2e80-\uffff]|[^\s\u2e80-\uffff]+\s*|\s+/g) || []) {
    if (lines.at(-1) && textWidth((lines.at(-1) + piece).trimEnd()) > width) lines.push("");
    lines[lines.length - 1] += piece;
  }
  // No line is wider than its box, a long single word included.
  return (lines.length <= most ? lines : [...lines.slice(0, most - 1), lines.slice(most - 1).join("")]).map((line) => cut(line.trim(), width));
};
// A line with square turns and rounded corners through the points.
function elbow(points, radius = 7) {
  let out = `M${r1(points[0][0])} ${r1(points[0][1])}`;
  for (let n = 1; n < points.length; n += 1) {
    const [[ax, ay], [bx, by], next] = [points[n - 1], points[n], points[n + 1]];
    const before = Math.hypot(bx - ax, by - ay);
    const after = next ? Math.hypot(next[0] - bx, next[1] - by) : 0;
    const r = next ? Math.min(radius, before / 2, after / 2) : 0;
    if (!r) { out += `L${r1(bx)} ${r1(by)}`; continue; }
    out += `L${r1(bx - ((bx - ax) / before) * r)} ${r1(by - ((by - ay) / before) * r)}Q${r1(bx)} ${r1(by)} ${r1(bx + ((next[0] - bx) / after) * r)} ${r1(by + ((next[1] - by) / after) * r)}`;
  }
  return out;
}

// Several ways through the same steps: where they share a step they meet in one box.
function paths(spec, width, at) {
  const { data, words } = spec;
  const count = data[0].steps.length;
  // Steps run left to right, with room for their longest word, or down the page when that does not fit.
  const room = Math.max(...data.flatMap((route) => route.steps).flatMap((name) => String(name).split(/\s+|(?=[\u2e80-\uffff])/)).map((word) => textWidth(word))) + 17;
  const across = width >= 620 && room <= (width / count) * 0.8;
  const columns = Array.from({ length: count }, (_, step) => {
    const nodes = new Map();
    data.forEach((route, r) => { const name = route.steps[step]; nodes.set(name, [...(nodes.get(name) || []), r]); });
    return [...nodes].map(([name, routes]) => ({ name, routes })).sort((a, b) => sum(a.routes) / a.routes.length - sum(b.routes) / b.routes.length);
  });
  const most = Math.max(...columns.map((nodes) => nodes.length));
  const box = across ? [Math.max(room, Math.min(168, (width / count) * 0.68)), 48] : [Math.min(200, width / most - 12), 48];
  const lane = across ? 68 : width / most;
  const pace = across ? (width - box[0] - 2) / (count - 1) : 104;
  const size = across ? [width, lane * most + 12] : [width, pace * (count - 1) + box[1] + 12];
  const middle = (across ? size[1] : size[0]) / 2;
  const place = (step, n) => { const main = step * pace + (across ? box[0] : box[1]) / 2 + (across ? 1 : 6); const cross = middle + (n - (columns[step].length - 1) / 2) * lane; return across ? [main, cross] : [cross, main]; };
  const shift = (r) => (r - (data.length - 1) / 2) * 6;
  const find = (step, r) => place(step, columns[step].findIndex((node) => node.routes.includes(r)));
  const half = across ? box[0] / 2 : box[1] / 2;
  const line_ = (r) => Array.from({ length: count - 1 }, (_, step) => {
    const [[ax, ay], [bx, by]] = [find(step, r), find(step + 1, r)];
    const [a, b] = across ? [ax + half, bx - half - 7] : [ay + half, by - half - 7];
    const turn = (a + b) / 2 - shift(r);
    const points = across ? [[a, ay + shift(r)], [turn, ay + shift(r)], [turn, by + shift(r)], [b, by + shift(r)]] : [[ax + shift(r), a], [ax + shift(r), turn], [bx + shift(r), turn], [bx + shift(r), b]];
    const [hx, hy] = points[3];
    const head = across ? `M${r1(hx)} ${r1(hy - 4)}l7 4l-7 4z` : `M${r1(hx - 4)} ${r1(hy)}l4 7l4 -7z`;
    const straight = Math.abs(across ? ay - by : ax - bx) < 0.5;
    return `<path d="${elbow(straight ? [points[0], points[3]] : points)}" class="route h${r}"/><path d="${head}" class="a${r}"/>`;
  }).join("");
  const order = [...data.keys()].filter((r) => r !== at);
  const shared = columns.filter((nodes) => nodes.find((node) => node.routes.includes(at)).routes.length > 1).length;
  const met = columns.map((nodes) => nodes.find((node) => node.routes.includes(at))).filter((node) => node.routes.length > 1).map((node) => node.name);
  return {
    height: size[1],
    body: [
      ...order.map((r) => `<g class="off">${line_(r)}</g>`), line_(at),
      ...columns.flatMap((nodes, step) => nodes.map((node, n) => {
        const [x, y] = place(step, n);
        const on = node.routes.includes(at);
        const lines = wrap(node.name, box[0] - 16, 2);
        return tag(x - box[0] / 2, y - box[1] / 2, box[0], box[1], lines.map(esc).join("<br>"), `${node.routes.length > 1 ? "shared" : `h${node.routes[0]}`}${on ? "" : " dim"}${step === count - 1 ? " bold" : ""}`);
      })),
    ].join(""),
    answer: { value: `${shared} / ${count}`, text: words.paths({ name: data[at].name, shared, met }) },
    control: { min: 0, max: data.length - 1, step: 1, value: at, text: `${data[at].name}: ${data[at].steps.join(", ")}`, rows: true, from: (px, py) => {
      const near = columns.flatMap((nodes, step) => nodes.map((node, n) => { const [x, y] = place(step, n); return { node, far: Math.hypot((px - x) / (across ? 2 : 1), py - y) }; })).sort((a, b) => a.far - b.far)[0].node;
      return near.routes.includes(at) ? at : near.routes[0];
    } },
    key: [words.key.paths],
  };
}

// A text with a weight on every word: the words at or above the threshold light up.
function tokens(spec, width, at) {
  const { data, words } = spec;
  const exact = exactly(data.map((item) => item.value));
  const most = Math.max(...data.map((item) => item.value));
  const top = 4;
  const row = 36;
  let [x, y] = [0, top];
  const spots = data.map((item) => {
    const wide = Math.min(width, textWidth(item.text, 16) + 10);
    if (x && x + wide > width) { x = 0; y += row; }
    const spot = { item, x, y, wide };
    x += wide + 2;
    return spot;
  });
  // The line moves in round steps; a clicked word sets it to the step at or below its own weight.
  const step = 10 ** Math.floor(Math.log10(most / 40));
  const under = (value) => Number((Math.floor(value / step + 1e-9) * step).toPrecision(12));
  const reached = (item) => item.value >= at;
  const over = data.filter(reached);
  const best = data.reduce((a, b) => (b.value > a.value ? b : a));
  return {
    height: y + row,
    body: spots.map(({ item, x: left, y: head, wide }) => { const on = reached(item); return tag(left, head, wide, 28, esc(cut(item.text, ((wide - 10) * SMALL) / 16)), on ? `word on" style="--share: ${Math.round(12 + 36 * (item.value / most))}%` : "word"); }).join(""),
    answer: { value: `${over.length} / ${data.length}`, text: words.tokens({ over: over.length, line: plain(at), best: best.text, value: exact(best.value) }) },
    control: { min: 0, max: under(most), step, value: at, text: plain(at), left: 0, right: width, from: (px, py) => under(spots.reduce((a, b) => { const far = (s) => Math.hypot(Math.max(s.x - px, 0, px - s.x - s.wide), Math.max(s.y - py, 0, py - s.y - 28)); return far(b) < far(a) ? b : a; }).item.value) },
    key: [words.key.tokens],
  };
}

function dial(spec, width, at, { hundredths }) {
  const { words } = spec;
  const data = [...spec.data].sort((a, b) => b.value - a.value);
  const { ticks, exact, total } = hundredths(data);
  const owner = ticks.flatMap((count, index) => Array(count).fill(index));
  const pick = owner[at];
  const room = Math.max(40, ...data.map((item) => textWidth(cut(item.name, 96)))) + 24;
  const outer = clamp(Math.min(width / 2 - room, 170), 74, 170);
  const [cx, cy] = [width / 2, outer + 46];
  const starts = ticks.map((count, index) => sum(ticks.slice(0, index)));
  const thick = spec.hues ? outer / 22 : clamp(outer / 75, 1.3, 2.4);
  const names = around(data.map((item, index) => ({ item, index, turn: (starts[index] + ticks[index] / 2) / 100 })), cx, cy, outer * 1.03 + 18);
  const value = exactly(data.map((item) => item.value));
  return {
    height: cy + outer + 54, side: true,
    body: [
      ...owner.map((group, index) => { const on = group === pick; const turn = (index + 0.5) / 100; const [x1, y1] = polar(cx, cy, outer * (on ? 0.64 : 0.74), turn); const [x2, y2] = polar(cx, cy, outer * (on ? 1.03 : 0.96), turn); return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke-width="${r1(thick)}" data-series="${esc(data[group].name)}" class="spoke ${on ? "ink" : `shade${1 - (group % 2)}`} c${group % 6}"/>`; }),
      ...(spec.hues ? [0.79, 0.84, 0.9] : []).map((share, n) => `<circle cx="${r1(cx)}" cy="${cy}" r="${r1(outer * share)}" class="press" stroke-width="${[1, 0.7, 0.9][n]}" stroke-opacity="0.55" stroke-dasharray="${[43, 29, 61][n]} 1"/>`),
      ...Array.from({ length: 10 }, (_, n) => { const [x, y] = polar(cx, cy, outer * 0.58, n / 10); return `<circle cx="${r1(x)}" cy="${r1(y)}" r="1.4" class="faint"/>`; }),
      text(cx, cy + 1, value(data[pick].value), { at: "middle", tone: "strong", extra: "big" }), text(cx, cy + 21, `/ ${number(total)}${spec.unit}`, { at: "middle" }),
      ...names.map(({ item, index, turn, x, y, side }) => { const [ax, ay] = polar(cx, cy, outer * 1.06, turn); const [bx, by] = polar(cx, cy, outer * 1.03 + 11, turn); const tone = index === pick ? "accent-text" : "soft"; return `${line(ax, ay, bx, by, "lead-line")}${text(x, y - 8, cut(item.name, 96), { at: side, tone, bold: index === pick })}${text(x, y + 9, pct(item.value / total), { at: side, tone: index === pick ? tone : "strong", bold: true })}`; }),
    ].join(""),
    answer: { value: pct(data[pick].value / total), text: words.hundred({ name: data[pick].name, ticks: ticks[pick], rank: pick + 1 }) },
    control: { min: 0, max: 99, step: 1, value: at, text: `${data[pick].name}: ${pct(data[pick].value / total)}`, rows: true, from: (px, py) => Math.floor(turnOf(cx, cy, px, py) * 100) },
    key: [words.key.hundred, ...(exact ? [] : [words.key.hundredOff])],
  };
}

const nodesOf = (data) => {
  const totals = new Map();
  for (const { from, to, value } of data) for (const name of [from, to]) totals.set(name, (totals.get(name) || 0) + value);
  return [...totals].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);
};

function links(spec, width, at) {
  const { data, words } = spec;
  const nodes = nodesOf(data);
  const exact = exactly(data.map((item) => item.value));
  const room = Math.max(...nodes.map((node) => textWidth(cut(node.name, 84)))) + 30;
  const outer = clamp(Math.min(width / 2 - room, 180), 80, 180);
  const [cx, cy] = [width / 2, outer + 54];
  const spot = new Map(nodes.map((node, index) => [node.name, { turn: index / nodes.length, at: polar(cx, cy, outer, index / nodes.length) }]));
  const most = Math.max(...data.map((item) => item.value));
  const own = (item) => item.from === nodes[at].name || item.to === nodes[at].name;
  const bend = (item) => { const [[x1, y1], [x2, y2]] = [spot.get(item.from).at, spot.get(item.to).at]; const pull = 0.24; return `M${r1(x1)} ${r1(y1)}Q${r1(cx + ((x1 + x2) / 2 - cx) * pull)} ${r1(cy + ((y1 + y2) / 2 - cy) * pull)} ${r1(x2)} ${r1(y2)}`; };
  const thread = (item, tone) => `<path d="${bend(item)}" stroke-width="${r1(1 + 7 * (item.value / most))}" class="bond ${tone}"/>`;
  const mine = data.filter(own).sort((a, b) => b.value - a.value);
  const other = (item) => (item.from === nodes[at].name ? item.to : item.from);
  const near = new Set(mine.map(other));
  const size = (total) => Math.max(3, (spec.hues ? 24 : 15) * Math.sqrt(total / nodes[0].total));
  return {
    height: cy + outer + 50, side: true,
    body: [
      ...data.filter((item) => !own(item)).map((item) => thread(item, "quiet")), ...mine.map((item) => thread(item, "on")),
      ...nodes.map((node, index) => { const { at: [x, y], turn } = spot.get(node.name); const on = index === at; const r = size(node.total); const side = sideOf(turn); const [lx, ly] = side === "middle" ? polar(cx, cy, outer + r + 14, turn) : [x + (side === "start" ? r + 8 : -r - 8), y]; return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" ${(on ? fill("accent") : member(near.has(node.name) ? "ink" : "pale", index)).replace("bar", "bar solo")}/>${text(lx, ly + 4, cut(node.name, 84), { at: side, tone: on ? "accent-text" : near.has(node.name) ? "strong" : "soft", bold: on })}`; }),
    ].join(""),
    answer: { value: exact(nodes[at].total), unit: spec.unit, text: words.links({ name: nodes[at].name, count: near.size, most: other(mine[0]), value: exact(mine[0].value) + spec.unit }) },
    control: { min: 0, max: nodes.length - 1, step: 1, value: at, text: `${nodes[at].name}: ${exact(nodes[at].total)}`, rows: true, from: (px, py) => Math.round(turnOf(cx, cy, px, py) * nodes.length) % nodes.length },
    key: [words.key.links],
  };
}

function matrix(spec, width, at) {
  const { data, words, times } = spec;
  const known = data.flatMap((item) => item.values).filter((value) => value !== null);
  const exact = exactly(known);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  const left = Math.ceil(Math.min(Math.max(...data.map((item) => textWidth(item.name))), width * 0.3)) + 14;
  const x = scaleOf(0, times.length, left, width);
  const [top, row] = [30, 30];
  const wide = x(1) - x(0);
  const roomy = wide > Math.max(...known.map((value) => textWidth(exact(value)))) + 4;
  const every = Math.ceil((Math.max(...times.map((name) => textWidth(name))) + 10) / wide);
  const column = data.map((item) => ({ name: item.name, value: item.values[at] })).filter((item) => item.value !== null);
  const best = [...column].sort((a, b) => b.value - a.value);
  const mean = sum(column.map((item) => item.value)) / (column.length || 1);
  return {
    height: top + data.length * row + 2,
    body: [
      ...times.map((name, index) => (index === at || (index % every === 0 && Math.abs(index - at) * wide > every * wide * 0.9) ? text((x(index) + x(index + 1)) / 2, 16, name, { at: "middle", tone: index === at ? "accent-text" : "soft", bold: index === at }) : "")),
      ...data.flatMap((item, n) => [text(0, top + n * row + 19, cut(item.name, left - 12)), ...item.values.map((value, index) => {
        if (value === null) return "";
        const shape = `x="${r1(x(index) + 1)}" y="${top + n * row + 2}" width="${r1(Math.max(1, wide - 3))}" height="${row - 4}"`;
        const share = high > low ? (value - low) / (high - low) : 1;
        const on = index === at;
        return `${on && roomy ? "" : `<rect ${shape} class="bar ink flat" fill-opacity="${r1(0.14 + 0.86 * share)}"/>`}${on && roomy ? text((x(index) + x(index + 1)) / 2, top + n * row + 19, exact(value), { at: "middle", tone: "strong", bold: true }) : ""}`;
      })]),
      `<rect x="${r1(x(at))}" y="${top - 2}" width="${r1(wide - 1)}" height="${data.length * row + 2}" rx="3" class="ring"/>`,
    ].join(""),
    answer: { value: column.length ? number(mean) : "—", unit: spec.unit, text: words.matrix({ when: times[at], count: column.length, best: best[0], worst: best.at(-1), show: (value) => exact(value) + spec.unit }) },
    facts: [[words.highest, exact(high) + spec.unit], [words.lowest, exact(low) + spec.unit], [words.cells, String(known.length)]],
    control: { min: 0, max: times.length - 1, step: 1, value: at, text: `${times[at]}: ${column.length ? number(mean) : "—"}`, rows: true, from: (px) => Math.floor(x.back(px)) },
    key: [words.key.matrix],
  };
}

// A cycle (hours, weekdays, months) on a clock face, twelve o'clock first.
function clock(spec, width, at) {
  const { data, words } = spec;
  const exact = exactly(data.map((item) => item.value));
  const count = data.length;
  const most = Math.max(...data.map((item) => item.value));
  const wide = Math.max(...data.map((item) => textWidth(item.name)));
  const outer = clamp(Math.min(width / 2 - wide - 16, 176), 90, 176);
  const inner = outer * 0.34;
  const [cx, cy] = [width / 2, outer + 34];
  const thick = clamp(((2 * Math.PI * inner) / count) * 0.62, 2, 15);
  const every = Math.ceil((wide + 14) / ((2 * Math.PI * (outer + 12)) / count));
  const spoke = (from, to, turn, tone, weight) => { const [x1, y1] = polar(cx, cy, from, turn); const [x2, y2] = polar(cx, cy, to, turn); return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke-width="${r1(weight)}" class="spoke ${tone}"/>`; };
  const item = data[at];
  const fine = ["threads", "hatch"].includes(spec.weave);
  const mean = sum(data.map((entry) => entry.value)) / count;
  return {
    height: cy + outer + 32, side: true,
    body: [
      ...[1, 0.5].map((share) => `<circle cx="${r1(cx)}" cy="${cy}" r="${r1(inner + (outer - inner) * share)}" class="orbit"/>`),
      ...data.map((entry, index) => { const end = inner + (outer - inner) * (entry.value / most); const turn = index / count; const on = index === at; return `${spoke(inner, end, turn, `${on ? "accent" : entry.value >= mean ? "ink" : "pale"} ${spec.weave || ""}`, fine ? 1.6 : thick)}${fine ? (([x, y]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${on ? 5 : 3}" class="${on ? "accent" : entry.value >= mean ? "ink" : "pale"}"/>`)(polar(cx, cy, end, turn)) : ""}`; }),
      ...data.map((entry, index) => { const apart = Math.min(Math.abs(index - at), count - Math.abs(index - at)); if (index !== at && (index % every || apart < every * 0.9 || count - index < every * 0.9 && index)) return ""; const turn = index / count; const [x, y] = polar(cx, cy, outer + 14, turn); return text(x, y + 4, entry.name, { at: sideOf(turn), tone: index === at ? "accent-text" : "soft", bold: index === at }); }),
      text(cx, cy + 7, exact(item.value), { at: "middle", tone: "strong", extra: "big" }),
    ].join(""),
    answer: { value: exact(item.value), unit: spec.unit, text: words.clock({ name: item.name, times: mean ? String(Number((item.value / mean).toPrecision(2))) : null, rank: 1 + data.filter((entry) => entry.value > item.value).length, count }) },
    control: { min: 0, max: count - 1, step: 1, value: at, text: `${item.name}: ${exact(item.value)}`, rows: true, from: (px, py) => Math.round(turnOf(cx, cy, px, py) * count) % count },
    key: [words.key.clock(exact(most) + spec.unit)],
  };
}

// Where the control starts: the largest loss, the end, the busiest day, the usual growth.
const START = {
  funnel: ({ data }) => indexOfMost(data.slice(1).map((item, index) => 1 - item.value / data[index].value)),
  bridge: ({ data }) => data.length,
  calendar: ({ data }) => indexOfMost(data.map((item) => item.y)),
  forecast: ({ data }) => median(ratesOf(data)) * 100,
  dial: () => 0,
  links: () => 0,
  matrix: ({ times }) => Math.floor(times.length / 2),
  paths: () => 0,
  tokens: ({ data }) => Math.max(...data.map((item) => item.value)) / 2,
  clock: ({ data }) => indexOfMost(data.map((item) => item.value)),
};

module.exports = { SHAPES: { funnel, bridge, calendar, forecast, dial, links, matrix, clock, paths, tokens }, START, nodesOf };
