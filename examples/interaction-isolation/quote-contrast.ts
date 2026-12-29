// Appended only to the disposable aggregate-book suite. This port knows the
// project's input format and read APIs. It supplies neither rules nor selectors.
import { writeFileSync } from "node:fs"
import { BookStream, bookFrame } from "../../order-book/book-model"

it("isolated stream contrast", () => {
  const main = { ...loadSimDirectory({ now }).instruments[0]!, category: "crypto" as const,
    product: "spot" as const, base: "AAA", quote: "QQQ", tickSize: 1, venue: "A", unitOfMeasure: "AAA" }
  const peer = { ...main, venue: "B" }
  expect(comparableBooks(main, peer)).toBe(true)
  expect(comparableBooks(main, { ...peer, quote: "USD" })).toBe(false)
  expect(comparableBooks(main, { ...peer, delaySeconds: 1 })).toBe(false)
  expect(comparableBooks(main, main)).toBe(false)

  const origins = new Set<string>()
  function replay(reverse = false, drop = false, stale = false) {
    const channels = [main, peer].map(({venue}) => ({source: venue, symbol: main.base + main.quote + "." + venue}))
    if (reverse) channels.reverse()
    const wire = wireFeed()
    const subscribe = wire.subscribeDepth!.bind(wire)
    const depth = vi.spyOn(wire, "subscribeDepth").mockImplementation((...args) => {
      // Only save relative production locations, never a raw stack.
      for (const match of (new Error().stack || "").replaceAll("\\", "/").matchAll(/(?:^|[ /()])(src\/[\w./-]+\.tsx?):(\d+):\d+/gm))
        if (!match[1]!.includes(".test.")) origins.add(match[1] + ":" + match[2])
      return subscribe(...args)
    })
    const feed = aggregateBook(channels, () => wire)!
    const stream = new BookStream(1, 0)
    const painted = new BookStream(1, 0)
    const pending: DepthUpdate[] = []
    const samples: unknown[] = []
    let intervention: string | undefined
    const stop = feed.subscribeDepth!({ symbol: channels[0]!.symbol }, packet => {
      stream.changes.record(stream.depth, packet)
      stream.depth.apply(packet)
      pending.push(packet)
      if (stale && samples.length === 1) {
        intervention = "staleProjection"
        return
      }
      for (const next of pending.splice(0)) {
        painted.changes.record(painted.depth, next)
        painted.depth.apply(next)
      }
    }, on => { if (!on) { stream.disconnect(); painted.disconnect() } })
    const lane = (id: string) => depth.mock.calls.find(([x]) => x.symbol === channels.find(c => c.source === id)!.symbol)!
    let time = now()
    const sources = new Map()
    function push(id: string, bid: number, ask: number, amount = 2, snapshot = true) {
      const data = { bids: [{price: bid, amount}], asks: [{price: ask, amount: 3}] }
      sources.set(id, {id, entity: [main.base, main.quote, main.product].join("/"), unit: main.quote + "/" + main.base, data})
      const packet = { ...data, time: ++time, snapshot }
      if (drop && samples.length === 1) intervention = "lostUpdate"
      else lane(id)[1](packet)
    }
    const model = () => ({bestBid: stream.depth.bestBid(), bestAsk: stream.depth.bestAsk()})
    const view = () => {
      const frame = bookFrame(painted, {layout:"vertical",mode:"both",emptyLevels:false}, 1, 10, 0)
      return {bids: frame?.bids.map(r => r.price), asks: frame?.asks.map(r => r.price)}
    }
    function read() {
      samples.push({sources: [...sources.values()], model: model(), projection: view(), intervention})
      intervention = undefined
    }
    const first = () => push("A", 101, 106)
    const second = () => push("B", 99, 104)
    try {
      const empty = {bestBid:null, bestAsk:null}
      expect(model()).toEqual(empty)
      ;(reverse ? second : first)()
      expect(model()).toEqual(empty)
      ;(reverse ? first : second)()
      read()
      push("B", 102, 105); read()
      push("B", 102, 105, 17); read()
      push("A", 103, 106); read()
      push("A", 103, 104); read()
      push("B", 102, 105); read()
      push("A", 101, 104); read()
      push("A", 101, 106); read()
      push("B", 102, 107); read()
      push("B", 99, 107); read()
      lane("B")[2]?.(false)
      expect(model()).toEqual(empty)
      lane("B")[2]?.(true)
      push("B", 98, 103, 2, false)
      expect(model()).toEqual(empty)
      push("B", 98, 103)
      read()
      return samples
    } finally {
      stop()
      depth.mockRestore()
    }
  }
  writeFileSync("contrast.json", JSON.stringify({
    dimensions: {price: main.quote + "/" + main.base, amount: main.base},
    samples: replay(), reversed: replay(true),
    faults: {lostUpdate: replay(false, true), staleProjection: replay(false, false, true)}, origins: [...origins]}))
})
