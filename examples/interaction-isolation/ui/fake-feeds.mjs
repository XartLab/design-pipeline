// Reuse the target's two offline transports. Only the book inputs are synthetic here.
function book(bid, ask, qty) {
  if (!(Number.isFinite(bid) && Number.isFinite(ask) && bid > 2 && ask > bid))
    throw Error("invalid synthetic book");
  const side = (price, step) => [0, 1, 2].map((i) => [String(price + step * i), String(qty + i)]);
  return { bids: side(bid, -1), asks: side(ask, 1) };
}
function delta(previous, next) {
  function side(key) {
    const deleted = previous[key]
      .filter((row) => !next[key].some((x) => x[0] === row[0]))
      .map(([price]) => [price, "0"]);
    return [...deleted, ...next[key]];
  }
  return { bids: side("bids"), asks: side("asks") };
}
export async function fakeFeeds(load) {
  const { createFakeBinance } = await load("packages/service/src/dev/fake-binance.ts");
  const { startFakeOkx } = await load("packages/service/src/dev/fake-okx.ts");
  const binance = await createFakeBinance();
  const instrument = {
    symbol: "BTCUSDT",
    baseAsset: "BTC",
    quoteAsset: "USDT",
    status: "TRADING",
    isSpotTradingAllowed: true,
    filters: [
      { filterType: "PRICE_FILTER", tickSize: "0.01" },
      { filterType: "LOT_SIZE", minQty: "0.00001", stepSize: "0.00001" },
    ],
  };
  const ticker = {
    symbol: "BTCUSDT",
    lastPrice: "103",
    openPrice: "100",
    highPrice: "108",
    lowPrice: "95",
    volume: "20",
    quoteVolume: "2060",
    closeTime: Date.now(),
  };
  for (const [product, prefix] of [
    ["spot", "/api/v3"],
    ["perp", "/fapi/v1"],
  ]) {
    const values = (row) => (product === "spot" ? [row] : []);
    binance.on(product, prefix + "/exchangeInfo", { body: { symbols: values(instrument) } });
    binance.on(product, prefix + "/ticker/24hr", { body: values(ticker) });
    for (const path of ["klines", "aggTrades"])
      binance.on(product, prefix + "/" + path, { body: [] });
  }
  const okx = await startFakeOkx().catch(async (e) => {
    await binance.close();
    throw e;
  });
  let primary = book(101, 106, 3);
  let secondary = book(99, 104, 7);
  let sequence = 100;
  let gate;
  function holdDepth() {
    if (gate) throw Error("Depth is already held");
    let resume;
    const pending = new Promise((resolve) => {
      resume = resolve;
    });
    gate = pending;
    return () => {
      if (gate === pending) {
        resume();
        gate = undefined;
      }
    };
  }
  binance.on("spot", "/api/v3/depth", async () => {
    await gate;
    return { body: { lastUpdateId: sequence, ...primary } };
  });
  okx.setBook("BTC-USDT", secondary.bids, secondary.asks);
  function updateOkx(bid, ask) {
    const next = book(bid, ask, 7);
    okx.updateBook("BTC-USDT", delta(secondary, next));
    secondary = next;
  }
  function updateBinance(bid, ask) {
    const next = book(bid, ask, 3);
    const { bids: b, asks: a } = delta(primary, next);
    primary = next;
    ++sequence;
    const stream = "btcusdt@depth@100ms";
    for (const socket of binance.sockets("spot"))
      if (socket.streams.has(stream))
        socket.push(stream, {
          e: "depthUpdate",
          E: Date.now(),
          s: "BTCUSDT",
          U: sequence,
          u: sequence,
          b,
          a,
        });
  }
  return {
    snapshot: () => structuredClone({ BINANCE: primary, OKX: secondary }),
    binance,
    okx,
    holdDepth,
    updateOkx,
    updateBinance,
    close: () => Promise.all([binance.close(), okx.close()]),
  };
}
