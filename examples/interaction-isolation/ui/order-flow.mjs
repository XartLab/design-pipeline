// Project-level capability for a disposable local limit ticket. No URLs,
// selectors, write payloads or code may be supplied by a reference map.
import { setTimeout as sleep } from "node:timers/promises";
import { isDeepStrictEqual as equal } from "node:util";
import { readJournal } from "./journal-read.mjs";
import { createMarketRig } from "./market-rig.mjs";

const asset = "BTCUSDT-PERP.OKX";
const baseId = "BTC-USDT-SWAP";
const base = {bid:59990,ask:60010,bidSize:2,askSize:2,last:60000};
const cols = {
  orders:["id","intentId","accountId","instrument","side","state","type","tif","price","qty","filledQty","exchangeOrderId"],
  trades:["id","accountId","orderId","instrument","side","qty","price","execId","liquidity"],
};
const project = (kind,row) => Object.fromEntries(cols[kind].map(k=>[k,row[k] ?? null]));
const requireState = (ok, detail) => { if (!ok) throw Error("local journey: " + detail); };
async function until(check, reason, ms = 12000) {
  const deadline = Date.now()+ms;
  do {
    const value = await check();
    if (value) return value;
    await sleep(120);
  } while (Date.now()<deadline);
  throw Error("local journey: " + reason);
}

// Symmetric probes for any reviewed enum in this ticket. Move last alone,
// vary displayed size, remove the option and compare like-for-like requests.
export function matrix() {
  const sides = ["buy","sell"];
  const touch = side => side === "buy" ? base.ask : base.bid;
  return [
    ...sides.map(side=>({side, price:side === "buy" ? 59995 : 60005, hit:true})),
    ...sides.map(side=>({side,price:touch(side),quote:{bidSize:1,askSize:1}})),
    ...sides.flatMap(side=>[false,true].map(control=>({side,price:touch(side),quote:{last:touch(side)},control}))),
    ...sides.flatMap(side=>[false,true].map(control=>({side,price:touch(side),
      quote:{last:touch(side)+(side==="buy"?5:-5)}, control}))),
  ];
}

export function supportsOrderFlow({route, port}) {
  return route.label==="下单面板" && port.field==="tif" &&
    ["post_only","IOC","FOK"].includes(port.value);
}

export function createOrderFlow(selection, form) {
  const {port} = selection;
  const sample = form.samples.find(x => x.values[1] === "2" && x.values[2] === "0.02");
  requireState(sample && form.samples.every(x => Number(x.values[1])/100 === Number(x.values[2])) &&
    form.labels.length===2 && form.labels[0].variable==="price" && form.labels[0].label==="价格" &&
    form.labels[1].variable==="quantity" && form.labels[1].label==="数量", "unreviewed form or contract unit");
  requireState(supportsOrderFlow(selection), "unsupported simulated ticket");
  const [,size,qty] = sample.values;
  let fake, market, armed, owner, synced=false, clientOrderIdOf, paper, openControl=false;
  const requests = [], replies = new Map(), live = {orders:new Map(),trades:new Map()};
  const data = {form, sample:sample.line, runs:[]};
  const records = () => Object.fromEntries(Object.entries(live).map(([k,m])=>[k,[...m.values()]]));
  function observe(frame) {
    if (frame.op === "ledger.watch") synced = false;
    if (frame.op !== "order.place") return;
    requests.push({wire:frame.id,cid:frame.params.cid,request:frame.params.request});
    armed = null;
  }
  function receive(frame, op) {
    if (frame.type !== "data") return;
    for (const item of [frame.body].flat()) {
      if (op === "order.place") {
        replies.set(frame.id,{ok:item.ok, id:item.id});
        continue;
      }
      if (item.type==="reset") {
        live.orders.clear(); live.trades.clear(); synced=false;
      }
      if (item.type==="synced") synced=true;
      if (item.type!=="record" || !Object.hasOwn(cols,item.kind)) continue;
      const rows=live[item.kind], row=item.record;
      if (row.deletedAt!=null) rows.delete(row.id);
      else rows.set(row.id,project(item.kind,row));
    }
  }
  const allow = frame => {
    if (openControl && frame.op==="account.paper.open" && frame.params?.input?.name==="练习" &&
        frame.params.input.market==="crypto") {
      openControl=false;
      return true;
    }
    const q=frame.params?.request;
    return Boolean(armed && frame.op==="order.place" && frame.type==="open" &&
      frame.params.cid && !requests.some(x=>x.cid===frame.params.cid) &&
      fake.account.environment==="demo" && q && q.account && (!owner || owner===q.account) &&
      equal(q,{...armed,account:q.account}));
  };
  async function submit(page, result, test) {
    const {side,price,quote,control} = test;
    const book=market.set({...base,...quote});
    if (data.matching==="quote") fake.account.setMatchingQuote(book.instId,{bid:book.bid,ask:book.ask});
    const region=page.getByRole("region",{name:/^下单面板(?:\s|$)/});
    requireState(await region.getByText(/OKX 模拟盘.*DEMO/).count() ||
      /OKX 模拟盘[\s\S]*DEMO/.test(await region.innerText()), "not a demo account");
    const choice=region.getByRole("combobox",{name:result.control,exact:true});
    const desired=control ? result.observed[0] : result.choices[0];
    requireState(result.observed[0]==="GTC","unexpected initial selection");
    if ((await choice.innerText()).trim() !== desired) {
      await choice.click();
      await page.getByRole("listbox").getByRole("option",{name:desired,exact:true}).click();
    }
    for (const [i,value] of [String(price),size].entries())
      await region.getByLabel(form.labels[i].label,{exact:true}).fill(value);
    const button=region.getByRole("button",{name:side==="buy" ? /^买入 0\.02 BTC 限价 / : /^卖出 0\.02 BTC 限价 /});
    await until(()=>button.isEnabled({timeout:3000}),"limit ticket unavailable");
    const shown=(await choice.innerText()).trim();
    requireState(shown===desired,"UI did not select requested option");
    const prior=requests.length;
    armed={instrument:asset,qty,side,type:"limit",price:String(price),...(!control && {tif:port.value})};
    // Never repeat a click. A missing reply leaves the result inconclusive.
    const threshold=data.matching==="quote" ? String(side==="buy" ? book.ask : book.bid) : fake.account.lastPrice;
    await button.click({timeout:6000});
    await until(()=>requests.length>prior, "no matching UI request " + prior);
    const sent=requests[prior];
    owner ||= sent.request.account;
    const reply=await until(()=>replies.get(sent.wire),"missing gateway reply");
    requireState(reply.ok && reply.id, "gateway declined " + prior);
    const clOrdId=clientOrderIdOf(reply.id);
    const order=await until(async()=> (await market.orders()).find(x=>x.clOrdId===clOrdId),"no linked venue order");
    requireState(order.instId===book.instId && order.sz===size && order.side===side &&
      order.px===String(price) && order.ordType===(control ? "limit" : port.value.toLowerCase()),
      "venue payload changed");
    if (test.hit && order.state==="live") await market.hit(order.ordId);
    const finalState=test.hit && order.state==="live" ? "filled" : ({live:"working",filled:"filled",canceled:"canceled"})[order.state];
    const linked=await until(()=>{
      const row=live.orders.get(reply.id);
      return row?.exchangeOrderId===order.ordId && row.accountId===owner &&
        row.state===finalState && row;
    }, "unlinked service order");
    const recorded={selected:shown, ...sent,local:reply.id, clOrdId, ordId:order.ordId, state:linked.state,
      control:!!control, hit:!!test.hit, threshold};
    data.runs.push(recorded);
  }
  return {
    attach(instance) {
      fake=instance;
      data.matching=typeof fake.account.setMatchingQuote==="function" ? "quote" : "legacy-last";
      // Stop anything other than the corresponding synthetic ticket even
      // if another renderer bypasses the per-WebSocket guard.
      fake.account.intercept((path,body)=>{
        const idx=fake.account.writes().length-1;
        const q=requests[idx]?.request;
        if (path!=="/api/v5/trade/order" || !q || idx>=matrix().length ||
            body.instId!=="BTC-USDT-SWAP" || body.sz!==size || body.px!==q.price ||
            body.side!==q.side || body.ordType!==(q.tif?.toLowerCase() || "limit"))
          return {code:"50030",msg:"outside the isolated sample"};
      });
    },
    async start(load) {
      ({clientOrderIdOf}=await load("packages/execution/src/client-order-id.ts"));
      paper=await load("e2e/journeys/agent-kit.ts");
      market=await createMarketRig(fake,load);
      market.set(base);
    },
    allow, observe, receive, expectedWrites:()=>requests.length, close:()=>market?.close(),
    read(db) {
      const accounts=db.prepare("SELECT json FROM ledger_accounts WHERE deleted_at IS NULL").all()
        .map(x=>JSON.parse(x.json)).map(row=>({id:row.id,control:row.name==="练习"}));
      return {accounts,...Object.fromEntries(Object.keys(cols).map(kind=>[kind,
        db.prepare("SELECT json FROM ledger_"+kind+" WHERE deleted_at IS NULL ORDER BY key").all()
          .map(x=>project(kind,JSON.parse(x.json)))]))};
    },
    async before({page},result) {
      await until(()=>synced,"no initial ledger snapshot");
      data.empty=records();
      requireState(!data.empty.orders.length && !data.empty.trades.length,"expected fresh ledger");
      data.redeliveries=[];
      for (const test of matrix()) {
        await submit(page,result,test);
        const last=data.runs.at(-1);
        if (last.state!=="filled") continue;
        const rows=(await market.fills()).filter(x=>x.ordId===last.ordId);
        requireState(rows.length,"missing execution");
        for (const fill of rows) {
          await until(()=>[...live.trades.values()].some(t=>t.execId===fill.tradeId),"unseen execution");
          if (typeof fake.account.redeliverFill!=="function") continue;
          const before=JSON.stringify(fake.account.allFills());
          const echo=fake.account.redeliverFill(fill.tradeId);
          requireState(echo.ordId===fill.ordId && echo.tradeId===fill.tradeId &&
            before===JSON.stringify(fake.account.allFills()),"repeat changed venue");
          data.redeliveries.push({...echo,mode:"private orders push"});
        }
      }
      data.venue=await market.evidence();
      await until(()=>live.trades.size===data.venue.fills.length,"missing fills");
      data.live=records();
      const first=data.venue.fills.find(x=>x.ordId===data.runs[0].ordId);
      if (first) {
        data.repeat=await market.replayFill(first.tradeId);
        data.reconciled=records();
      }
      data.writes=fake.account.writes().length;
      live.orders.clear(); live.trades.clear(); synced=false;
    },
    async after(session, result) {
      await until(()=>synced, "no new ledger subscription");
      data.reloaded=records();
      data.history=await readHistory(session, result);
      if (result.reconnected?.helperCompleted) {
        // Create a second, empty local paper identity after all venue requests.
        // The sole extra capability is consumed by one UI paper-account open.
        openControl=true;
        try {
          data.other=await otherAccount(session.page,paper);
        } catch {
          data.other={reason:"second account filter unavailable"};
        } finally {
          openControl=false;
        }
        data.journal=await readJournal(session);
      }
      data.resent=fake.account.writes().slice(data.writes).map(x=>x.path);
      data.venue=await market.evidence();
    },
    data,
  };
}

async function readHistory({page},result) {
  if (!result.reconnected?.helperCompleted) return {reason:"session unavailable"};
  await page.getByRole("tab",{name:/^账户/}).click();
  const account=page.getByRole("region",{name:/^账户/});
  await account.getByRole("tab",{name:"全部委托"}).click();
  const rows=account.getByRole("row").filter({hasText:"BTCUSDT.P"});
  await rows.first().waitFor({state:"visible",timeout:6000});
  const orders=await rows.allInnerTexts();
  await account.getByRole("tab",{name:/^成交/}).click();
  await rows.first().waitFor({state:"visible",timeout:6000});
  const trades=await rows.allInnerTexts();
  return {orders,trades};
}

async function otherAccount(page,paper) {
  const dialog=await paper.openConnections(page,"连接");
  await paper.openCryptoPaper(dialog);
  await paper.closeConnections(page);
  const account=page.getByRole("region",{name:/^账户/});
  const choose=account.getByRole("combobox",{name:"切换账户"});
  await choose.click({timeout:5000});
  await page.getByRole("option",{name:/^练习/}).click({timeout:5000});
  await until(async()=>/^练习/.test(await choose.innerText({timeout:3000})),"account not selected",5000);
  const trades=account.getByRole("tab",{name:/^成交/});
  await trades.click({timeout:4000});
  await account.getByText("还没有成交",{exact:true}).waitFor({state:"visible",timeout:4000});
  const visible=await account.getByRole("row").filter({hasText:"BTCUSDT.P"}).allInnerTexts();
  const tab=(await trades.innerText()).trim();
  await account.getByRole("tab",{name:"全部委托"}).click({timeout:4000});
  await account.getByText("还没有订单",{exact:true}).waitFor({state:"visible",timeout:4000});
  const orders=await account.getByRole("row").filter({hasText:"BTCUSDT.P"}).allInnerTexts();
  return {selection:(await choose.innerText()).trim(),trades:tab,visible,orders};
}

// Compare the visible row multiset. Accounts hides execution IDs. Only
// the separate browser export can identify the individual receipts.
export function historyMatches(history, live) {
  if (!history?.orders || !history.trades) return false;
  const price = text => Number(text?.split(" / ")[0].replaceAll(",",""));
  const status = {working:"挂单",filled:"已成交",canceled:"已撤"};
  const same = (actual,expected) => equal(actual.map(row=>JSON.stringify(row)).sort(),expected.map(row=>JSON.stringify(row)).sort());
  return same(history.orders.map(row=>{
    const [state,,account,,label,side,,limit,,qty] = row.split("\n");
    return [state,account,label,side,price(limit),qty];
  }), live.orders.map(row=>[status[row.state],"OKX 模拟盘","BTCUSDT.P",row.side==="buy" ? "买入限价" : "卖出限价",
    Number(row.price),row.qty])) &&
    same(history.trades.map(row=>{
      const [label,side,px] = row.split("\n");
      return [label,side,price(px)];
    }),live.trades.map(row=>["BTCUSDT.P",row.side==="buy" ? "买" : "卖", Number(row.price)]));
}

// Join by native IDs rather than timestamp or row order. Never populate a
// missing UI field from the server. A draft and a persisted order are distinct.
export function assess(data, events, result, correlate) {
  if (!data.venue) return {status:"unmeasured",reason:"no verified UI route"};
  const {venue,runs,live,empty,reloaded,reconciled,journal,history,other,resent} = data;
  const store=events.filter(e=>e.integrity);
  const [first,last]=store;
  requireState(store.length===2 && first.pid!==last.pid && first.fileId===last.fileId &&
    store.every(e=>e.blocked===0 && e.writes===runs.length && e.integrity.join()==="ok"),"restart evidence");
  const unique=(items,key)=>new Set(items.map(r=>r[key])).size===items.length;
  requireState(runs.length===matrix().length && ["cid","local","clOrdId","ordId"].every(k=>unique(runs,k)) &&
    runs.length===venue.orders.length && runs.length===venue.checks.length,"incomplete order links");
  const snapshots=[live, first.ledger, reloaded, last.ledger];
  if (reconciled) snapshots.push(reconciled);
  const normalized = rows => [...rows].sort((a,b)=>a.id.localeCompare(b.id));
  const stable=snapshots.every(snapshot=>["orders","trades"].every(kind=>
    equal(normalized(snapshot[kind]),normalized(live[kind]))));
  requireState(stable && live.orders.length===runs.length && live.trades.length===venue.fills.length &&
    unique(live.trades,"execId") && !resent.length,"changed, missing or duplicate ledger rows");
  const fillRows=(view,run)=>view.trades.filter(t=>t.orderId===run.local).map(t=>({
    id:view.orders.find(o=>o.id===t.orderId)?.exchangeOrderId, receipt:t.execId,qty:t.qty,role:t.liquidity,
    entity:t.instrument,owner:t.accountId,
  }));
  const owners=new Set(runs.map(r=>r.request.account));
  const control=last.ledger.accounts.filter(a=>a.control && !owners.has(a.id));
  const foreign=owners.size===1 && first.ledger.accounts.length===1 &&
    owners.has(first.ledger.accounts[0].id) && last.ledger.accounts.length===2 &&
    last.ledger.accounts.some(a=>owners.has(a.id)) && control.length===1 && other?.selection==="练习"
    ? other.orders && [...other.orders,...other.visible] : undefined;
  const chains=[];
  for (const run of runs) {
    const {request:q,local,ordId,clOrdId}=run;
    const ack=live.orders.find(o=>o.id===local), order=venue.orders.find(o=>o.ordId===ordId);
    const check=venue.checks.find(c=>c.ordId===ordId);
    requireState(ack && order && check && ack.exchangeOrderId===ordId && order.clOrdId===clOrdId &&
      check.clOrdId===clOrdId && q.account===ack.accountId && q.instrument===ack.instrument &&
      q.type===ack.type && q.side===ack.side && q.qty===ack.qty && q.price===ack.price &&
      (q.tif || "GTC")===ack.tif && ack.state===run.state &&
      ack.state===({live:"working",filled:"filled",canceled:"canceled"})[order.state] &&
      Number(ack.filledQty)===Number(order.accFillSz)/100,"order identity or state drift");
    const fills=venue.fills.filter(f=>f.ordId===ordId);
    if (!fills.length) continue;
    for (const fill of fills) {
      const at=live.trades.find(t=>t.execId===fill.tradeId);
      requireState(at?.orderId===local && fill.fillPx===at.price && fill.side===at.side &&
        fill.clOrdId===clOrdId && fill.instId===baseId,"fill identity or price drift");
    }
    const exported=journal?.rows?.filter(t=>t.localOrderId===local);
    const observation={
      intent:{owner:q.account,entity:q.instrument,operation:q.tif || "GTC",qty:q.qty},
      sent:[{owner:ack.accountId,entity:order.instId===baseId ? asset : order.instId,
        operation:order.ordType==="limit" ? "GTC" : order.ordType==="post_only" ? order.ordType : order.ordType.toUpperCase(),qty:String(Number(order.sz)/100),
        id:order.ordId,clientId:order.clOrdId}],
      receipts:fills.map(f=>({id:f.ordId,receipt:f.tradeId,qty:String(Number(f.fillSz)/100),
        role:({M:"maker",T:"taker"})[f.execType],clientId:f.clOrdId})),
      ledger:fillRows(live,run), cold:fillRows(first.ledger,run), restored:fillRows(last.ledger,run),
      ui:exported?.map(t=>({id:runs.find(r=>r.local===t.localOrderId)?.ordId,receipt:t.receipt,qty:t.qty,
        role:t.role,entity:t.entity})),
      store:store.map(({fileId,pid,integrity})=>({fileId,pid,integrity})),
      resent, empty:empty.trades, foreign,
      duplicate:data.repeat && fillRows(reconciled,run),
      expectedRole:run.hit ? "maker" : "taker",
    };
    chains.push({local,ordId,clOrdId,status:correlate(observation)});
  }
  const comparisons=runs.map(r=>{
    const check=venue.checks.find(c=>c.ordId===r.ordId);
    return {ordId:r.ordId,side:r.request.side,selected:r.selected,mode:data.matching,
      last:check.quote.last,threshold:r.threshold,marketability:check.marketability,state:r.state,
      issues:check.issues,roles:check.roles};
  });
  const visible=historyMatches(history,live);
  const controls=runs.filter(r=>r.control);
  const challenge=controls.length>0 && controls.every(r=>r.state==="filled" &&
    venue.checks.find(c=>c.ordId===r.ordId)?.roles.some(role=>role.actual==="T"));
  const later=runs.filter(r=>r.hit);
  const passive=later.length>0 && later.every(r=>r.state==="filled" &&
    venue.checks.find(c=>c.ordId===r.ordId)?.roles.some(role=>role.source==="synthetic counterparty" && role.actual==="M"));
  const discrepancies=comparisons.filter(c=>c.issues.length);
  const noTaking=runs.filter(r=>!r.control && !r.hit).every(r=>r.state==="canceled" &&
    !venue.fills.some(f=>f.ordId===r.ordId));
  const redelivery=data.redeliveries?.length===venue.fills.length && venue.fills.length>0 &&
    venue.fills.every(f=>data.redeliveries.some(d=>d.tradeId===f.tradeId && d.ordId===f.ordId)) &&
    data.repeat?.count===venue.fills.length &&
    data.repeat.loginDelta>0 && data.repeat.subscriptions>0 && data.repeat.reads>0;
  const complete=visible && redelivery && chains.length>0 && chains.every(c=>c.status.status==="observed") &&
    journal?.rows?.length===venue.fills.length && history?.orders?.length===runs.length &&
    history?.trades?.length===venue.fills.length && last.session?.reauthenticated===true &&
    first.session?.connection===last.session?.connection && first.session?.account===last.session?.account;
  const passiveTicket=runs.every(r=>r.control || r.request.tif==="post_only");
  const contradiction=discrepancies.length || chains.some(c=>c.status.status==="counterexample") ||
    (passiveTicket && runs.some(r=>!r.control && venue.checks.find(c=>c.ordId===r.ordId).roles.some(t=>t.actual==="T")));
  // A dispatch and its terminal state form one observation. Include only
  // known states. A venue acceptance followed by cancellation is no rejection.
  const observations=runs.map(r=>{
    const check=venue.checks.find(c=>c.ordId===r.ordId);
    const roles=check.roles.map(x=>x.actual);
    return [
      {kind:"dispatch",id:r.ordId,operation:r.request.tif || "GTC",
        executable:check.available>0,hasFills:roles.length>0},
      {kind:"result",id:r.ordId,state:r.state,rejected:false,
        ...(r.state!=="working" && {took:roles.includes("T")}),
        ...(roles.length && {allMaker:roles.every(role=>role==="M")})},
    ];
  });
  const measured=complete && data.matching==="quote" && challenge && passiveTicket && passive && noTaking;
  return {scope:"synthetic local sample only",status:contradiction?"counterexample":measured?"observed":"partial",
    matching:data.matching,visible,challenge,passive,noTaking,redelivery:!!redelivery,
    identityStatus:complete?"observed":"partial",
    draft:result.reconnected?.status, stable, comparisons,chains,
    observations,discrepancies,evidence:data};
}
