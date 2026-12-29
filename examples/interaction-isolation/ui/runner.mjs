// Trusted KatanaView checkout and reviewed cases only. Reuses the app E2E build, gate,
// trading desk archive, standalone service, Playwright and synthetic market transports.
import { createRequire } from "node:module";
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { fakeFeeds } from "./fake-feeds.mjs";
import { startJourneyRig } from "./journey-helpers.mjs";

const asURL = (file) => pathToFileURL(resolve(file)).href;
const live = (child) => child && child.exitCode === null && child.signalCode === null;

async function stop(child) {
  if (!live(child)) return;
  const done = once(child, "exit");
  const kill = (signal) => process.kill(-child.pid, signal);
  kill("SIGTERM");
  const timer = setTimeout(() => {
    if (live(child)) kill("SIGKILL");
  }, 8000);
  try {
    await done;
  } finally {
    clearTimeout(timer);
  }
}

async function ready(child, url, allowed) {
  const cutoff = Date.now() + 30000;
  while (Date.now() < cutoff && live(child)) {
    try {
      const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(1500) });
      await response.body?.cancel();
      if (allowed.includes(response.status)) return;
    } catch {
      /* Startup is asynchronous. */
    }
    await sleep(100);
  }
  throw Error("local process not ready: " + url);
}

// SQLite is exclusively locked by the service. Inspect it after *each* owner exits.
function snapshot(file, experiment) {
  const { dev, ino } = statSync(file);
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const integrity = db
      .prepare("PRAGMA integrity_check")
      .all()
      .map((r) => r.integrity_check);
    if (integrity.length !== 1 || integrity[0] !== "ok")
      throw Error("SQLite integrity check failed");
    const names = db
      .prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name")
      .all();
    const tables = Object.fromEntries(
      names.map(({ name }) => [
        name,
        db.prepare('SELECT count(*) AS n FROM "' + name.replaceAll('"', '""') + '"').get().n,
      ]),
    );
    return { fileId: [dev, ino].join("-"), integrity, tables, ...(experiment && {ledger:experiment.read(db)}) };
  } finally {
    db.close();
  }
}

export async function runKatanaUI(options, visit) {
  if (process.platform === "win32") throw Error("Use a POSIX runner for process group cleanup");
  if (options.fixture !== undefined && (options.fixture !== "rig" || options.fakeBook))
    throw Error("unknown or conflicting journey fixture");
  const { experiment } = options;
  if (experiment && options.fixture !== "rig") throw Error("synthetic journey fixture required");
  const root = realpathSync(options.root || process.cwd());
  const load = (file) => import(asURL(join(root, file)));
  const { chromium } = createRequire(join(root, "package.json"))("playwright");
  const { openApp, openGate, enterApp, runCommand } = await load("e2e/enter-app.ts");
  const data = options.data ? resolve(options.data) : mkdtempSync(join(tmpdir(), "kv-ui-"));
  if (options.data) mkdirSync(data, { mode: 0o700 }); // Never reuse an existing account or storage.
  const home = join(data, "home");
  const dbDir = join(data, "db");
  for (const dir of [home, dbDir]) mkdirSync(dir, { mode: 0o700 });
  const handoff = join(data, "service.json");
  const appPort = Number(options.appPort || 15332);
  const servicePort = Number(options.servicePort || 15331);
  if (
    appPort === servicePort ||
    [appPort, servicePort].some((p) => !Number.isInteger(p) || p < 1024 || p > 65535)
  )
    throw Error("invalid or overlapping loopback ports");
  const origin = "http://127.0.0.1:" + appPort;
  const service = "http://127.0.0.1:" + servicePort;
  const allow = new Set([new URL(origin).host, new URL(service).host]);
  const environment = {
    PATH: process.env.PATH,
    HOME: home,
    TMPDIR: home,
    LANG: "C.UTF-8",
    TZ: "UTC",
    E2E_SERVICE_PORT: String(servicePort),
    E2E_APP_PORT: String(appPort),
    KATANA_SERVICE_HANDOFF: handoff,
  };
  const outDir = options.build ? resolve(options.build) : join(data, "app");
  const vp = join(root, "node_modules/vite-plus/bin/vp");
  const config = ["--config", "e2e/vite.app.config.ts", "--outDir", outDir];
  const events = [];
  let server, preview, context, feeds, rig, fileId;
  const emit = (event) => {
    events.push({ at: new Date().toISOString(), ...event });
    writeFileSync(join(data, "restart.json"), JSON.stringify(events, null, 2));
  };
  const launch = (name, args, extra = {}) => {
    const log = openSync(join(data, name + ".log"), "a", 0o600);
    try {
      return spawn(process.execPath, args, {
        cwd: root,
        detached: true,
        stdio: ["ignore", log, log],
        env: { ...environment, ...extra },
      });
    } finally {
      closeSync(log);
    }
  };

  async function boot(reopened) {
    const source = feeds
      ? {
          KATANA_BINANCE: JSON.stringify({ endpoints: feeds.binance.endpoints }),
          KATANA_OKX: "fake",
          KATANA_OKX_FAKE_URL: feeds.okx.url,
          KATANA_OKX_FAKE_WS: feeds.okx.wsUrl,
        }
      : { KATANA_BINANCE: "off" };
    server = launch(
      "server",
      [
        "--require",
        join(import.meta.dirname, "loopback.cjs"),
        "--experimental-strip-types",
        "packages/service/src/standalone.ts",
      ],
      {
        ...source,
        ...rig?.environment,
        KATANA_DATA_DIR: dbDir,
        KATANA_SERVICE_PORT: String(servicePort),
        KATANA_SERVICE_ORIGINS: origin,
        KATANA_ASHARE: "off",
        KATANA_ALPACA: "off",
        KATANA_MACRO: "off",
        KATANA_DETECT: "off",
        KATANA_ENGINE_URL: "off",
        KATANA_NETWORK_PROBE_URL: service + "/health",
      },
    );
    await ready(server, service + "/health", [200, 401, 403]);
    await ready(preview, origin + "/__katana/service", [200]);
    const endpoint = JSON.parse(readFileSync(handoff, "utf8"));
    if (endpoint.pid !== server.pid || endpoint.url !== service)
      throw Error("foreign service handoff");
    context = await chromium.launchPersistentContext(join(data, "profile"), {
      executablePath: options.chromium && resolve(options.chromium),
      env: environment,
      headless: true,
      viewport: { width: 1600, height: rig ? 1200 : 980 },
      locale: "zh-CN",
      timezoneId: "UTC",
      baseURL: origin,
      serviceWorkers: "block",
      args: [
        "--disable-dev-shm-usage",
        "--disable-background-networking",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    });
    await context.route("**/*", (route) =>
      allow.has(new URL(route.request().url()).host) ? route.continue() : route.abort(),
    );
    await context.routeWebSocket("**/*", (socket) => {
      if (!allow.has(new URL(socket.url()).host)) return socket.close();
      return rig ? rig.route(socket) : socket.connectToServer();
    });
    const page = context.pages()[0] || (await context.newPage());
    page.on("pageerror", (error) => emit({ phase: "page-error", name: error.name }));
    if (reopened) {
      // A second seed could hide a lost localStorage archive.
      await openGate(page);
      await enterApp(page);
    } else {
      await openApp(page);
    }
    emit({ phase: "workspace-ready", pid: server.pid });
    return {
      page,
      context,
      browser: context.browser(),
      openApp,
      restart,
      runCommand,
      data,
      origin,
      service,
      feeds,
      ...(rig && { helpers: rig.helpers(page, origin, reopened) }),
    };
  }

  async function shutdown(phase) {
    if (!server) return;
    const child = server;
    server = undefined;
    try {
      await context?.close();
    } finally {
      await stop(child);
    }
    const db = snapshot(join(dbDir, "trading.sqlite"), experiment);
    const evidence = rig?.evidence();
    emit({ phase, pid: child.pid, ...db, ...evidence });
    if (evidence && (evidence.writes !== (experiment?.expectedWrites() ?? 0) || evidence.blocked !== 0))
      throw Error("fixture recorded an unexpected request");
    if (fileId && fileId !== db.fileId) throw Error("SQLite file replaced during restart");
    fileId = db.fileId;
  }
  async function restart(beforeBoot) {
    await shutdown("after-stop");
    await beforeBoot?.();
    return boot(true);
  }

  try {
    if (!options.build) {
      const build = launch("build", [vp, "build", ...config]);
      const [code] = await once(build, "exit");
      if (code !== 0) throw Error("app build failed, see " + join(data, "build.log"));
    }
    if (!existsSync(join(outDir, "index.html"))) throw Error("missing e2e app build");
    if (options.fakeBook) feeds = await fakeFeeds(load);
    if (options.fixture === "rig") rig = await startJourneyRig(root, load, experiment);
    if (experiment) await experiment.start(load);
    preview = launch("app", [vp, "preview", ...config]);
    const initial = await boot(false);
    const result = await visit(initial);
    if (!live(server) || !live(preview)) throw Error("unexpected local service exit");
    return { data, result, events };
  } finally {
    try {
      await shutdown("final-after-stop");
    } finally {
      await Promise.all([stop(preview), feeds?.close(), experiment?.close(), rig?.close()]);
    }
  }
}

if (process.argv[1] && asURL(process.argv[1]) === import.meta.url) {
  const {
    KV_ROOT,
    KV_RUN,
    KV_APP_BUILD,
    KV_FAKE_BOOK,
    KV_FIXTURE,
    KV_CHROMIUM,
    E2E_APP_PORT,
    E2E_SERVICE_PORT,
  } = process.env;
  const visit = process.argv[2]
    ? (await import(asURL(process.argv[2]))).default
    : async ({ restart }) => {
        await restart();
      };
  const { data } = await runKatanaUI(
    {
      root: KV_ROOT,
      data: KV_RUN,
      build: KV_APP_BUILD,
      chromium: KV_CHROMIUM,
      fakeBook: KV_FAKE_BOOK === "1",
      fixture: KV_FIXTURE,
      appPort: E2E_APP_PORT,
      servicePort: E2E_SERVICE_PORT,
    },
    visit,
  );
  console.log("KV_RUN=" + data);
}
