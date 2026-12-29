"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

// Project binding: reuse the original journal builder, but supply the production
// SQLite ledger port used by store-rollback.test.ts. Only seed invokes build().
module.exports = async ({ work, env, withChild, file }) => {
  const test = fs.readFileSync(path.join(work, file), "utf8");
  const boundary = test.indexOf("\ndescribe(");
  assert.ok(boundary > 0, "review journal fixture boundary");
  const fixture = test.slice(0, boundary).replace(/^import .*from 'vite-plus\/test'$/m, "");
  assert.equal(fixture.split("Promise.resolve(createMemoryPort())").length, 2);
  const moduleFile = path.join(work, path.dirname(file), "observe-recovery.mts");
  fs.writeFileSync(moduleFile, `
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { openTradingStore } from '../../service/src/trading/store.ts'
const store = openTradingStore({ path: process.env.DATA_DIR! })
assert.equal(store.status().state, 'ok')
const expect = value => ({ toMatchObject: expected => assert.partialDeepStrictEqual(value, expected) })
${fixture.replace("Promise.resolve(createMemoryPort())", "Promise.resolve(store.ledgerPort)")}
const ledger = process.env.DP_PHASE === 'seed' ? (await build()).ledger :
  createLedger({open: async () => store.ledgerPort, now: () => NOW})
await ledger.ready
await ledger.flush()
const trades = ledger.queryAll({kind:'trades'})
const stats = statsByCurrency(tripsOf(ledger), {clock: utcClock})
const result = {
  ids: trades.map(t => t.id).sort(),
  stats: stats.map(s => ({ currency:s.currency, trades:s.trades, net:money(s.netPnl),
    daily:s.dailyCurve.map(p => [p.day, money(p.equity)]),
    instruments:s.bySymbol.map(p => [p.instrument, money(p.net), p.trades]) }))
}
writeFileSync('recovery.json', JSON.stringify(result))
console.log("DP_READY 0")
setInterval(() => {}, 60000)
`);
  const result = [];
  for (const phase of ["seed", "restart", "repeat", "reset"]) {
    const db = path.join(work, phase === "reset" ? "empty.sqlite" : "journal.sqlite");
    const report = path.join(work, "recovery.json");
    fs.rmSync(report, { force: true });
    await withChild({ command: process.execPath, args: ["--experimental-strip-types", moduleFile] },
      { ...env, DATA_DIR: db, DP_PHASE: phase }, true, pid => {
        const state = JSON.parse(fs.readFileSync(report, "utf8"));
        assert.ok(fs.statSync(db).size > 0);
        if (phase === "seed") {
          assert.ok(state.ids.length && state.stats.length);
          assert.equal(state.ids.length, new Set(state.ids).size);
        } else if (phase === "reset") assert.deepEqual(state, { ids: [], stats: [] });
        else assert.deepEqual(state, result[0].state);
        result.push({ phase, pid, state });
      });
  }
  assert.equal(new Set(result.map(x => x.pid)).size, 4);
  return result;
};
