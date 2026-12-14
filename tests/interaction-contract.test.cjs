"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { STATE_COVERAGE_SCHEMA, checkInteractionStateCoverage } = require("../skill/scripts/gate-core.cjs");
const { domain, mapContract, motionTable } = require("../skill/scripts/interaction-contract-core.cjs");
const { SCHEMA, validateProbeFile } = require("../skill/scripts/interaction-core.cjs");

const repoRoot = path.resolve(__dirname, "..");
const FIXTURE = path.join(repoRoot, "tests/fixtures/interaction-contract/quote-cell.json");
const base = () => structuredClone(require(FIXTURE));
const contract = (matrix) => matrix.entries[0].contract;
const layer = (matrix, id) => contract(matrix).layers.find((item) => item.id === id);
const transition = (matrix, from, to) => contract(matrix).transitions.find((item) => item.from === from && item.to === to);
const codes = (matrix) => (checkInteractionStateCoverage(matrix).blockers || []).map((blocker) => blocker.code);
const blocked = (edit) => { const matrix = base(); edit(matrix); return checkInteractionStateCoverage(matrix); };

test("journey accepts literal typing and selection and boolean reachability with strict keys", () => {
  const type = { kind: "type", selector: "#email", text: "a".repeat(200) };
  const reachable = { kind: "reachable", selector: "#send", equals: false };
  const validate = (input, assertion) => validateProbeFile({ schema: SCHEMA, id: "form", url: "index.html",
    probes: [{ id: "send", target: "main", steps: [{ id: "enter", input, assertions: [assertion] }] }] });
  assert.deepEqual(validate(type, reachable).probes[0].steps[0].input, type);
  const select = { kind: "select", selector: "#role", value: " ".repeat(199) + "✓" };
  assert.deepEqual(validate(select, reachable).probes[0].steps[0].input, select);
  for (const value of [undefined, "", "a".repeat(201), 7]) {
    assert.throws(() => validate({ ...select, value }, reachable), /value/);
  }
  assert.throws(() => validate({ ...select, selector: "" }, reachable), /selector/);
  assert.throws(() => validate({ ...select, text: "Editor" }, reachable), /unsupported properties: text/);
  assert.equal(validate({ ...type, text: " " }, reachable).probes[0].steps[0].input.text, " ");
  for (const text of [undefined, "", "a".repeat(201), 7]) {
    assert.throws(() => validate({ ...type, text }, reachable), /text/);
  }
  assert.throws(() => validate({ ...type, selector: "" }, reachable), /selector/);
  assert.throws(() => validate({ ...type, key: "Enter" }, reachable), /unsupported properties: key/);
  assert.throws(() => validate(type, { ...reachable, equals: "false" }), /equals must be true or false/);
});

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
  const never = blocked((matrix) => { layer(matrix, "market").states.find((state) => state.id === "halted").when = { all: [{ field: "status", op: "eq", value: "halted" }, { field: "status", op: "eq", value: "trading" }] }; });
  assert.ok(never.blockers.some((item) => item.code === "STATE_UNREACHABLE" && /halted/.test(item.message)));
  assert.ok(never.blockers.some((item) => item.code === "GUARD_GAP"), "the halted values now fall through");
});

test("thresholds are sampled on and beside each boundary, raw and as a delta step", () => {
  const split = blocked((matrix) => {
    layer(matrix, "market").states = [
      { id: "cheap", when: { field: "price", op: "lt", value: 10 } },
      { id: "dear", when: { field: "price", op: "gt", value: 10 } },
    ];
    contract(matrix).transitions = contract(matrix).transitions.filter((item) => !["up", "down", "flat", "limit-up", "limit-down", "halted"].includes(item.to));
    contract(matrix).transitions.push({ from: "cheap", to: "dear", motion: { token: "dur-tick" }, interrupt: "retarget" }, { from: "dear", to: "cheap", motion: { token: "dur-tick" }, interrupt: "retarget" });
    contract(matrix).invariants.geometry = [];
    delete layer(matrix, "market").states[0].covers;
    layer(matrix, "pointer").states.find((state) => state.id === "idle").covers = "disabled";
    layer(matrix, "market").initial = "cheap";
  });
  assert.ok(split.blockers.some((item) => item.code === "GUARD_GAP" && /"price":10\b/.test(item.message)), JSON.stringify(split.blockers));
  const step = blocked((matrix) => { layer(matrix, "market").states.find((state) => state.id === "up").when.all[1] = { field: "price", conv: "delta", op: "gt", value: 0.5 }; });
  assert.ok(step.blockers.some((item) => item.code === "GUARD_GAP"), "a rise of 0.5 or less is neither up nor flat");
  assert.equal(checkInteractionStateCoverage(base()).checked[0].sampled.truncated, false);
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

test("rate safety: a transition longer than its target's data period must retarget", () => {
  const result = blocked((matrix) => { Object.assign(transition(matrix, "*", "up"), { motion: { token: "dur-snappy" }, interrupt: "finish" }); });
  assert.ok(result.blockers.some((item) => item.code === "RATE_UNSAFE" && /160 ms .* every 100 ms/.test(item.message)), JSON.stringify(result.blockers));
  // At 5 Hz the same 160 ms transition fits inside the 200 ms period.
  const slower = base();
  Object.assign(transition(slower, "*", "up"), { motion: { token: "dur-snappy" }, interrupt: "finish" });
  contract(slower).data.find((field) => field.name === "price").rateHz = 5;
  assert.ok(!codes(slower).includes("RATE_UNSAFE"));
  // halted reads only the 1 Hz status, so 160 ms with finish is safe there.
  assert.ok(!codes((() => { const m = base(); transition(m, "*", "halted").interrupt = "finish"; return m; })()).includes("RATE_UNSAFE"));
  assert.ok(codes((() => { const m = base(); transition(m, "*", "up").on = "click"; return m; })()).includes("TRANSITION_TRIGGER"));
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

test("runtime mappings are generated from a contract the gate passes", () => {
  const source = contract(base());
  const rive = mapContract(source, "rive-runtime", "QuoteCell");
  assert.deepEqual(rive.viewModel.properties.map(({ name, type, direction }) => [name, type, direction]), [["price", "number", "source-to-target"], ["status", "enum", "source-to-target"], ["name", "string", "source-to-target"], ["marketState", "enum", "source-to-target"], ["selected", "trigger", "target-to-source"]]);
  assert.ok(rive.viewModel.properties.find((item) => item.name === "marketState").derivedByApp, "delta is derived by the app, not claimed as a Rive converter");
  assert.deepEqual(rive.stateMachine.map((item) => [item.layer, item.entry, item.transitions.length]), [["market", "flat", 6], ["pointer", "idle", 4]]);
  assert.deepEqual(rive.stateMachine[0].transitions[0], { from: "Any State", to: "up", durationMs: 80, interruptible: true, conditions: [{ viewModelProperty: "marketState", op: "eq", value: "up" }] });
  assert.deepEqual(rive.stateMachine[1].transitions[0].conditions, [{ listener: "pointerenter" }]);

  const dom = mapContract(source, "dom-css-waapi", "QuoteCell");
  assert.deepEqual(dom.attributes.map((item) => [item.attribute, item.previous]), [["data-market", "data-market-from"], ["data-pointer", "data-pointer-from"]]);
  assert.deepEqual(dom.attributes[1].aria, [{ state: "pressed", attribute: "aria-pressed" }]);
  assert.match(dom.css[0], /^:root \{ --dur-tick: 80ms; /);
  assert.ok(dom.css.includes('[data-market="up"] { transition-duration: var(--dur-tick); }'));
  assert.ok(dom.css.includes('[data-pointer="hover"][data-pointer-from="pressed"] { transition-duration: var(--dur-hover); }'), "two ways into hover keep their own durations");
  assert.match(dom.css.at(-1), /^@media \(prefers-reduced-motion: reduce\) \{ \[data-market\], \[data-pointer\] \{ transition-duration: 0ms !important; \} \}$/, "from-keyed rules are more specific, so reduced motion must still win");
  assert.deepEqual(dom.events, [{ name: "quotecell:selected", dispatchOnEnter: ["pressed"] }]);

  const lottie = mapContract(source, "lottie-thorvg");
  assert.ok(lottie.table);
  assert.deepEqual(lottie.inputs.map(({ name, type }) => [name, type]), [["marketState", "String"], ["pointerenter", "Event"], ["pointerleave", "Event"], ["pointerdown", "Event"], ["pointerup", "Event"]]);
  const global = lottie.machines[0].states[0];
  assert.equal(global.type, "GlobalState");
  assert.deepEqual(global.transitions.find((item) => item.toState === "up").guards, [{ type: "String", inputName: "marketState", conditionType: "Equal", compareTo: "up" }]);
  assert.ok(lottie.machines[0].states.slice(1).every((state) => state.type === "PlaybackState"));
  assert.deepEqual(lottie.outputs.map((item) => item.name), ["selected"]);

  assert.deepEqual(mapContract(source, "wgpu", "QuoteCell").enums[0].variants, ["up", "down", "flat", "limit-up", "limit-down", "halted"]);
  assert.throws(() => mapContract(source, "flash"), /no mapping for runtime flash/);
  const broken = structuredClone(source);
  broken.outputs[0].emit = [];
  assert.throws(() => mapContract(broken, "rive-runtime"), /fix the contract before mapping it: OUTPUT_NEVER_EMITTED/);
  const table = motionTable(source).trim().split("\n");
  assert.equal(table.length, source.transitions.length + 2);
  assert.match(table[2], /status = "trading" and delta\(price\) > 0 \| up \| retarget \(80 ms, dur-tick\)/);
});

test("review regressions: boundaries, strings, triggers, enums, truncation and schema", () => {
  const single = (states, fields) => {
    const matrix = base();
    const c = contract(matrix);
    if (fields) c.data = fields;
    layer(matrix, "market").states = states;
    layer(matrix, "market").initial = states[0].id;
    c.transitions = c.transitions.filter((item) => item.from !== "*");
    for (const from of states) for (const to of states) if (from.id !== to.id) c.transitions.push({ from: from.id, to: to.id, motion: { token: "dur-tick" }, interrupt: "retarget" });
    c.invariants.geometry = [];
    layer(matrix, "pointer").states.find((state) => state.id === "idle").covers = "disabled";
    return codes(matrix);
  };
  const price = [{ name: "price", type: "number", min: 0, max: 100 }];
  assert.ok(single([{ id: "a", when: { field: "price", op: "le", value: 10 } }, { id: "b", when: { field: "price", op: "ge", value: 10 } }], price).includes("GUARD_OVERLAP"));
  assert.deepEqual(single([{ id: "a", when: { field: "price", op: "eq", value: 7 } }, { id: "b", when: { field: "price", op: "ne", value: 7 } }], price), []);
  assert.ok(single([{ id: "up", when: { field: "price", conv: "delta", op: "gt", value: 5 } }, { id: "down", when: { field: "price", conv: "delta", op: "lt", value: -5 } }, { id: "flat", when: { all: [{ field: "price", conv: "delta", op: "ge", value: -5 }, { field: "price", conv: "delta", op: "le", value: 4 }] } }], price).includes("GUARD_GAP"), "a step between 4 and 5 is uncovered");
  const text = [{ name: "code", type: "string", maxLength: 4 }];
  assert.deepEqual(single([{ id: "a", when: { field: "code", op: "eq", value: "ab" } }, { id: "b", when: { field: "code", op: "ne", value: "ab" } }], text), []);
  assert.ok(single([{ id: "a", when: { field: "fire", op: "eq", value: true } }, { id: "b", when: { field: "fire", op: "ne", value: true } }], [{ name: "fire", type: "trigger" }]).includes("GUARD_SHAPE"));
  assert.ok(single([{ id: "a", when: { field: "mode", op: "eq", value: "z" } }, { id: "b", when: { field: "mode", op: "ne", value: "z" } }], [{ name: "mode", type: "enum", values: ["x", "y"] }]).includes("GUARD_SHAPE"));
  assert.ok(single([{ id: "a", when: { field: "mode", op: "in", value: "x" } }, { id: "b", when: { field: "mode", op: "eq", value: "y" } }], [{ name: "mode", type: "enum", values: ["x", "y"] }]).includes("GUARD_SHAPE"));
  const wide = Array.from({ length: 7 }, (_, index) => ({ name: `e${index}`, type: "enum", values: ["a", "b", "c", "d", "e"] }));
  const cover = { id: "all", when: { all: wide.map((field) => ({ field: field.name, op: "ne", value: "zz" })) } };
  assert.ok(single([cover, { id: "none", when: { field: "e0", op: "eq", value: "a" } }], wide).includes("GUARD_DOMAIN_TRUNCATED"));
  const decimals = [{ name: "price", type: "number", min: 0, max: 100 }];
  assert.deepEqual(single([{ id: "a", when: { field: "price", conv: "decimals", op: "eq", value: 2 } }, { id: "b", when: { field: "price", conv: "decimals", op: "ne", value: 2 } }], decimals), []);
  const list = [{ name: "rows", type: "list", maxItems: 10 }];
  assert.ok(single([{ id: "few", when: { field: "rows", conv: "length", op: "lt", value: 3 } }, { id: "many", when: { field: "rows", conv: "length", op: "gt", value: 3 } }], list).includes("GUARD_GAP"));
  const truncatedCodes = single([cover, { id: "none", when: { field: "e0", op: "eq", value: "a" } }], wide);
  assert.ok(!truncatedCodes.includes("STATE_UNREACHABLE") && !truncatedCodes.includes("GUARD_GAP"), "a partial domain reports only its cause");
  assert.ok(!single([{ id: "a", when: { field: "fire", op: "eq", value: true } }, { id: "b", when: { field: "fire", op: "ne", value: true } }], [{ name: "fire", type: "trigger" }]).includes("STATE_UNREACHABLE"));
  assert.ok(codes((() => { const m = base(); m.entries[0].contract = null; return m; })()).includes("CONTRACT_SHAPE"));
  assert.ok(codes((() => { const m = base(); contract(m).data.push({ name: "marketState", type: "string", maxLength: 8 }); return m; })()).includes("DATA_FIELD"));
  const legacy = base();
  legacy.schema = "design-pipeline.interaction-state-matrix.v1";
  assert.throws(() => checkInteractionStateCoverage(legacy), /schema design-pipeline\.interaction-state-matrix\.v1 is not supported/);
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
