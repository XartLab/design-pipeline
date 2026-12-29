// Names are relative to the reviewed checkout. Values count literal string arguments
// following the runner's page. No callable exports are inferred from a spec or its text.
import { createHash } from "node:crypto";
import { register } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const RECONNECT = Object.freeze(["connectOkx"]);
export const JOURNEY_HELPERS = Object.freeze({
  "e2e/journeys/app.ts": Object.freeze({
    addPanel: 1,
    addPanelBelowDepth: 1,
    waitForNewMenuClosed: 0,
    openAndConnect: 0,
  }),
  "e2e/journeys/okx.ts": Object.freeze({
    addPanelInDepthCell: 1,
    connectOkx: 0,
    connectSim: 0,
    openDefaultPerp: 0,
    pickBtcPerp: 0,
  }),
});

// The journey modules have extensionless TS imports. Use the same Node loader as
// the target's standalone entry, once even if multiple cases share this process.
let registered = false;
async function navigation(load, account, identity) {
  const { openConnections, closeConnections } = await load("e2e/journeys/agent-kit.ts");
  const { FAKE_CREDENTIALS } = await load("e2e/journeys/okx.ts");
  const calls = [];
  for (const [file, allowed] of Object.entries(JOURNEY_HELPERS)) {
    const source = await load(file);
    for (const [name, count] of Object.entries(allowed)) {
      if (typeof source[name] !== "function") throw Error("missing reviewed journey helper: " + name);
      calls.push({ name, count, invoke: source[name] });
    }
  }
  return (page, origin, reopened = false) => {
    const helpers = Object.create(null);
    for (const { name, count, invoke } of calls) {
      helpers[name] = async (target, ...args) => {
        if (target !== page || page.isClosed() || new URL(page.url()).origin !== origin)
          throw Error("journey helper requires the current isolated page");
        if (args.length !== count || args.some((s) => typeof s !== "string" || !s.trim()))
          throw Error("invalid journey helper arguments");
        // Never return the fixture, its keys or a Playwright call log containing form values.
        try {
          if (name === "connectOkx") {
            await connectDemo({ page, reopened, account, identity, invoke, openConnections, closeConnections, FAKE_CREDENTIALS });
          } else await invoke(page, ...args);
        } catch {
          throw Error("journey helper failed: " + name);
        }
      };
    }
    return Object.freeze(helpers);
  };
}

// The dev service uses an in-memory vault. Reopen only the existing demo row
// after the caller's cold read. Reject a second connection before its PUT.
async function connectDemo({ page, reopened, account, identity, invoke, openConnections, closeConnections, FAKE_CREDENTIALS }) {
  if (reopened !== Boolean(identity.id)) throw Error("unexpected demo lifecycle");
  const previous = account.counts.loginOk;
  const pattern = "**/connections/*";
  let saved;
  const guard = async route => {
    const request = route.request();
    if (request.method() !== "PUT") return route.fallback();
    const uri = new URL(request.url());
    const id = /^\/connections\/(c[0-9a-f]{10})$/.exec(uri.pathname)?.[1];
    if (uri.protocol !== "http:" || uri.hostname !== "127.0.0.1" || !id || saved || (reopened && identity.id !== id))
      return route.abort();
    saved = id;
    return route.fallback();
  };
  await page.route(pattern, guard);
  try {
    if (!reopened) await invoke(page);
    const dialog = await openConnections(page, "连接");
    const row = dialog.getByRole("listitem", { name:"OKX 模拟盘", exact:true });
    if (reopened) {
      await row.getByRole("button", { name:"设置 OKX 模拟盘", exact:true }).click();
      const form = row.getByRole("form", { name:"设置 OKX 模拟盘", exact:true });
      await form.locator('[data-env="demo"]').waitFor({state:"visible"});
      await form.getByLabel("API Key", { exact:true }).fill(FAKE_CREDENTIALS.apiKey);
      await form.getByLabel("Secret", { exact:true }).fill(FAKE_CREDENTIALS.apiSecret);
      await form.getByLabel("Passphrase", { exact:true }).fill(FAKE_CREDENTIALS.passphrase);
      await form.getByRole("button", { name:"保存", exact:true }).click();
      await form.waitFor({state:"hidden"});
    }
    await row.getByRole("img", { name:"账户：已连接", exact:true }).waitFor({state:"visible"});
    const uid = (await row.getByText(/^UID [0-9]+$/).innerText()).trim();
    if (!saved || account.counts.loginOk <= previous || (reopened && identity.uid !== uid))
      throw Error("unexpected demo identity");
    await closeConnections(page);
    Object.assign(identity, { id:saved, uid, reopened });
  } finally {
    await page.unroute(pattern, guard);
  }
}

const reads = new Set(["order.check", "position.preview", "risk.probe", "margin.setting", "margin.estimate", "limitup.review"]);

export async function startJourneyRig(root, load, experiment) {
  if (experiment !== undefined &&
      (!experiment || !["attach","allow","observe"].every(k => typeof experiment[k] === "function")))
    throw Error("invalid isolated experiment");
  if (!registered) {
    register(pathToFileURL(join(root, "packages/service/src/dev/ts-resolve.mjs")));
    registered = true;
  }
  const identity = {};
  const { startFakeOkx } = await load("packages/service/src/dev/fake-okx.ts");
  const { TRADING_OPS } = await load("packages/market/src/wire/trading.ts");
  const fake = await startFakeOkx();
  try {
    const http = new URL(fake.url);
    if (http.hostname !== "127.0.0.1" || !http.port || fake.url !== "http://" + http.host ||
        fake.wsUrl !== "ws://" + http.host)
      throw Error("expected local journey fixture");
    const helpers = await navigation(load, fake.account, identity);
    // Only the runner's explicit synthetic experiment can authorize a write.
    fake.account.setConfig({ perm: experiment ? "read_only,trade" : "read_only" });
    if (experiment) await experiment.attach(fake);
    else fake.account.intercept(() => ({ code: "50030", msg: "read only" }));
    let blocked = 0;
    return {
      helpers,
      environment: {
        KATANA_OKX: "fake",
        KATANA_OKX_FAKE_URL: fake.url,
        KATANA_OKX_FAKE_WS: fake.wsUrl,
      },
      route(socket) {
        const upstream = socket.connectToServer();
        const observed = new Map();
        if (experiment?.receive) upstream.onMessage(message => {
          // Never collect other response bodies. Preserve normal forwarding.
          let frame;
          try { frame = JSON.parse(message); } catch { /* Opaque upstream payload. */ }
          const op = frame && observed.get(frame.id);
          if (op === "ledger.watch" || (op === "order.place" && frame.type === "data"))
            experiment.receive(frame, op);
          if (op && (frame.type === "done" || frame.type === "error")) observed.delete(frame.id);
          socket.send(message);
        });
        socket.onMessage((message) => {
          let frame;
          try {
            frame = JSON.parse(message);
          } catch {
            // Unknown frames are not observations.
          }
          const op = frame?.op;
          const trading = typeof op === "string" && Object.hasOwn(TRADING_OPS, op);
          const write = trading && TRADING_OPS[op].kind !== "stream" && !reads.has(op);
          if (!frame || (write && (frame.type !== "open" || experiment?.allow(frame) !== true))) {
            blocked++;
            return socket.close({ code: 1008, reason: "read only" });
          }
          if (experiment && frame.type === "open") {
            if ((op === "ledger.watch" || op === "order.place") && typeof frame.id === "string")
              observed.set(frame.id, op);
            else observed.delete(frame.id);
            if (trading) experiment.observe(frame);
          } else if (frame.type === "close") observed.delete(frame.id);
          upstream.send(message);
        });
      },
      evidence() {
        const session = identity.id && {
          connection:createHash("sha256").update(identity.id).digest("hex"),
          account:createHash("sha256").update(identity.uid).digest("hex"),
          reauthenticated:identity.reopened,
        };
        return { fixture: "rig", writes: fake.account.writes().length, blocked, ...(session && {session}) };
      },
      close: () => fake.close(),
    };
  } catch (error) {
    await fake.close();
    throw error;
  }
}
