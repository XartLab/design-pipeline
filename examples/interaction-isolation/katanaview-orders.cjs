"use strict";
const fs = require("node:fs");
const path = require("node:path");
const base = require("./katanaview.cjs");

// Append one diagnostic only to the disposable copy, in the same lexical scope
// as the native factories. The original 79 tests and product code stay intact.
function instrument(work) {
  const file = "packages/ledger/src/order-trace.test.ts";
  const output = path.join(work, "orders.json");
  const check = "diagnostic: order trace identity and price sensitivity";
  fs.appendFileSync(path.join(work, file), `
import { isDeepStrictEqual } from 'node:util'
import { writeFileSync } from 'node:fs'
it(${JSON.stringify(check)}, () => {
  function sample(other: string, selected: string, price: string) {
    const instrument = 'BTC/USD'
    // A hypothetical extension to the intent, never treated as a product event.
    const extension = { instrument, rfq: { quotes: [{ lp: other, price: '100' }, { lp: selected, price: '101' }], selected } }
    const input = intent(extension)
    input.request.qty = '1'
    return traceOrder('o1', {
      orders: [order('o1', { instrument, qty: '1', filledQty: '1', avgPrice: price, intentId: input.id })],
      intents: new Map([[input.id, input]]),
      trades: [{ ...trade('t1', 'o1', '1', price, 1200), instrument }],
      specs: new Map([[instrument, { ref: instrument, kind: 'spot', contractSize: '1' } as InstrumentSpec]]),
    })!
  }
  const baseline = sample('A', 'B', '101')
  const identities = sample('X', 'Y', '101')
  const price = sample('A', 'B', '102')
  expect(baseline.fills[0].price).toBe('101')
  expect(price.fills[0].price).toBe('102')
  const events = baseline.steps.map(step => {
    const common = { kind: step.stage, order: baseline.order.id }
    if (step.stage === 'fill') return { ...common, fill: step.fill.tradeId, price: step.fill.price }
    if (step.stage === 'ledger') return { ...common, count: step.count, qty: step.qty }
    return common
  })
  writeFileSync(${JSON.stringify(output)}, JSON.stringify([...events,
    { kind: 'contrast', input: 'provider-extension', changed: !isDeepStrictEqual(baseline, identities) },
    { kind: 'contrast', input: 'fill-price', changed: !isDeepStrictEqual(baseline, price) },
  ]))
})
`);
  return rows => {
    const row = rows.find(item => item.file === file);
    row.traces = [{ check, events: JSON.parse(fs.readFileSync(output, "utf8")) }];
  };
}
exports.prepare = options => base.prepare({ ...options, instrument: options.trace ? instrument : undefined });
