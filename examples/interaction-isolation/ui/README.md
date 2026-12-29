# Full KatanaView workspace replay

Use a **trusted, disposable** KatanaView checkout on a POSIX host with Node 24, the checkout's dependencies (including its pinned KatanaUI packages), Vite+ and Playwright Chromium already installed. Use the target project's setup instructions once. This runner performs no package installation. Only run reviewed target code and cases in an isolated worker. Keep outbound access disabled and do not supply real credentials.

Run from the design-pipeline checkout. The first command builds the existing app E2E target, enters the workspace through the project's Playwright helper, closes the browser and standalone service, then opens the same profile and SQLite directory in new processes.

```sh
export KV_ROOT=../KatanaView
node examples/interaction-isolation/ui/runner.mjs
```

Pass a reviewed case module to exercise a specific interaction. Its path resolves against the current working directory. A case receives the page after the initial workspace gate. The case chooses when to restart. The runner does not claim business acceptance just because a workspace opened.

```sh
ui=examples/interaction-isolation/ui
KV_FAKE_BOOK=0 node "$ui/runner.mjs" "$ui/bbo-ui.cjs"
KV_FAKE_BOOK=1 node "$ui/runner.mjs" "$ui/bbo-dual.cjs"
```

The SIM case checks an ineligible second source and persistence of a display preference. The dual-source case drives two books through the full UI, reverses inputs and checks fresh prices after restart. Both cases record the optional `/watch/cn/rules` failure when A-share support is disabled. Inspect the case reports for exact scope and errors.

| Option | Effect |
| --- | --- |
| `KV_ROOT` | External KatanaView root. Defaults to the working directory. |
| `KV_CHROMIUM` | Optional Chromium executable instead of the target's Playwright browser. |
| `KV_RUN` | New private directory for this run. Defaults to a fresh temporary directory. Existing directories are rejected. |
| `KV_APP_BUILD` | Optional existing app E2E output for this exact checkout. The caller must verify provenance. Omit for a fresh build using `e2e/vite.app.config.ts`. |
| `KV_FAKE_BOOK=1` | Start the project's loopback-only fake Binance and OKX alongside its simulated market. No account connection or order is required. |
| `E2E_APP_PORT`, `E2E_SERVICE_PORT` | Two distinct, unused loopback ports. Defaults are 15332 and 15331. Use separate pairs for concurrent runs on one host. |

A case may export an async function with CommonJS or a default ESM export. The equivalent programmatic call is `await runKatanaUI({root, data, build, chromium, fakeBook, appPort, servicePort}, visit)`. It returns the callback result, the data directory and the lifecycle events. For example, a callback can check a changed input while the UI and backend are down.

```js
module.exports = async ({ page, feeds, restart }) => {
  // Perform and check a user action with Playwright first.
  const initial = feeds.snapshot();
  const next = await restart(() => feeds.updateOkx(98, 103));
  // Use next.page for checks after restart. All prior locators are stale.
  return { initial, reopened: feeds.snapshot(), url: next.page.url() };
};
```

The initial page uses `e2e/enter-app.ts` and the project's trading desk archive. Restart skips the archive seed and retains the two external fake transports, the preview server, the browser profile and the dedicated database directory. The browser and standalone service both exit. The developer service receives a fresh handoff. The service's Node TCP guard blocks non-loopback hosts and Playwright routes only the two test origins. This is a test harness for reviewed code. It provides no OS sandbox for arbitrary plugins or native binaries.

The synthetic spot inputs use BTC/USDT identifiers to exercise KatanaView's existing symbol routing. Binance starts at 101/106 and OKX at 99/104. Read the individual books with `feeds.snapshot()`. Use `feeds.updateBinance(bid, ask)` and `feeds.updateOkx(bid, ask)` to replace quotes. `feeds.holdDepth()` delays Binance depth snapshots and returns a release function. Always release in a finally block. The source objects remain available as `feeds.binance` and `feeds.okx` for subscription checks.

Inspect `restart.json` under the run directory. Look for different service PIDs and the same SQLite file ID across successive shutdowns. The native service takes an exclusive lock, so each integrity check and table count is read after that owner exits. An empty trading database provides no evidence that an order or position recovered. Check UI settings and refreshed quotes independently using the reviewed case. Keep logs, browser profiles, local databases and service handoff files private. Only publish selected evidence. Remove the temporary run after collecting it.

## Integrated run

To build the app once and run both cases in the same capture invocation, use a fresh trusted checkout with its UI dependencies installed. Prewarm the existing adapter's npm cache if necessary. Optional KV_CHROMIUM points to a local Playwright-compatible executable.

```sh
DP_KV_UI=1 node skill/scripts/capture-interaction.cjs \
  --isolate ../KatanaView --map examples/interaction-isolation/quotes.json \
  --adapter examples/interaction-isolation/katanaview.cjs --observe auto > /tmp/interaction.json
```

The integrated run always builds the checkout. Each scenario owns its profile, service and database. The ephemeral workspace is deleted at exit. Inspect the returned isolation suite's ui array for individual steps, upstream digests, visible values and process evidence. The standalone runner above can retain local diagnostics in a fresh KV_RUN directory. Keep generated data out of version control.

## Discover the journey from existing tests

Use Node 24 and run `npm ci` in the design-pipeline checkout. Supply the trusted target checkout as above. This mode reuses its installed packages, real Lingui macros, locale setup and Vite test runner. The target's panel model tests, imported dependencies and helper modules must be trusted. Run in a fresh worker with no real credentials. No generated spec or feature-specific visitor is needed.

```sh
cases=examples/interaction-isolation
DP_KV_UI=auto node skill/scripts/capture-interaction.cjs --isolate "$KV_ROOT" \
  --map "$cases/passive.json" --adapter "$cases/katanaview.cjs" --observe auto
```

Use `passive-transfer.json` to change the reference without changing the target. A map supplies research claims and terms. It cannot specify a test, action or selector in this mode. The fixture uses loopback, fake credentials, read-only account permissions and a write barrier. Reconnection can repeat only a reviewed fixture helper present on the extracted path.

Read `isolation[].replay` for the model contrast, original source locations, helper sequence, visible values and two database snapshots. `mapping.rows[].probes` points to independent evidence. `mapping.rows[].status` still requires the claimed events. A successful command only means the experiment ran. A missing cold control or inconclusive reconnect needs review.

Keep stdout on failure. If the adapter finds no unique supported route, the command exits 1 with `error.code` set to `EXPLORATION_BLOCKED`. Read `error.details.counts` for the scanned inputs, specs and paths, then inspect `error.details.mapping.rows` for the candidates and first missing event per rule. No alternative test or UI operation runs. A blocked search leaves the product behavior unknown.

## Follow a local synthetic order

Keep the same Node 24 worker, trusted checkout, installed dependencies and external network isolation as above. Use a KatanaView test checkout with [per-instrument matching quotes and private fill redelivery](https://github.com/XartLab/KATANAview/commit/8f75b004580a5091816a7744a0151968e23f0ba9). The default automatic profile still denies order writes. A separate opt-in allows a bounded demo sample. No credential, URL, selector or action can be supplied by a research map.

```sh
cases=examples/interaction-isolation
DP_KV_UI=simulate node skill/scripts/capture-interaction.cjs --isolate "$KV_ROOT" \
  --map "$cases/passive.json" --adapter "$cases/katanaview.cjs" --observe auto
```

Replace only the map with `passive-transfer.json` for the stronger rejection claim. Set `KV_CHROMIUM` to the local Chromium executable if required. Use the existing application and service ports in an isolated worker. Each run owns a fresh directory, demo identity and local venue. A second paper identity tests the empty account view. Cold reads precede any reauthorization. Reconnect uses the existing demo connection and verifies the same UID. Unsubmitted form state is recorded separately.

The target profile checks the selected limit-ticket control, reads two labels and the contract conversion from a unique existing test helper, and constrains synthetic actions to its reviewed market, size and instrument. It issues twelve single-click probes across both sides. Inspect `isolation[].replay.outcome` for the orders, book snapshots, roles, duplicate push, REST reconciliation, UI tables, native browser download and restart observations. The positive ordinary orders prove the fixture can take liquidity. Posted orders receive a synthetic later counterparty. This measures transport and labeling under simulated inputs. The quote fixture models a best price only. Partial availability is a probe of immediate marketability, not a multi-level fill simulation.

The local sample needs a complete identity chain, independent controls and the quote-aware test fixture. A legacy last-price fake can expose counterexamples and cannot earn full coverage. A successful CLI exit records completion of measurement. Inspect each `probes[].local.status` separately. The native test trace, original rule status, local result and any visual approval have different scopes.
