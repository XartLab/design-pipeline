"use strict";

// The charts of the pack as pure functions of (spec, width, at): the same code draws the first
// picture in Node and every later one in the page while the reader drags. Each returns the SVG markup,
// the computed answer and the control: its range, its value in words and where a pointer lands on it.

const { WORDS, defsOf, SMALL, ROW, esc, r1, pct, sum, clamp, tidy, number, placesOf, exactly, textWidth, step, plain, text, line, scaleOf, ticksOf, rangeOf, isWeekend, timeLabels, cut, signed, median } = require("./marks.cjs");
const { SHAPES, START } = require("./shapes.cjs");

function days(spec, width, at) {
  const { data, words } = spec;
  const top = 34;
  const bottom = 300;
  const values = data.flatMap((day) => [day.y, day.low ?? day.y, day.high ?? day.y]);
  const [low, high] = rangeOf(values);
  const ticks = ticksOf(low, high, 4);
  const left = Math.max(...ticks.map((n) => textWidth(plain(n)))) + 14;
  const x = scaleOf(0, data.length - 1, left + 8, width - 10);
  const y = scaleOf(low, high, bottom, top);
  const gap = (width - left - 18) / Math.max(1, data.length - 1);
  const mean = sum(data.map((day) => day.y)) / data.length;
  const exact = exactly(data.map((day) => day.y));
  const order = data.map((day, index) => index).sort((a, b) => data[b].y - data[a].y);
  const radius = clamp(gap / 3.2, 1.6, 4);
  const labels = [];
  for (const index of order) {
    if (labels.length === 3) break;
    if (labels.every((other) => Math.abs(x(other) - x(index)) > 52)) labels.push(index);
  }
  const day = data[at];
  const parts = [
    ...(gap >= 4 ? data.map((item, index) => line(x(index), top, x(index), bottom, "hair")) : []),
    ...ticks.map((n) => text(left - 8, y(n) + 4, plain(n), { at: "end" })),
    line(left + 8, y(mean), width - 10, y(mean), "dash"),
    ...data.map((item, index) => (item.low === undefined ? "" : line(x(index), y(item.low), x(index), y(item.high), "stem"))),
    `<path d="${data.map((item, index) => `${index ? "L" : "M"}${r1(x(index))} ${r1(y(item.y))}`).join("")}" class="thread"/>`,
    ...data.map((item, index) => `<circle cx="${r1(x(index))}" cy="${r1(y(item.y))}" r="${r1(labels.includes(index) ? radius + 2 : radius)}" class="${isWeekend(item.x) ? "hollow" : "ink"}"/>`),
    ...labels.filter((index) => Math.abs(x(at) - x(index)) > 30).map((index) => text(x(index), y(data[index].y) - 12, exact(data[index].y), { at: "middle", tone: "strong", bold: true })),
    line(x(at), top - 8, x(at), bottom, "cursor"),
    `<circle cx="${r1(x(at))}" cy="${r1(y(day.y))}" r="${r1(radius + 3)}" class="accent"/>`,
    text(clamp(x(at), left + textWidth(exact(day.y)) / 2, width - textWidth(exact(day.y)) / 2 - 2), top - 14, exact(day.y), { at: "middle", tone: "accent-text", bold: true }),
    timeLabels(data.map((item) => item.x), x, bottom + 24),
  ];
  return {
    height: bottom + 36, body: parts.join(""),
    answer: { value: exact(day.y), unit: spec.unit, text: words.days({ name: day.x, change: mean ? (day.y - mean) / Math.abs(mean) : null, rank: 1 + data.filter((item) => item.y > day.y).length, count: data.length }) },
    control: { min: 0, max: data.length - 1, step: 1, value: at, text: `${day.x}: ${exact(day.y)}`, from: (px) => x.back(px), left: x(0), right: x(data.length - 1) },
    key: [words.key.days, ...(gap >= 4 ? [words.key.daysStep] : []), ...(data.some((item) => isWeekend(item.x)) ? [words.key.daysWeekend] : []), ...(data.some((item) => item.low !== undefined) ? [words.key.daysRange] : []), `${words.mean} ${number(mean)}`],
  };
}

// One left column of names and a horizontal scale: the frame of the bar, interval and dot charts.
function rows(spec, width, right) {
  const label = Math.ceil(Math.min(Math.max(...spec.data.map((item) => textWidth(item.name))), width * 0.34));
  const fit = (name) => cut(name, label + 1);
  return { left: label + (spec.type === "picks" ? 28 : 16), end: width - right, fit };
}

function rungs(spec, width, at) {
  const { words } = spec;
  const data = [...spec.data].sort((a, b) => b.value - a.value);
  const most = data[0].value;
  const exact = exactly(data.map((item) => item.value));
  const { left, end, fit } = rows(spec, width, Math.max(...data.map((item) => textWidth(exact(item.value)))) + 16);
  const x = scaleOf(0, most, left, end);
  // Whole things are counted in whole rungs.
  const unit = Math.max(placesOf(data.map((item) => item.value)) ? 0 : 1, step(most, Math.max(5, Math.floor((end - left) / 9))));
  const pitch = x(unit) - x(0);
  const top = 30;
  const bottom = top + data.length * ROW;
  const over = data.filter((item) => item.value >= at);
  const cells = (tone) => `<rect width="${pitch}" height="${ROW}" class="${tone}"/><path d="M0 0V${ROW}M0 ${ROW / 2}H${pitch}" class="press" stroke-width="1.2" stroke-opacity="0.7"/>`; // on cut paper the printed grid does the counting
  const pattern = (id, tone) => `<pattern id="${spec.id}-${id}" patternUnits="userSpaceOnUse" x="${left}" y="${top % ROW}" width="${pitch}" height="${ROW}">${spec.weave === "grid" ? cells(tone) : `<rect x="${r1(pitch * 0.19)}" width="${r1(Math.max(1.5, pitch * 0.62))}" height="${ROW}" class="${tone}"/>`}</pattern>`;
  const parts = [
    `<defs>${pattern("in", "ink")}${pattern("out", "faint")}</defs>`,
    line(x(at), top - 6, x(at), bottom, "cursor"),
    ...data.map((item, index) => {
      const y = top + index * ROW;
      const reached = item.value >= at;
      const beside = x(item.value) + 8;
      const struck = x(at) > beside - 4 && x(at) < beside + textWidth(exact(item.value)) + 4; // the threshold line would cross the number
      return `${text(left - 12, y + 21, fit(item.name), { at: "end", tone: reached ? "strong" : "soft" })}<rect x="${r1(left)}" y="${y + 7}" width="${r1(x(item.value) - left)}" height="${ROW - 14}" data-value="${item.value}" class="rung" fill="url(#${spec.id}-${reached ? "in" : "out"})"/>${text(struck ? x(at) + 6 : beside, y + 21, exact(item.value), { tone: reached ? "strong" : "soft", bold: reached })}`;
    }),
    text(clamp(x(at), left + 4, end), top - 12, plain(at), { at: "middle", tone: "accent-text", bold: true }),
  ];
  return {
    height: bottom + 10, body: parts.join(""),
    answer: { value: `${over.length} / ${data.length}`, text: words.rungs({ count: data.length, over: over.length, line: plain(at) + spec.unit, share: sum(over.map((item) => item.value)) / (sum(data.map((item) => item.value)) || 1) }) },
    control: { min: 0, max: most, step: step(most, 200), value: at, text: plain(at) + spec.unit, from: (px) => x.back(px), left: x(0), right: x(most) },
    key: [`${words.key.rungs} = ${plain(unit)}${spec.unit}`],
  };
}

// 100 ticks by largest remainder, so the whole is always 100 and no share is off by more than one.
function hundredths(data) {
  const total = sum(data.map((item) => item.value));
  const exact = data.map((item) => (item.value / total) * 100);
  const out = exact.map(Math.floor);
  const order = exact.map((value, index) => index).sort((a, b) => (exact[b] % 1) - (exact[a] % 1));
  for (let n = 0; sum(out) < 100; n += 1) out[order[n]] += 1;
  return { ticks: out, exact: exact.every((value) => Math.abs(value - Math.round(value)) < 1e-9), total };
}

function hundred(spec, width, at) {
  const { words } = spec;
  const data = [...spec.data].sort((a, b) => b.value - a.value);
  const { ticks, exact, total } = hundredths(data);
  const owner = ticks.flatMap((count, index) => Array(count).fill(index));
  const pick = owner[at];
  const top = 26;
  const tall = 76;
  const x = scaleOf(0, 100, 4, width - 4);
  const thick = clamp((x(1) - x(0)) * 0.5, 1.5, 5);
  const starts = ticks.map((count, index) => sum(ticks.slice(0, index)));
  // Names sit under the start of their share and move to a lower line when the one before is in the way.
  const ends = [];
  const names = data.map((item, index) => {
    const label = `${item.name} ${pct(item.value / total)}`;
    const wide = textWidth(label) + 18;
    const from = clamp(x(starts[index]), 4, Math.max(4, width - wide));
    let row = ends.findIndex((end) => end <= from);
    if (row < 0) row = ends.length;
    ends[row] = from + wide;
    return text(from, top + tall + 30 + row * 22, label, { tone: index === pick ? "strong" : "soft", bold: index === pick });
  });
  const parts = [
    ...owner.map((group, index) => `<rect x="${r1(x(index) + 1)}" y="${top + (group === pick ? 0 : 14)}" width="${r1(thick)}" height="${tall - (group === pick ? 0 : 14)}" data-series="${esc(data[group].name)}" class="tick ${group === pick ? "ink" : `shade${1 - (group % 2)}`} c${group}"/>`),
    ...Array.from({ length: 11 }, (_, n) => `<circle cx="${r1(x(Math.min(n * 10, 99)) + 1 + thick / 2)}" cy="${top + tall + 9}" r="1.5" style="fill: var(--cp-soft)"/>`),
    `<path d="M${r1(x(at) + 1 + thick / 2)} ${top - 4}l-5 -8h10z" class="accent"/>`,
    ...names,
  ];
  return {
    height: top + tall + 30 + ends.length * 22, body: parts.join(""),
    answer: { value: pct(data[pick].value / total), text: words.hundred({ name: data[pick].name, ticks: ticks[pick], rank: pick + 1 }) },
    control: { min: 0, max: 99, step: 1, value: at, text: `${data[pick].name}: ${pct(data[pick].value / total)}`, from: (px) => Math.floor(x.back(px)), left: x(0) + 1 + thick / 2, right: x(99) + 1 + thick / 2 },
    key: [words.key.hundred, ...(exact ? [] : [words.key.hundredOff])],
  };
}

function interval(spec, width, at) {
  const { data, words } = spec;
  const [low, high] = rangeOf([...data.flatMap((item) => [item.low, item.high]), spec.reference], 6);
  const exact = exactly(data.flatMap((item) => [item.value, item.low, item.high]));
  const value = (item) => `${exact(item.value)} [${exact(item.low)}, ${exact(item.high)}]`;
  const room = Math.max(...data.map((item) => textWidth(value(item)))) + 18;
  const narrow = width < 560;
  const { left, end, fit } = rows(spec, width, narrow ? 12 : room);
  const x = scaleOf(low, high, left, end);
  const top = 30;
  const bottom = top + data.length * ROW;
  const clear = (item) => item.low > at || item.high < at;
  const parts = [
    ...ticksOf(low, high, narrow ? 4 : 6).map((n) => `${line(x(n), top, x(n), bottom, "hair")}${text(x(n), bottom + 20, plain(n), { at: "middle" })}`),
    line(x(at), top - 6, x(at), bottom, "cursor"),
    text(x(at), top - 12, plain(at), { at: "middle", tone: "accent-text", bold: true }),
    ...data.map((item, index) => {
      const y = top + index * ROW + ROW / 2;
      const on = clear(item);
      const cap = (n) => line(x(n), y - 4, x(n), y + 4, "stem");
      return `${text(left - 12, y + 4, fit(item.name), { at: "end", tone: on ? "strong" : "soft" })}${line(x(item.low), y, x(item.high), y, "stem")}${cap(item.low)}${cap(item.high)}<circle cx="${r1(x(item.value))}" cy="${y}" r="5" class="${on ? "ink" : "hollow"}"/>${narrow ? "" : text(width - 2, y + 4, value(item), { at: "end", tone: on ? "strong" : "soft" })}`;
    }),
  ];
  const on = data.filter(clear);
  return {
    height: bottom + 30, body: parts.join(""),
    answer: { value: `${on.length} / ${data.length}`, text: words.interval({ count: data.length, clear: on.length, line: plain(at) + spec.unit, above: on.filter((item) => item.low > at).length, below: on.filter((item) => item.high < at).length }) },
    control: { min: low, max: high, step: step(high - low, 200), value: at, text: plain(at) + spec.unit, from: (px) => x.back(px), left: x(low), right: x(high) },
    key: [words.key.interval],
  };
}


function spread(spec, width, at) {
  const { data, words } = spec;
  const all = data.flatMap((item) => item.values);
  const [low, high] = rangeOf(all, 6);
  const share = (values) => `${values.filter((n) => n >= at).length} / ${values.length}`;
  const { left, end, fit } = rows(spec, width, Math.max(...data.map((item) => textWidth(`${item.values.length} / ${item.values.length}`))) + 22);
  const x = scaleOf(low, high, left + 6, end - 6);
  const top = 30;
  // Dots never overlap: a dot that meets its neighbours moves off the row's middle line, and the radius
  // shrinks until the tallest pile fits the row.
  const pile = (radius) => data.map((item) => {
    const placed = [];
    for (const value of [...item.values].sort((a, b) => a - b)) {
      const px = x(value);
      const near = placed.filter((dot) => px - dot.px < radius * 2);
      let n = 0;
      let dy = 0;
      while (near.some((dot) => Math.hypot(px - dot.px, dy - dot.dy) < radius * 2 - 0.01)) { n += 1; dy = Math.ceil(n / 2) * radius * (n % 2 ? 1 : -1); }
      placed.push({ value, px, dy });
    }
    return placed;
  });
  let radius = 4.5;
  let piles = pile(radius);
  const reach = (groups) => Math.max(...groups.flat().map((dot) => Math.abs(dot.dy))) + radius;
  while (reach(piles) > 46 && radius > 1.5) { radius -= 0.5; piles = pile(radius); }
  const row = Math.max(ROW, reach(piles) * 2 + 14);
  const bottom = top + data.length * row;
  const parts = [
    ...ticksOf(low, high, width < 560 ? 4 : 6).map((n) => `${line(x(n), top, x(n), bottom, "hair")}${text(x(n), bottom + 20, plain(n), { at: "middle" })}`),
    ...data.map((item, index) => {
      const y = top + index * row + row / 2;
      const middle = x(median(item.values));
      return `${text(left - 12, y + 4, fit(item.name), { at: "end", tone: "strong" })}${piles[index].map((dot) => `<circle cx="${r1(dot.px)}" cy="${r1(y + dot.dy)}" r="${radius}" class="${dot.value >= at ? "ink" : "faint"}"/>`).join("")}${line(middle, y - row / 2 + 5, middle, y + row / 2 - 5, "stem")}${text(width - 2, y + 4, share(item.values), { at: "end", tone: "strong", bold: true })}`;
    }),
    line(x(at), top - 6, x(at), bottom, "cursor"),
    text(x(at), top - 12, plain(at), { at: "middle", tone: "accent-text", bold: true }),
  ];
  const over = all.filter((n) => n >= at).length;
  return {
    height: bottom + 30, body: parts.join(""),
    answer: { value: pct(over / all.length), text: words.spread({ count: all.length, over, line: plain(at) + spec.unit }) },
    control: { min: low, max: high, step: step(high - low, 200), value: at, text: plain(at) + spec.unit, from: (px) => x.back(px), left: x(low), right: x(high) },
    key: [words.key.spread],
  };
}

function multiples(spec, width, at) {
  const { data, words, times } = spec;
  const gap = width < 560 ? 20 : 28;
  const columns = clamp(Math.floor((width + gap) / 170), 1, Math.min(4, data.length));
  const exact = exactly(data.flatMap((item) => item.values));
  const cell = (width - gap * (columns - 1)) / columns;
  const tall = 86;
  const block = tall + 52;
  const [low, high] = rangeOf(data.flatMap((item) => item.values), 3);
  const order = [...data].sort((a, b) => b.values[at] - a.values[at]);
  const lead = order[0];
  const rowsOf = Math.ceil(data.length / columns);
  const x = scaleOf(0, times.length - 1, 4, cell - 4);
  const parts = data.map((item, index) => {
    const left = (index % columns) * (cell + gap);
    const top = Math.floor(index / columns) * block + 34;
    const y = scaleOf(low, high, top + tall, top);
    const on = item === lead;
    const points = item.values.map((value, n) => `${n ? "L" : "M"}${r1(left + x(n))} ${r1(y(value))}`).join("");
    return `${text(left + 4, top - 14, item.name, { tone: on ? "strong" : "soft", bold: on })}${text(left + cell - 4, top - 14, exact(item.values[at]), { at: "end", tone: on ? "accent-text" : "strong", bold: true })}${line(left + 4, top + tall, left + cell - 4, top + tall, "hair")}${line(left + 4, top, left + cell - 4, top, "hair")}<path d="${points}" class="thread${on ? " lead" : ""}"/>${line(left + x(at), top, left + x(at), top + tall, on ? "cursor" : "cursor thin")}<circle cx="${r1(left + x(at))}" cy="${r1(y(item.values[at]))}" r="4" class="${on ? "accent" : "ink"}"/>`;
  });
  const bottom = rowsOf * block;
  const second = order[1];
  return {
    height: bottom + 14, body: `${parts.join("")}${text(4, bottom + 8, times[0])}${text(cell - 4, bottom + 8, times.at(-1), { at: "end" })}`,
    answer: { value: exact(lead.values[at]), unit: spec.unit, text: words.multiples({ when: times[at], name: lead.name, second: second?.name, gap: second ? exact(lead.values[at] - second.values[at]) + spec.unit : null }) },
    control: { min: 0, max: times.length - 1, step: 1, value: at, text: `${times[at]}: ${lead.name} ${exact(lead.values[at])}`, from: (px) => x.back(px % (cell + gap)), left: 6, right: width - 6 },
    key: [words.key.multiples, `${plain(low)}–${plain(high)}${spec.unit}`],
  };
}


// Two values per row on one scale, each on a track that shows the whole scale, and their difference.
function pairs(spec, width, at) {
  const { data, words, series } = spec;
  const exact = exactly(data.flatMap((item) => [item.a, item.b]));
  const gapOf = (item) => signed(Number((item.a - item.b).toFixed(6)), exact);
  const unit = spec.unit === "%" ? words.points : spec.unit; // two percentages differ by points, not by percent
  const numbers = Math.max(...data.flatMap((item) => [textWidth(exact(item.a)), textWidth(exact(item.b))]));
  const { left, end, fit } = rows(spec, width, Math.max(...data.map((item) => textWidth(gapOf(item)))) + numbers + 30);
  const most = Math.max(...data.flatMap((item) => [item.a, item.b]));
  const x = scaleOf(0, most, left, end);
  const row = 46;
  const top = 34;
  const bar = (item, key, y, on) => `<rect x="${left}" y="${y}" width="${r1(end - left)}" height="14" class="track"/><rect x="${left}" y="${y}" width="${r1(x(item[key]) - left)}" height="14" data-value="${item[key]}" class="bar ${key === "a" ? "ink" : "pale"}"/>${text(end + 8, y + 12, exact(item[key]), { tone: on ? "strong" : "soft" })}`;
  const second = left + 20 + textWidth(series[0]) + 24;
  const parts = [
    `<rect x="${left}" y="6" width="12" height="12" class="ink"/>${text(left + 18, 17, series[0], { tone: "strong" })}<rect x="${r1(second)}" y="6" width="12" height="12" class="pale"/>${text(second + 18, 17, series[1], { tone: "strong" })}`,
    ...data.map((item, index) => {
      const y = top + index * row;
      const on = index === at;
      return `${on ? `<rect x="0" y="${y}" width="3" height="${row - 8}" class="accent"/>` : ""}${text(left - 12, y + 24, fit(item.name), { at: "end", tone: on ? "strong" : "soft", bold: on })}${bar(item, "a", y + 4, on)}${bar(item, "b", y + 20, on)}${text(width - 2, y + 24, gapOf(item), { at: "end", tone: on ? "accent-text" : "strong", bold: true })}`;
    }),
  ];
  const item = data[at];
  return {
    height: top + data.length * row, body: parts.join(""),
    answer: { value: gapOf(item), unit, text: words.pairs({ name: item.name, one: series[0], two: series[1], a: exact(item.a) + spec.unit, b: exact(item.b) + spec.unit }) },
    control: { min: 0, max: data.length - 1, step: 1, value: at, text: `${item.name}: ${gapOf(item)} ${unit}`, rows: true, from: (px, py) => Math.floor((py - top) / row) },
    key: [words.key.pairs + (unit ? ` (${unit.trim()})` : "")],
  };
}

// A distribution, a window to move over it, and records from inside the window in their own words.
function evidence(spec, width, at) {
  const { words } = spec;
  const data = [...spec.data].sort((a, b) => a.value - b.value);
  const [low, high] = rangeOf(data.map((item) => item.value), 8);
  const size = step(high - low, 40);
  const count = Math.round((high - low) / size);
  const binOf = (value) => Math.min(count - 1, Math.floor((value - low) / size + 1e-9));
  const bins = Array(count).fill(0);
  for (const item of data) bins[binOf(item.value)] += 1;
  const span = Math.max(1, Math.round(count / 7)); // the window, in whole bins
  const first = clamp(Math.round((at - low) / size - span / 2), 0, count - span);
  const inside = data.filter((item) => binOf(item.value) >= first && binOf(item.value) < first + span);
  const most = Math.max(...bins);
  const x = scaleOf(0, count, 4, width - 4);
  const top = 12;
  const bottom = 190;
  const y = scaleOf(0, most, bottom, top + 10);
  const exact = exactly(data.map((item) => item.value));
  const shown = 4;
  const picks = inside.length <= shown ? inside : Array.from({ length: shown }, (_, n) => inside[Math.round((n * (inside.length - 1)) / (shown - 1))]);
  const list = bottom + 62;
  const middle = x(first + span / 2);
  const room = Math.max(...data.map((item) => textWidth(exact(item.value)))) + 18;
  const edge = (n) => plain(tidy(low + n * size, size));
  const parts = [
    ...bins.map((n, index) => (n ? `<rect x="${r1(x(index) + 1)}" y="${r1(y(n))}" width="${r1(Math.max(1, x(1) - x(0) - 2))}" height="${r1(bottom - y(n))}" data-value="${n}" class="bar ${index >= first && index < first + span ? "ink" : "faint"}"/>` : "")),
    line(4, bottom, width - 4, bottom, "hair"),
    ...ticksOf(low, high, width < 560 ? 4 : 8).map((n) => text(clamp(x((n - low) / size), 4, width - 4), bottom + 20, plain(n), { at: n === low ? "start" : n === high ? "end" : "middle" })),
    `<rect x="${r1(x(first))}" y="${top - 6}" width="${r1(x(first + span) - x(first))}" height="${bottom - top + 6}" class="window"/>`,
    `<path d="M${r1(middle)} ${bottom + 28}V${list - 12}" class="window"/><path d="M${r1(middle)} ${list - 6}l-4 -7h8z" class="accent"/>`,
    `<rect x="1" y="${list}" width="${width - 2}" height="${shown * 30 + 14}" class="window"/>`,
    ...picks.map((item, index) => `${text(14, list + 27 + index * 30, exact(item.value), { tone: "accent-text", bold: true })}${text(14 + room, list + 27 + index * 30, cut(item.text, width - room - 28), { tone: "strong" })}`),
  ];
  return {
    height: list + shown * 30 + 16, body: parts.join(""),
    answer: { value: pct(inside.length / data.length), text: words.evidence({ low: edge(first), high: edge(first + span) + spec.unit, count: inside.length, all: data.length }) },
    control: { min: low + (span * size) / 2, max: high - (span * size) / 2, step: size, value: low + (first + span / 2) * size, text: `${edge(first)}–${edge(first + span)}${spec.unit}: ${inside.length}`, from: (px) => low + x.back(px) * size, left: x(span / 2), right: x(count - span / 2) },
    key: [words.key.evidence],
  };
}

// A short ranked list whose picked row draws the figure above it.
function picks(spec, width, at) {
  const { words, times } = spec;
  const data = [...spec.data].sort((a, b) => b.value - a.value);
  const item = data[at];
  const exact = exactly(data.map((entry) => entry.value));
  const { left, end, fit } = rows(spec, width, Math.max(...data.map((entry) => textWidth(exact(entry.value)))) + 18);
  const all = data.flatMap((entry) => entry.values);
  const [low, high] = rangeOf(all, 3);
  const top = 16;
  const bottom = 166;
  const x = scaleOf(0, times.length - 1, 4, width - 4);
  const y = scaleOf(low, high, bottom, top);
  const path = (values) => values.map((value, n) => `${n ? "L" : "M"}${r1(x(n))} ${r1(y(value))}`).join("");
  const list = bottom + 46;
  const bar = scaleOf(0, data[0].value || 1, left, end);
  const last = item.values.at(-1);
  const parts = [
    line(4, bottom, width - 4, bottom, "hair"),
    ...data.filter((entry) => entry !== item).map((entry) => `<path d="${path(entry.values)}" class="thread quiet"/>`),
    `<path d="${path(item.values)}" class="thread lead"/><circle cx="${r1(x(times.length - 1))}" cy="${r1(y(last))}" r="4.5" class="accent"/>`,
    text(4, bottom + 20, times[0]), text(width - 4, bottom + 20, times.at(-1), { at: "end" }),
    ...data.map((entry, index) => {
      const row = list + index * ROW;
      const on = index === at;
      return `${on ? `<rect x="0" y="${row + 4}" width="3" height="${ROW - 8}" class="accent"/>` : ""}${text(12, row + 21, fit(entry.name), { tone: on ? "strong" : "soft", bold: on })}<rect x="${left}" y="${row + 11}" width="${r1(end - left)}" height="12" class="track"/><rect x="${left}" y="${row + 11}" width="${r1(bar(entry.value) - left)}" height="12" data-value="${entry.value}" class="bar ${on ? "ink" : "pale"}"/>${text(width - 2, row + 21, exact(entry.value), { at: "end", tone: "strong", bold: on })}`;
    }),
  ];
  return {
    height: list + data.length * ROW + 4, body: parts.join(""),
    answer: { value: exact(item.value), unit: spec.unit, text: words.picks({ name: item.name, count: data.length, rank: 1 + data.filter((entry) => entry.value > item.value).length, note: item.note }) },
    control: { min: 0, max: data.length - 1, step: 1, value: at, text: `${item.name}: ${exact(item.value)}`, rows: true, from: (px, py) => (py < list ? at : Math.floor((py - list) / ROW)) },
    key: [words.key.picks],
  };
}

const CHARTS = { days, rungs, hundred, pairs, picks, evidence, interval, spread, multiples, ...SHAPES };

// Where the control starts when the spec does not say: the highest day, the mean, the widest gap.
function startOf(spec) {
  if (START[spec.type]) return START[spec.type](spec);
  if (spec.type === "days") return spec.data.reduce((best, day, index) => (day.y > spec.data[best].y ? index : best), 0);
  if (spec.type === "rungs") return sum(spec.data.map((item) => item.value)) / spec.data.length;
  if (spec.type === "interval") return spec.reference;
  if (spec.type === "spread") return median(spec.data.flatMap((item) => item.values));
  if (spec.type === "evidence") return median(spec.data.map((item) => item.value));
  if (spec.type === "pairs") return spec.data.reduce((best, item, index) => (Math.abs(item.a - item.b) > Math.abs(spec.data[best].a - spec.data[best].b) ? index : best), 0);
  return spec.type === "multiples" ? spec.times.length - 1 : 0;
}

function draw(raw, { width, at } = {}) {
  const spec = { unit: "", reference: 0, id: "chart", ...raw, words: WORDS[raw.lang || "zh"] };
  const wide = Math.max(280, Math.round(width || 900));
  const given = at === undefined ? spec.at ?? (spec.type === "interval" ? spec.reference : undefined) : undefined;
  const start = at ?? given ?? startOf(spec);
  const first = CHARTS[spec.type](spec, wide, startOf(spec), { hundredths });
  const { min, max, step: by } = first.control;
  // The slider's own steps, so a drag and an arrow key reach the same values. A line the author set stays put.
  const value = given !== undefined && ["rungs", "interval", "spread", "tokens"].includes(spec.type) ? clamp(given, min, max) : clamp(tidy(min + Math.round((start - min) / by) * by, by), min, max);
  const out = CHARTS[spec.type](spec, wide, value, { hundredths });
  return { ...out, width: wide, svg: `<svg width="${wide}" height="${Math.ceil(out.height)}" viewBox="0 0 ${wide} ${Math.ceil(out.height)}" role="img" aria-label="${esc(`${spec.title} ${out.answer.value}, ${out.answer.text}`)}">${defsOf(spec)}${out.body}</svg>` };
}

module.exports = { CHARTS, WORDS, draw, esc, hundredths, startOf };
