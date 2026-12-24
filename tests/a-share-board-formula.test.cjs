"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { compile, backtest } = require("../examples/a-share-board/formula.js");

const bars = (c, extra = {}) => ({ c, o: c, h: c, l: c, v: c.map(() => 1000), ...extra });
const run = (src, c, extra) => [...compile(src)(bars(c, extra))];

test("moving averages, references and crosses only look backwards", () => {
  assert.deepEqual(run("MA(C,3)", [1, 2, 3, 4]).slice(2), [2, 3]);
  assert.ok(Number.isNaN(run("MA(C,3)", [1, 2, 3])[1]));
  assert.deepEqual(run("REF(C,1)", [5, 6, 7]).slice(1), [5, 6]);
  assert.deepEqual(run("CROSS(C,2)", [1, 3, 4, 1, 3]).slice(1), [1, 0, 0, 1]);
  const src = "DIF:=EMA(C,3)-EMA(C,6);CROSS(DIF,EMA(DIF,2)) OR C>REF(HHV(H,3),1)";
  const c = [5, 4, 6, 7, 5, 8, 9, 3, 4, 10];
  assert.deepEqual(run(src, c).slice(0, 7), run(src, c.slice(0, 7)));
});

test("operator precedence and case follow the usual formula syntax", () => {
  assert.deepEqual(run("c>1+1*2 and not c>5 or c=1", [1, 3, 4, 6]), [1, 0, 1, 0]);
  assert.deepEqual(run("-C+10>5", [4, 6]), [1, 0]);
  assert.deepEqual(run("NOT(C>10)+1", [9, 11]), [2, 1]);
  assert.deepEqual(run("NOT (C>10) AND C>5", [9, 11, 4]), [1, 0, 0]);
  assert.deepEqual(run("REF(C,0)", [5, 6]), [5, 6]);
});

test("unknown history never counts as a match", () => {
  const matches = (src, c) => run(src, c).map((v) => (v ? 1 : 0));
  assert.deepEqual(matches("C>MA(C,3)", [9, 9, 9, 10]), [0, 0, 0, 1]);
  assert.deepEqual(matches("NOT C>MA(C,3)", [9, 9, 9, 10, 9]), [0, 0, 1, 0, 1]);
  assert.deepEqual(matches("C<>REF(C,1)", [9, 9, 10]), [0, 0, 1]);
  assert.deepEqual(matches("NOT(C>REF(C,1) AND C>1)", [9, 9, 10]), [0, 1, 0]);
  assert.deepEqual(matches("C>REF(C,1) OR C>8", [9, 9]), [1, 1]);
  assert.ok(Number.isNaN(run("HHV(REF(C,1),3)", [1, 2, 3, 4])[2]));
  assert.deepEqual(matches("NOT EVERY(C>REF(C,1),2)", [1, 2, 3, 3]), [0, 0, 0, 1]);
  assert.deepEqual(matches("NOT EXIST(C>REF(C,1),2)", [3, 3, 3, 4]), [0, 0, 1, 0]);
  assert.deepEqual(matches("COUNT(C>REF(C,1),2)<1", [3, 3, 3, 4]), [0, 0, 1, 0]);
  assert.deepEqual(matches("NOT CROSS(C,MA(C,2))", [3, 3, 3, 4]), [0, 0, 1, 0]);
  assert.deepEqual(matches("EVERY(C>REF(C,1),2)", [3, 2, 1, 4]), [0, 0, 0, 0]);
});

test("mistakes are reported in words", () => {
  for (const [src, message] of [["C>MA(C,5", /右括号/], ["C>XYZ", /不认识/], ["FOO(C)", /没有/], ["MA(C)", /2 个参数/], ["MA(C,0)", /整数/], ["REF(C,-1)>C", /整数/], ["C>1 C>2", /AND/], ["A:=C;", /条件/], ["C:=1;C>0", /固定/], ["", /条件/], ["C>#", /看不懂/]]) assert.throws(() => compile(src), message, src);
});

const list = (o, c) => [{ o, c, h: c, l: o, v: o.map(() => 1000) }];
const base = { from: 1, to: 5, cash: 100000, slots: 1, sell: [[0, 0, 0, 0, 0, 0]] };

test("a signal at the close trades at the next open, with fees and tax", () => {
  const r = backtest({ ...base, list: list([10, 10, 10, 11, 12, 12], [10, 10, 10.5, 11.5, 12, 12]), buy: [[0, 1, 0, 0, 0, 0]], sell: [[0, 0, 0, 1, 0, 0]] });
  assert.equal(r.trades.length, 1);
  const [t] = r.trades;
  assert.deepEqual([t.in, t.out, t.buy, t.sell, t.n], [2, 4, 10, 12, 9900]);
  const paid = 99000 + 99000 * 0.00025, got = 118800 * (1 - 0.00025 - 0.0005);
  assert.ok(Math.abs(t.gain - (got - paid)) < 1e-6);
  assert.ok(Math.abs(r.equity.at(-1) - (100000 + t.gain)) < 1e-6);
});

test("a stock that opens at its limit cannot be bought, and one at its floor cannot be sold", () => {
  const up = backtest({ ...base, list: list([10, 10, 11, 11, 11, 11], [10, 10, 11, 11, 11, 11]), buy: [[0, 1, 0, 0, 0, 0]] });
  assert.deepEqual([up.trades.length, up.missed, up.open.length], [0, 1, 0]);
  const down = backtest({ ...base, list: list([10, 10, 10, 9, 8.5, 8.5], [10, 10, 10, 9, 8.5, 8.5]), buy: [[0, 1, 0, 0, 0, 0]], hold: 1 });
  assert.equal(down.trades[0].out, 4);
});

test("positions still held count towards the win rate", () => {
  const r = backtest({ ...base, list: list([10, 10, 10, 11, 12, 12], [10, 10, 11, 12, 12, 13]), buy: [[0, 1, 0, 0, 0, 0]], stop: 0.08 });
  assert.deepEqual([r.trades.length, r.open.length, r.count, r.win], [0, 1, 1, 100]);
  assert.ok(r.up > 25);
});

test("a signal on the day before the window opens is traded on its first day", () => {
  const r = backtest({ ...base, list: list([10, 10, 10, 10, 10, 10], [10, 10, 10, 10, 10, 10]), buy: [[1, 0, 0, 0, 0, 0]] });
  assert.equal(r.open[0].in, 1);
});

test("money and drawdown add up", () => {
  const r = backtest({ ...base, list: list([10, 10, 10, 10, 10, 10], [10, 10, 12, 9, 10, 10]), buy: [[0, 1, 0, 0, 0, 0]] });
  assert.equal(r.open.length, 1);
  assert.ok(Math.abs(r.dd - (1 - r.equity[2] / r.equity[1]) * 100) < 1e-9);
  assert.ok(Math.abs(r.equity.at(-1) - 100000 - r.open[0].gain) < 1e-6);
});
