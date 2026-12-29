// Names are relative to the reviewed checkout. Values count literal string arguments
// following the runner's page. No callable exports are inferred from a spec or its text.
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
async function navigation(root, load) {
  if (!registered) {
    register(pathToFileURL(join(root, "packages/service/src/dev/ts-resolve.mjs")));
    registered = true;
  }
  const calls = [];
  for (const [file, allowed] of Object.entries(JOURNEY_HELPERS)) {
    const source = await load(file);
    for (const [name, count] of Object.entries(allowed)) {
      if (typeof source[name] !== "function") throw Error("missing reviewed journey helper: " + name);
      calls.push({ name, count, invoke: source[name] });
    }
  }
  return (page, origin) => {
    const helpers = Object.create(null);
    for (const { name, count, invoke } of calls) {
      helpers[name] = async (target, ...args) => {
        if (target !== page || page.isClosed() || new URL(page.url()).origin !== origin)
          throw Error("journey helper requires the current isolated page");
        if (args.length !== count || args.some((s) => typeof s !== "string" || !s.trim()))
          throw Error("invalid journey helper arguments");
        // Never return the fixture, its keys or a Playwright call log containing form values.
        try {
          await invoke(page, ...args);
        } catch {
          throw Error("journey helper failed: " + name);
        }
      };
    }
    return Object.freeze(helpers);
  };
}

const reads = new Set(["order.check", "position.preview", "risk.probe", "margin.setting", "margin.estimate", "limitup.review"]);

export async function startJourneyRig(root, load) {
  const helpers = await navigation(root, load);
  const { startFakeOkx } = await load("packages/service/src/dev/fake-okx.ts");
  const { TRADING_OPS } = await load("packages/market/src/wire/trading.ts");
  const fake = await startFakeOkx();
  try {
    const http = new URL(fake.url);
    if (http.hostname !== "127.0.0.1" || !http.port || fake.url !== "http://" + http.host ||
        fake.wsUrl !== "ws://" + http.host)
      throw Error("expected local journey fixture");
    // Use only the project's demo initialization. Reject writes even if a client ignores permissions.
    fake.account.setConfig({ perm: "read_only" });
    fake.account.intercept(() => ({ code: "50030", msg: "read only" }));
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
        socket.onMessage((message) => {
          let frame;
          try {
            frame = JSON.parse(message);
          } catch {
            // Unknown frames are not observations.
          }
          const op = frame?.op;
          if (!frame || (Object.hasOwn(TRADING_OPS, op) && TRADING_OPS[op].kind !== "stream" && !reads.has(op))) {
            blocked++;
            return socket.close({ code: 1008, reason: "read only" });
          }
          upstream.send(message);
        });
      },
      evidence() {
        return { fixture: "rig", writes: fake.account.writes().length, blocked };
      },
      close: () => fake.close(),
    };
  } catch (error) {
    await fake.close();
    throw error;
  }
}
