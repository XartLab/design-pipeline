// Transport and evidence for one isolated synthetic account. No order submission
// interface. The private fixture determines the role. This observer checks it against the public book.
const pick = (row, names) => Object.fromEntries(names.split(" ").map(k => [k,row[k]]));
const positive = value => Number.isFinite(value) && value > 0;

// Compare the request with the single-level public book at its arrival. Neither
// the last trade nor an order flag or fill flag participates in the comparison.
export function atBook(order, quote) {
  const buy = order.side === "buy", px = Number(order.px), sz = Number(order.sz);
  if (order.instId !== quote?.instId || (!buy && order.side !== "sell") ||
      !positive(px) || !Number.isSafeInteger(sz) || sz < 1 ||
      ![quote.bid,quote.ask,quote.bidSize,quote.askSize].every(positive) || quote.bid >= quote.ask)
    throw Error("unscoped limit or book");
  const touches = buy ? px >= quote.ask : px <= quote.bid;
  const available = touches ? Math.min(sz,buy ? quote.askSize : quote.bidSize) : 0;
  return {available, marketability:available === 0 ? "none" : available < sz ? "partial" : "full"};
}

// A single, later synthetic aggressor against a resting limit and the one
// visible level ahead of it. Arrival sequence is local to this experiment.
function pair(resting, incoming, book) {
  const buy = resting.side === "buy";
  const ahead = buy ? Number(resting.px) <= book.bid : Number(resting.px) >= book.ask;
  const available = incoming.size - (ahead ? (buy ? book.bidSize : book.askSize) : 0);
  if (resting.state !== "live" || resting.instId !== incoming.instId ||
      incoming.side !== (buy ? "sell" : "buy") || !positive(incoming.px) ||
      (buy ? incoming.px > Number(resting.px) : incoming.px < Number(resting.px)) ||
      !Number.isSafeInteger(available) || available < Number(resting.sz) ||
      resting.sequence === incoming.sequence) throw Error("no independent opposing liquidity");
  return {px:resting.px,sz:resting.sz};
}

export function inspectOrder({request, quote, order, fills, arrivals}) {
  const {ordId,clOrdId,state,instId,side} = order;
  if (!clOrdId || !ordId || !["instId","clOrdId","side","ordType","px","sz"].every(k => order[k] === request[k]))
    throw Error("unlinked venue order");
  const market = atBook(request,quote), issues = [], roles = [], seen = new Set();
  let done = 0, taken = 0;
  if (market.available && state === "live") issues.push("executable order still live");
  for (const fill of fills) {
    const {tradeId,execType} = fill;
    if (fill.ordId !== ordId || fill.clOrdId !== clOrdId || fill.instId !== instId || fill.side !== side ||
        !tradeId || seen.has(tradeId) || !positive(Number(fill.fillSz)) || !positive(Number(fill.fillPx)) ||
        !(Number(fill.ts) > Number(order.cTime))) throw Error("invalid or repeated execution");
    seen.add(tradeId);
    done += Number(fill.fillSz);
    const later = arrivals.find(x => x.tradeId === tradeId);
    if (later && (later.ordId !== ordId || later.observedLiveAt !== order.cTime ||
        later.incoming.instId !== instId || later.incoming.side !== (side === "buy" ? "sell" : "buy") ||
        !(later.incoming.sequence > later.liveSequence) || order.px !== fill.fillPx ||
        order.sz !== fill.fillSz || market.available)) throw Error("unproven arrival");
    const expected = later ? "M" : market.available ? "T" : null;
    if (expected === "T") taken += Number(fill.fillSz);
    if (!expected || execType !== expected) issues.push("liquidity role");
    if (expected === "T" && Number(fill.fillPx) !== (side === "buy" ? quote.ask : quote.bid))
      issues.push("price outside public depth");
    roles.push({tradeId,expected,actual:execType,source:later ? "synthetic counterparty" : "native fake"});
  }
  if (taken > market.available) issues.push("insufficient public depth");
  if (done !== Number(order.accFillSz) || done > Number(order.sz) ||
      (state === "filled") !== (done === Number(order.sz))) throw Error("unreconciled quantity");
  return {clOrdId,ordId,quote,...market,state,roles,issues};
}

export async function createMarketRig(fake, load, instId = "BTC-USDT-SWAP") {
  const baseUrl = fake.url;
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(baseUrl) ||
      fake.wsUrl !== baseUrl.replace("http:", "ws:") || fake.account.environment !== "demo" ||
      !/^[A-Z0-9]+-[A-Z0-9]+-SWAP$/.test(instId) || fake.account.writes().length ||
      fake.account.allFills().length) throw Error("fresh local demo required");
  const {createOkxPrivateRest} = await load("packages/service/src/exchanges/okx/account/rest.ts");
  const {FAKE_CREDENTIALS} = await load("packages/service/src/dev/fake-okx-account.ts");
  const client = createOkxPrivateRest({env:"demo", credentials:FAKE_CREDENTIALS, baseUrl, timeoutMs:5000});
  const frames = [], arrivals = [], repeats = [];
  let quote, timer, sequence = 5000000, closed = false, reconciling = false;
  function push() {
    const ts = String(Date.now()), px = String(quote.last);
    fake.push("mark-price", instId, {data:[{instId,markPx:px,ts}]});
    fake.push("trades", instId, {data:[{instId,tradeId:String(++sequence),px,sz:"1",side:"buy",ts}]});
  }
  function set({bid,ask,bidSize,askSize,last}) {
    if (closed || reconciling || ![bid,ask,last].every(positive) || !(bid < ask) ||
        ![bidSize,askSize].every(x => Number.isSafeInteger(x) && x > 0))
      throw Error("invalid local market snapshot");
    const side = (p,sz,old) => [...(old && old !== p ? [[String(old),"0"]] : []),[String(p),String(sz)]];
    const bids = side(bid,bidSize,quote?.bid), asks = side(ask,askSize,quote?.ask);
    if (!quote) fake.setBook(instId,bids,asks);
    fake.updateBook(instId,{bids,asks});
    fake.account.lastPrice = String(last);
    quote = Object.freeze({instId,bid,ask,bidSize,askSize,last,seq:fake.bookSeq(instId),writes:fake.account.writes().length});
    frames.push(quote);
    push();
    timer ??= setInterval(push,200);
    timer.unref();
    return quote;
  }
  async function orders() {
    const [pending,recent] = await Promise.all([client.pendingOrders(),client.recentOrders("SWAP")]);
    return [...pending,...recent].map(row => pick(row,"ordId clOrdId ordType side px sz state instId accFillSz cTime uTime"));
  }
  async function fills() {
    if (reconciling) throw Error("observer reads would contaminate reconnect evidence");
    return (await client.fills({limit:100})).map(row => pick(row,"ordId tradeId execType fillSz fillPx clOrdId side instId ts"));
  }
  function submitted() {
    const writes = fake.account.writes();
    return writes.flatMap(({path,body},i) => path === "/api/v5/trade/order"
      ? [{request:pick(body,"instId clOrdId side ordType px sz"),quote:frames.findLast(f => f.writes <= i)}] : []);
  }
  async function evidence() {
    const [rows,trades] = await Promise.all([orders(),fills()]);
    const inputs = submitted();
    if (rows.length !== inputs.length || rows.length >= 100 || trades.length >= 100 ||
        trades.length !== fake.account.allFills().length || new Set(rows.map(o=>o.ordId)).size !== rows.length ||
        new Set(inputs.map(o=>o.request.clOrdId)).size !== inputs.length ||
        new Set(trades.map(t=>t.tradeId)).size !== trades.length ||
        trades.some(t=>!rows.some(o=>o.ordId===t.ordId))) throw Error("incomplete local venue history");
    const negative = [];
    const checks = inputs.map(({request,quote}) => {
      const found = rows.filter(o => o.clOrdId === request.clOrdId);
      if (found.length !== 1) throw Error("ambiguous local order");
      const order = found[0], context = {request,quote,order,arrivals,
        fills:trades.filter(t=>t.ordId===order.ordId)};
      const check = inspectOrder(context);
      for (const role of check.roles) {
        if (!role.expected || role.actual !== role.expected) continue;
        // Flip a COPY of the observed label. Never alter the native report.
        const mutated = context.fills.map(t => t.tradeId === role.tradeId
          ? {...t,execType:t.execType === "M" ? "T" : "M"} : t);
        const bad = inspectOrder({...context,fills:mutated});
        const rejected = bad.issues.filter(x=>x==="liquidity role").length >
          check.issues.filter(x=>x==="liquidity role").length;
        if (!rejected) throw Error("insensitive role comparison");
        negative.push({tradeId:role.tradeId,rejected});
      }
      return check;
    });
    return {scope:"local synthetic venue only",frames:[...frames],orders:rows,fills:trades,
      arrivals:[...arrivals],repeats:[...repeats],checks,negative};
  }

  // A subsequent, synthetic aggressor may hit a confirmed resting order. A
  // native role must come from the test venue, never from this probe.
  async function hit(ordId, {counterparty} = {}) {
    const before = await evidence();
    const [order] = before.orders.filter(o => o.ordId === ordId);
    const check = before.checks.find(c=>c.ordId===ordId);
    if (closed || !order || order.state !== "live" || check.marketability !== "none" ||
        atBook(order,quote).available || Number(order.accFillSz) || arrivals.some(x => x.ordId === ordId) ||
        before.orders.some(o=>o!==order && ["live","partially_filled"].includes(o.state)) ||
        fake.account.writes().length !== before.orders.length || fake.account.environment !== "demo")
      throw Error("expected one confirmed resting order");
    const liveSequence = ++sequence;
    const buy = order.side === "buy";
    // Independent liquidity is fixed by public depth, never by an order's
    // price, size or flag. Insufficient size and unmarketable sweeps fail.
    const width = quote.ask - quote.bid;
    const input = counterparty ?? {side:buy ? "sell" : "buy",
      px:buy ? quote.bid - width : quote.ask + width, size:4 * (buy ? quote.bidSize : quote.askSize)};
    const incoming = Object.freeze({instId,sequence:++sequence,...pick(input,"side px size")});
    const match = pair({...order,sequence:liveSequence},incoming,quote);
    const tradeId = "DP" + (++sequence);
    arrivals.push(Object.freeze({ordId,tradeId,liveSequence,incoming,
      observedLiveAt:order.cTime,seq:quote.seq}));
    fake.account.fill(ordId,{tradeId,px:match.px,sz:match.sz});
    const after = await evidence();
    const fill = after.fills.find(t=>t.tradeId===tradeId && t.ordId===ordId);
    if (!fill) throw Error("missing synthetic counterpart fill");
    return fill;
  }
  // The fake has no private replay endpoint. Force a native reconnect and
  // observe the service's repeat REST read. The ledger must be checked separately.
  async function replayFill(tradeId) {
    const before = fake.account.allFills(), count = before.length, writes = fake.account.writes().length;
    if (closed || reconciling || count >= 100 || !tradeId ||
        before.filter(x=>x.tradeId===tradeId && x.instId===instId).length !== 1)
      throw Error("missing unique fill for reconciliation");
    const fingerprint = JSON.stringify(before), login = fake.account.counts.loginOk;
    const start = fake.requests.length, base = fake.subscriptions.length;
    const deadline = Date.now() + 30000;
    reconciling = true;
    try {
      fake.dropSockets("orders");
      while (!closed && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 100));
        const loginDelta = fake.account.counts.loginOk - login;
        const subscriptions = fake.subscriptions.slice(base).filter(x=>x.channel==="orders" && x.op==="subscribe").length;
        const reads = fake.requests.slice(start).filter(x=>x.path==="/api/v5/trade/fills" &&
          x.method==="GET" && !x.query.after && Number(x.query.limit) >= count).length;
        if (fake.account.writes().length !== writes || fingerprint !== JSON.stringify(fake.account.allFills()))
          throw Error("venue changed during reconciliation");
        if (loginDelta && subscriptions && reads) {
          const receipt = Object.freeze({mode:"reconnect-rest",tradeId,loginDelta,subscriptions,reads,writes,count});
          repeats.push(receipt);
          return receipt;
        }
      }
      throw Error("missing native reconciliation read");
    } finally { reconciling = false; }
  }
  return {set, snapshot:()=>quote, orders, fills, hit, replayFill, evidence,
    close(){closed = true;clearInterval(timer);}};

}
