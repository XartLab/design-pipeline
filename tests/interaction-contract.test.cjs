"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { STATE_COVERAGE_SCHEMA, checkInteractionStateCoverage } = require("../skill/scripts/gate-core.cjs");
const { domain, mapContract, motionTable } = require("../skill/scripts/interaction-contract-core.cjs");

const repoRoot = path.resolve(__dirname, "..");
const FIXTURE = path.join(repoRoot, "tests/fixtures/interaction-contract/quote-cell.json");
const base = () => structuredClone(require(FIXTURE));
const contract = (matrix) => matrix.entries[0].contract;
const layer = (matrix, id) => contract(matrix).layers.find((item) => item.id === id);
const transition = (matrix, from, to) => contract(matrix).transitions.find((item) => item.from === from && item.to === to);
const codes = (matrix) => (checkInteractionStateCoverage(matrix).blockers || []).map((blocker) => blocker.code);
const blocked = (edit) => { const matrix = base(); edit(matrix); return checkInteractionStateCoverage(matrix); };

test("the quote cell contract passes: every state reached, effects resolved on its runtime", () => {
  const matrix = base();
  assert.equal(matrix.schema, STATE_COVERAGE_SCHEMA);
  const result = checkInteractionStateCoverage(matrix);
  assert.equal(result.status, "passed", JSON.stringify(result.blockers));
  assert.deepEqual(result.checked[0].reached, { market: ["up", "down", "flat", "limit-up", "limit-down", "halted"], pointer: ["idle", "hover", "pressed"] });
  assert.deepEqual(result.checked[0].effects.map(({ effect, level }) => [effect, level]), [["glow", "composed"], ["glow", "composed"]]);
});

test("every field type is sampled at its worst cases whatever the author listed", () => {
  const price = domain({ type: "number", min: -10, max: 10 });
  for (const value of [-10, 10, 0]) assert.ok(price.includes(value), value);
  assert.ok(price.some((value) => String(value).split(".")[1]?.length === 8), "a value with eight decimals");
  assert.deepEqual(domain({ type: "string", maxLength: 3 }), ["", "xxx"]);
  assert.deepEqual(domain({ type: "enum", values: ["a", "b"], nullable: true }), ["a", "b", null]);
  assert.ok(domain({ type: "number", min: 0, max: 5, worst: [4.99999999] }).includes(4.99999999));
});

test("data guards partition each layer: a gap or an overlap names a sample", () => {
  const gap = blocked((matrix) => { layer(matrix, "market").states = layer(matrix, "market").states.filter((state) => state.id !== "flat"); });
  assert.ok(gap.blockers.some((item) => item.code === "GUARD_GAP" && /"status":"trading"/.test(item.message)), JSON.stringify(gap.blockers));
  const overlap = blocked((matrix) => { layer(matrix, "market").states.find((state) => state.id === "down").when.all[1].op = "le"; });
  assert.ok(overlap.blockers.some((item) => item.code === "GUARD_OVERLAP" && /down and flat|flat and down/.test(item.message)));
  const never = blocked((matrix) => { layer(matrix, "market").states.find((state) => state.id === "halted").when.value = "suspended"; });
  assert.ok(never.blockers.some((item) => item.code === "STATE_UNREACHABLE" && /halted/.test(item.message)));
  assert.ok(never.blockers.some((item) => item.code === "GUARD_GAP"), "the halted values now fall through");
});

test("input states are reached from the initial state, by a named event", () => {
  const matrix = base();
  contract(matrix).transitions = contract(matrix).transitions.filter((item) => item.to !== "pressed");
  contract(matrix).outputs = [];
  assert.ok(checkInteractionStateCoverage(matrix).blockers.some((item) => item.code === "STATE_UNREACHABLE" && /pressed cannot be reached from idle/.test(item.message)));
  const silent = base();
  delete transition(silent, "idle", "hover").on;
  assert.ok(codes(silent).includes("TRANSITION_TRIGGER"));
});

test("every ordered pair of data states has a timed transition; 0 ms needs a reason", () => {
  assert.ok(codes((() => { const m = base(); contract(m).transitions = contract(m).transitions.filter((item) => item.to !== "flat"); return m; })()).includes("TRANSITION_MISSING"));
  const unknown = blocked((matrix) => { transition(matrix, "*", "up").motion = { token: "dur-missing" }; });
  assert.ok(unknown.blockers.some((item) => item.code === "TRANSITION_DURATION"));
  const silent = blocked((matrix) => { delete transition(matrix, "hover", "pressed").motion.reason; });
  assert.ok(silent.blockers.some((item) => item.code === "TRANSITION_DURATION" && /0 ms needs a reason/.test(item.message)));
});

test("rate safety: a transition longer than the data's update period must retarget", () => {
  const result = blocked((matrix) => { transition(matrix, "*", "halted").interrupt = "finish"; });
  assert.ok(result.blockers.some((item) => item.code === "RATE_UNSAFE" && /160 ms .* every 100 ms/.test(item.message)), JSON.stringify(result.blockers));
  // At 5 Hz the same 160 ms transition fits inside the 200 ms period.
  const slower = base();
  transition(slower, "*", "halted").interrupt = "finish";
  contract(slower).data.find((field) => field.name === "price").rateHz = 5;
  assert.ok(!codes(slower).includes("RATE_UNSAFE"));
});

test("effects must exist, resolve on the runtime, and not bake on a data-driven state", () => {
  const baked = blocked((matrix) => { transition(matrix, "*", "up").effects = ["chromatic_aberration"]; });
  assert.ok(baked.blockers.some((item) => item.code === "EFFECT_BAKED_ON_DATA" && /chromatic_aberration bakes on dom-css-waapi/.test(item.message)));
  const unknown = blocked((matrix) => { transition(matrix, "*", "up").effects = ["sparkle"]; });
  assert.ok(unknown.blockers.some((item) => item.code === "EFFECT_UNKNOWN"));
  const runtime = blocked((matrix) => { contract(matrix).runtime = "flash"; });
  assert.ok(runtime.blockers.some((item) => item.code === "EFFECT_RUNTIME"));
});

test("outputs are emitted, invariants refer to real states, press keeps layout still", () => {
  assert.ok(codes((() => { const m = base(); contract(m).outputs[0].emit = []; return m; })()).includes("OUTPUT_NEVER_EMITTED"));
  assert.ok(codes((() => { const m = base(); contract(m).invariants.press[0].channels.push("height"); return m; })()).includes("INVARIANT_PRESS"));
  assert.ok(codes((() => { const m = base(); transition(m, "idle", "hover").interrupt = "finish"; return m; })()).includes("INVARIANT_REVERSIBLE"));
  assert.ok(codes((() => { const m = base(); contract(m).invariants.geometry[0].states.push("ghost"); return m; })()).includes("INVARIANT_SHAPE"));
  const flicker = base();
  contract(flicker).invariants.antiFlicker = [{ state: "halted", showAfter: "show-after", minVisible: "min-visible" }];
  assert.equal(checkInteractionStateCoverage(flicker).status, "passed");
  contract(flicker).invariants.antiFlicker[0].minVisible = "nope";
  assert.ok(codes(flicker).includes("INVARIANT_SHAPE"));
});

test("one state list: coverage states are contract states, and a v2 entry carries a contract", () => {
  const uncovered = blocked((matrix) => { delete layer(matrix, "pointer").states.find((state) => state.id === "hover").covers; });
  assert.ok(uncovered.blockers.some((item) => item.code === "CONTRACT_STATE_MISSING" && item.state === "focus"));
  const bare = blocked((matrix) => { delete matrix.entries[0].contract; });
  assert.ok(bare.blockers.some((item) => item.code === "CONTRACT_MISSING"));
  const legacy = base();
  delete legacy.schema;
  delete legacy.entries[0].contract;
  assert.ok(!codes(legacy).includes("CONTRACT_MISSING"), "a matrix without the v2 schema is coverage only");
});

test("runtime mappings are generated from the contract", () => {
  const source = contract(base());
  const rive = mapContract(source, "rive-runtime", "QuoteCell");
  assert.deepEqual(rive.viewModel.properties.map(({ name, type, direction }) => [name, type, direction]), [["price", "number", "source-to-target"], ["status", "enum", "source-to-target"], ["name", "string", "source-to-target"], ["selected", "trigger", "target-to-source"]]);
  assert.deepEqual(rive.viewModel.converters, ["delta"]);
  assert.deepEqual(rive.stateMachine.map((item) => [item.layer, item.entry, item.transitions.length]), [["market", "flat", 6], ["pointer", "idle", 4]]);
  assert.equal(rive.stateMachine[0].transitions[0].from, "Any State");
  const dom = mapContract(source, "dom-css-waapi", "QuoteCell");
  assert.deepEqual(dom.attributes.map((item) => item.attribute), ["data-market", "data-pointer"]);
  assert.deepEqual(dom.attributes[1].aria, [{ state: "pressed", attribute: "aria-pressed" }]);
  assert.ok(dom.css.includes('[data-market="up"] { transition-duration: var(--dur-tick); }'));
  assert.deepEqual(dom.events, [{ name: "quotecell:selected", dispatchOnEnter: ["pressed"] }]);
  const lottie = mapContract(source, "lottie-thorvg");
  assert.ok(lottie.table);
  assert.ok(lottie.machines[0].transitions.find((item) => item.toState === "up").appSide, "delta has no dotLottie guard");
  assert.deepEqual(lottie.machines[0].transitions.find((item) => item.toState === "halted").guards, [{ type: "String", inputName: "status", conditionType: "Equal", compareTo: "halted" }]);
  assert.deepEqual(mapContract(source, "wgpu", "QuoteCell").enums[0].variants, ["up", "down", "flat", "limit-up", "limit-down", "halted"]);
  assert.throws(() => mapContract(source, "flash"), /no mapping for runtime flash/);
  const table = motionTable(source).trim().split("\n");
  assert.equal(table.length, source.transitions.length + 2);
  assert.match(table[2], /status = "trading" and delta\(price\) > 0 \| up \| retarget \(80 ms, dur-tick\)/);
});

test("check-component-states runs the gate, prints mappings and the motion table", () => {
  const script = path.join(repoRoot, "skill/scripts/check-component-states.cjs");
  const run = (...args) => spawnSync(process.execPath, [script, "--matrix", FIXTURE, ...args], { encoding: "utf8" });
  const gate = run();
  assert.equal(gate.status, 0, gate.stdout);
  assert.equal(JSON.parse(gate.stdout).status, "passed");
  const mapped = run("--map", "rive-runtime");
  assert.equal(JSON.parse(mapped.stdout).mappings[0].runtime, "rive-runtime");
  assert.match(run("--motion-table").stdout, /^### QuoteCell\n\n\| State \| Event \|/);
  assert.equal(run("--map", "flash").status, 1);
  const verify = spawnSync(process.execPath, [path.join(repoRoot, "skill/scripts/designer-pipeline.cjs"), "verify", "--gate", "interaction-states", "--artifact", FIXTURE], { encoding: "utf8" });
  assert.equal(verify.status, 0, verify.stdout);
});
