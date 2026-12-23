const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const repoRoot = path.resolve(__dirname, "..");
const recordScript = path.join(repoRoot, "skill/scripts/record-feedback.cjs");

function makeRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-feedback-"));
}

function runRecord(root, args) {
  return spawnSync(
    process.execPath,
    [
      recordScript,
      "--root",
      root,
      "--json",
      "--kind",
      "capability-gap",
      "--source",
      "runtime",
      "--skill",
      "animejs",
      "--title",
      "Anime.js companion lacks adapter guidance",
      "--summary",
      "The installed companion is missing a supported target adapter.",
      ...args,
    ],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        DESIGN_PIPELINE_NOW: "2026-07-19T00:00:00.000Z",
      },
    },
  );
}

function runProgrammaticRecord(root, options) {
  const source = [
    "const { recordObservation } = require(process.argv[1]);",
    "const options = JSON.parse(process.argv[2]);",
    "console.log(JSON.stringify(recordObservation(options)));",
  ].join("\n");
  return spawnSync(
    process.execPath,
    ["-e", source, recordScript, JSON.stringify({ root, ...options })],
    {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        DESIGN_PIPELINE_NOW: "2026-07-19T00:00:00.000Z",
      },
    },
  );
}

function readOnlyObservation(root) {
  const dir = path.join(root, ".design-pipeline", "feedback", "observations");
  const files = fs.readdirSync(dir);
  assert.equal(files.length, 1);
  return JSON.parse(fs.readFileSync(path.join(dir, files[0]), "utf8"));
}

test("records a redacted observation and local Issue draft", () => {
  const root = makeRoot();
  try {
    const tokenSample = ["ghp", "abcdefghijklmnopqrstuvwxyz1234567890"].join("_");
    const result = runRecord(root, [
      "--evidence",
      `Failure at ${path.join(root, "private", "file.js")} Authorization: Bearer ${tokenSample}`,
    ]);

    assert.equal(result.status, 0, result.stderr || result.stdout);
    const output = JSON.parse(result.stdout);
    const observation = readOnlyObservation(root);
    const draft = fs.readFileSync(path.join(root, observation.draftPath), "utf8");

    assert.equal(observation.route, "issue");
    assert.equal(observation.privacy.redacted, true);
    assert.equal(observation.privacy.remotePublished, false);
    assert.match(observation.evidence[0], /<PROJECT_ROOT>/);
    assert.doesNotMatch(JSON.stringify(observation), /ghp_/);
    assert.match(draft, /Remote publication: not performed/);
    assert.equal(output.created, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("deduplicates repeated findings and merges unique evidence", () => {
  const root = makeRoot();
  try {
    const first = runRecord(root, ["--evidence", "missing marker: adapters"]);
    const second = runRecord(root, [
      "--evidence",
      "missing marker: adapters",
      "--evidence",
      "Three.js target requested",
    ]);

    assert.equal(first.status, 0, first.stderr || first.stdout);
    assert.equal(second.status, 0, second.stderr || second.stdout);

    const observation = readOnlyObservation(root);
    assert.equal(observation.occurrences, 2);
    assert.deepEqual(observation.evidence, [
      "missing marker: adapters",
      "Three.js target requested",
    ]);
    assert.equal(JSON.parse(second.stdout).created, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("creates a PR draft only when explicitly routed with patch evidence", () => {
  const root = makeRoot();
  try {
    const result = runRecord(root, [
      "--route",
      "pr",
      "--changed-file",
      "skill/references/companion-capabilities.json",
      "--validation",
      "node scripts/qa.cjs passed",
    ]);

    assert.equal(result.status, 0, result.stderr || result.stdout);
    const observation = readOnlyObservation(root);
    const draft = fs.readFileSync(path.join(root, observation.draftPath), "utf8");

    assert.equal(observation.route, "pr");
    assert.match(draft, /## Changed files/);
    assert.match(draft, /node scripts\/qa\.cjs passed/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("rejects a PR route without changed files and validation", () => {
  const root = makeRoot();
  try {
    const result = runRecord(root, ["--route", "pr"]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /requires at least one --changed-file and --validation/);
    assert.equal(fs.existsSync(path.join(root, ".design-pipeline")), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("redacts the most specific nested feedback root first", () => {
  const root = makeRoot();
  const feedbackRoot = path.join(root, "nested", "feedback-owner");
  try {
    const result = runRecord(root, [
      "--feedback-root",
      feedbackRoot,
      "--evidence",
      `Queue owner: ${feedbackRoot}`,
    ]);

    assert.equal(result.status, 0, result.stderr || result.stdout);
    const observation = readOnlyObservation(feedbackRoot);
    assert.equal(observation.evidence[0], "Queue owner: <FEEDBACK_ROOT>");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("normalizes programmatic scalar evidence into arrays", () => {
  const root = makeRoot();
  try {
    const result = runProgrammaticRecord(root, {
      kind: "feature-request",
      source: "maintainer",
      title: "Normalize programmatic feedback input",
      summary: "Programmatic callers may pass one evidence item as a string.",
      route: "pr",
      evidence: "single evidence item",
      changedFiles: "skill/scripts/record-feedback.cjs",
      validation: "node scripts/qa.cjs passed",
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const output = JSON.parse(result.stdout);

    assert.deepEqual(output.observation.evidence, ["single evidence item"]);
    assert.deepEqual(output.observation.changedFiles, [
      "skill/scripts/record-feedback.cjs",
    ]);
    assert.deepEqual(output.observation.validation, ["node scripts/qa.cjs passed"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("fails closed without updating an observation when the index is corrupt", () => {
  const root = makeRoot();
  try {
    const first = runRecord(root, ["--evidence", "first evidence"]);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const before = readOnlyObservation(root);
    const indexPath = path.join(root, ".design-pipeline", "feedback", "index.json");
    fs.writeFileSync(indexPath, "{broken");

    const second = runRecord(root, ["--evidence", "second evidence"]);
    const after = readOnlyObservation(root);

    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /Invalid feedback index JSON/);
    assert.deepEqual(after, before);
    assert.equal(fs.readFileSync(indexPath, "utf8"), "{broken");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("fails closed without overwriting a corrupt observation", () => {
  const root = makeRoot();
  try {
    const first = runRecord(root, ["--evidence", "first evidence"]);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const observationsDir = path.join(
      root,
      ".design-pipeline",
      "feedback",
      "observations",
    );
    const observationPath = path.join(observationsDir, fs.readdirSync(observationsDir)[0]);
    fs.writeFileSync(observationPath, "{broken");

    const second = runRecord(root, ["--evidence", "second evidence"]);

    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /Invalid feedback observation JSON/);
    assert.equal(fs.readFileSync(observationPath, "utf8"), "{broken");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("fails closed when parsed feedback state contains null", () => {
  const root = makeRoot();
  try {
    const first = runRecord(root, ["--evidence", "first evidence"]);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const before = readOnlyObservation(root);
    const indexPath = path.join(root, ".design-pipeline", "feedback", "index.json");
    fs.writeFileSync(indexPath, "null\n");

    const second = runRecord(root, ["--evidence", "second evidence"]);
    const after = readOnlyObservation(root);

    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /Invalid feedback index structure/);
    assert.doesNotMatch(second.stderr, /TypeError/);
    assert.deepEqual(after, before);
    assert.equal(fs.readFileSync(indexPath, "utf8"), "null\n");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("rejects malformed optional arrays in an existing observation", () => {
  const root = makeRoot();
  try {
    const first = runRecord(root, ["--evidence", "first evidence"]);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const observationsDir = path.join(
      root,
      ".design-pipeline",
      "feedback",
      "observations",
    );
    const observationPath = path.join(observationsDir, fs.readdirSync(observationsDir)[0]);
    const malformed = JSON.parse(fs.readFileSync(observationPath, "utf8"));
    malformed.changedFiles = "skill/scripts/record-feedback.cjs";
    fs.writeFileSync(observationPath, `${JSON.stringify(malformed, null, 2)}\n`);

    const second = runRecord(root, ["--evidence", "second evidence"]);

    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /Invalid feedback observation structure/);
    assert.doesNotMatch(second.stderr, /TypeError/);
    assert.equal(
      JSON.parse(fs.readFileSync(observationPath, "utf8")).changedFiles,
      "skill/scripts/record-feedback.cjs",
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------- product-issue reports ----------

const crypto = require("node:crypto");
const schema = JSON.parse(fs.readFileSync(path.join(repoRoot, "skill/references/schemas/feedback-observation.schema.json"), "utf8"));
const NOW = "2026-07-19T00:00:00.000Z";

function productOptions(root, extra = {}) {
  return {
    root,
    kind: "product-issue",
    source: "user",
    title: "Chart does not load",
    summary: "The chart stays empty after the data request fails.",
    component: "chart",
    code: "E_CHART_EMPTY",
    ...extra,
  };
}

function inProcess(recordObservation, root, options) {
  const before = process.env.DESIGN_PIPELINE_NOW;
  process.env.DESIGN_PIPELINE_NOW = NOW;
  try {
    return recordObservation(productOptions(root, options));
  } finally {
    if (before === undefined) delete process.env.DESIGN_PIPELINE_NOW;
    else process.env.DESIGN_PIPELINE_NOW = before;
  }
}

function observations(root) {
  const dir = path.join(root, ".design-pipeline", "feedback", "observations");
  return fs.existsSync(dir) ? fs.readdirSync(dir).map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"))) : [];
}

// What the scenarios below ask of any implementation of the recorder; the mutants run it too.
const scenarios = {
  "the same error in two versions is one observation with both versions"(record) {
    const root = makeRoot();
    try {
      const first = inProcess(record, root, { appVersion: "1.0.0" });
      const second = inProcess(record, root, { appVersion: "1.1.0", title: "Chart still empty", summary: "A different wording of the same failure." });
      assert.equal(first.observation.id, second.observation.id, "the version and the wording are not part of the fingerprint");
      const all = observations(root);
      assert.equal(all.length, 1);
      assert.equal(all[0].occurrences, 2);
      assert.deepEqual(all[0].versions, ["1.0.0", "1.1.0"]);
      inProcess(record, root, { appVersion: "1.1.0" });
      assert.deepEqual(observations(root)[0].versions, ["1.0.0", "1.1.0"], "a version seen again is listed once");
      assert.equal(observations(root)[0].occurrences, 3);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
  "a different component or code is another observation"(record) {
    const root = makeRoot();
    try {
      const base = inProcess(record, root, { appVersion: "1.0.0" }).observation.id;
      const otherComponent = inProcess(record, root, { appVersion: "1.0.0", component: "table" }).observation.id;
      const otherCode = inProcess(record, root, { appVersion: "1.0.0", code: "E_CHART_SLOW" }).observation.id;
      assert.equal(new Set([base, otherComponent, otherCode]).size, 3);
      assert.equal(observations(root).length, 3);
      assert.equal(inProcess(record, root, { component: " CHART ", code: "e_chart_empty" }).observation.id, base, "case and spacing do not split an observation");
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
};
const realRecord = require(recordScript).recordObservation;

for (const [name, scenario] of Object.entries(scenarios)) test(`product-issue: ${name}`, () => scenario(realRecord));

test("product-issue: mutants of the fingerprint are rejected by the scenarios", () => {
  const source = fs.readFileSync(recordScript, "utf8");
  const mutants = [
    ["the version in the fingerprint", "? [options.kind, options.component, options.code]", "? [options.kind, options.component, options.code, options.appVersion]"],
    ["the component left out", "? [options.kind, options.component, options.code]", "? [options.kind, options.code]"],
    ["the code left out", "? [options.kind, options.component, options.code]", "? [options.kind, options.component]"],
    ["the title in the fingerprint", "? [options.kind, options.component, options.code]", "? [options.kind, options.component, options.code, options.title]"],
    ["versions not listed", "versions: unique([...(existing?.versions || []), sanitized.appVersion]).slice(-MAX_VERSIONS),", "versions: [],"],
    ["versions kept as a counter of duplicates", "versions: unique([...(existing?.versions || []), sanitized.appVersion])", "versions: [...(existing?.versions || []), sanitized.appVersion].filter(Boolean)"],
  ];
  const survivors = [];
  for (const [label, from, to] of mutants) {
    assert.ok(source.includes(from), `the mutation target moved: ${label}`);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "record-feedback-mutant-"));
    const file = path.join(dir, "record-feedback.cjs");
    fs.writeFileSync(file, source.replace(from, () => to).replace('require("../tools/product-feedback/product-feedback.cjs")', () => `require(${JSON.stringify(path.join(repoRoot, "skill/tools/product-feedback/product-feedback.cjs"))})`));
    try {
      const { recordObservation } = require(file);
      const rejected = Object.values(scenarios).some((scenario) => {
        try { scenario(recordObservation); return false; } catch { return true; }
      });
      if (!rejected) survivors.push(label);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  assert.deepEqual(survivors, [], `mutants that no scenario rejects: ${survivors.join("; ")}`);
});

test("product-issue: other kinds keep their fingerprint, observation shape and draft", () => {
  const root = makeRoot();
  try {
    const result = runRecord(root, ["--evidence", "missing marker: adapters"]);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const observation = readOnlyObservation(root);
    const legacy = crypto.createHash("sha256").update("capability-gap\nanimejs\nanime.js companion lacks adapter guidance").digest("hex");
    assert.equal(observation.fingerprint, legacy, "kind, skill and title, as before");
    for (const field of ["component", "code", "versions"]) assert.equal(Object.hasOwn(observation, field), false, field);
    const draft = fs.readFileSync(path.join(root, observation.draftPath), "utf8");
    assert.doesNotMatch(draft, /Component:|Code:|App versions:/);
    // Another kind is refused the product options instead of ignoring them.
    const refused = runRecord(root, ["--component", "chart"]);
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /apply to --kind product-issue only/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("product-issue: the observation and its draft follow the schema and show component, code and versions", () => {
  const root = makeRoot();
  try {
    const result = spawnSync(process.execPath, [recordScript, "--root", root, "--json", "--kind", "product-issue", "--source", "runtime", "--title", "Chart does not load", "--summary", "Empty chart.", "--component", "chart", "--code", "E_CHART_EMPTY", "--app-version", "2.3.1"], { cwd: root, encoding: "utf8", env: { ...process.env, DESIGN_PIPELINE_NOW: NOW } });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const observation = readOnlyObservation(root);
    assert.deepEqual([observation.component, observation.code, observation.versions], ["chart", "E_CHART_EMPTY", ["2.3.1"]]);
    // A hand check against the schema file (no validator is installed): known keys, required keys, enum and limits.
    assert.deepEqual(Object.keys(observation).filter((key) => !Object.hasOwn(schema.properties, key)), [], "every key is in the schema");
    assert.deepEqual(schema.required.filter((key) => !Object.hasOwn(observation, key)), []);
    assert.ok(schema.properties.kind.enum.includes(observation.kind));
    assert.ok(observation.versions.length <= schema.properties.versions.maxItems);
    assert.ok(observation.versions.every((version) => version.length >= 1 && version.length <= schema.properties.versions.items.maxLength));
    assert.ok(observation.component.length <= schema.properties.component.maxLength && observation.code.length <= schema.properties.code.maxLength);
    const draft = fs.readFileSync(path.join(root, observation.draftPath), "utf8");
    assert.match(draft, /- Component: `chart`\n- Code: `E_CHART_EMPTY`\n- App versions: `2\.3\.1`/);
    assert.equal(observation.privacy.remotePublished, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("product-issue: a kind without its component or code is refused", () => {
  const root = makeRoot();
  try {
    for (const [args, pattern] of [
      [["--code", "E1"], /--component is required/],
      [["--component", "chart"], /--code is required/],
      [["--component", "chart", "--code", "x".repeat(121)], /--code must be at most 120 characters/],
    ]) {
      const result = spawnSync(process.execPath, [recordScript, "--root", root, "--kind", "product-issue", "--source", "user", "--title", "t1", "--summary", "s1", ...args], { cwd: root, encoding: "utf8" });
      assert.equal(result.status, 1, args.join(" "));
      assert.match(result.stderr, pattern);
    }
    assert.equal(fs.existsSync(path.join(root, ".design-pipeline")), false, "nothing was written");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("product-issue --report: fields default from the report file, an explicit option wins, and secrets are redacted", () => {
  const root = makeRoot();
  try {
    const token = ["ghp", "abcdefghijklmnopqrstuvwxyz1234567890"].join("_");
    const report = {
      note: `It broke. My password=hunter2 and Authorization: Bearer ${token}`,
      errorInfo: { code: "E_CHART_EMPTY", cause: "The data request failed", impact: "The chart is empty", action: "Reload the page", severity: "high" },
      context: { appVersion: "3.0.0", component: "chart", route: "/markets", viewport: { width: 390, height: 844 }, recentErrors: [`GET https://user:secret@host.test/api failed at ${path.join(root, "app.js")}`] },
      origin: "signal",
    };
    const file = path.join(root, "report.json");
    fs.writeFileSync(file, JSON.stringify(report));
    const result = spawnSync(process.execPath, [recordScript, "--root", root, "--json", "--kind", "product-issue", "--report", file], { cwd: root, encoding: "utf8", env: { ...process.env, DESIGN_PIPELINE_NOW: NOW } });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const observation = readOnlyObservation(root);
    assert.deepEqual([observation.component, observation.code, observation.versions, observation.severity, observation.source], ["chart", "E_CHART_EMPTY", ["3.0.0"], "high", "runtime"]);
    assert.equal(observation.title, "chart: E_CHART_EMPTY");
    assert.match(observation.summary, /^The data request failed Impact: The chart is empty Action: Reload the page$/);
    const stored = JSON.stringify(observation) + fs.readFileSync(path.join(root, observation.draftPath), "utf8");
    for (const secret of ["hunter2", token, "user:secret", root]) assert.ok(!stored.includes(secret), `${secret.slice(0, 12)} is redacted`);
    assert.match(stored, /password=\[REDACTED\]/);
    assert.ok(observation.evidence.some((item) => item === "Route: /markets"));
    assert.ok(observation.evidence.some((item) => item === "Viewport: 390x844"));
    // An explicit option beats the file's value.
    const again = spawnSync(process.execPath, [recordScript, "--root", root, "--json", "--kind", "product-issue", "--report", file, "--app-version", "3.1.0", "--source", "user", "--severity", "low"], { cwd: root, encoding: "utf8", env: { ...process.env, DESIGN_PIPELINE_NOW: NOW } });
    assert.equal(again.status, 0, again.stderr);
    const merged = readOnlyObservation(root);
    assert.deepEqual([merged.versions, merged.source, merged.severity, merged.occurrences], [["3.0.0", "3.1.0"], "user", "low", 2]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("product-issue --report: an ErrorInfo missing a field is rejected naming it, and no observation is written", () => {
  for (const field of ["code", "cause", "impact", "action"]) {
    const root = makeRoot();
    try {
      const info = { code: "E1", cause: "It failed", impact: "Nothing loads", action: "Reload" };
      info[field] = "";
      const file = path.join(root, "report.json");
      fs.writeFileSync(file, JSON.stringify({ errorInfo: info, context: { component: "chart", appVersion: "1.0.0" }, origin: "user" }));
      const result = spawnSync(process.execPath, [recordScript, "--root", root, "--kind", "product-issue", "--source", "user", "--report", file], { cwd: root, encoding: "utf8" });
      assert.equal(result.status, 1, field);
      assert.match(result.stderr, new RegExp(`${field} is required`), field);
      assert.equal(fs.existsSync(path.join(root, ".design-pipeline")), false, `${field}: nothing was written`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test("product-issue: recording makes no network request and publishes nothing", () => {
  const root = makeRoot();
  try {
    // A preload that records any attempt to reach the network and throws, so a call cannot pass silently.
    const preload = path.join(root, "no-network.cjs");
    fs.writeFileSync(preload, [
      'const calls = [];',
      'const refuse = (name) => () => { calls.push(name); throw new Error("network call: " + name); };',
      'for (const [module, names] of [["node:http", ["request", "get"]], ["node:https", ["request", "get"]], ["node:net", ["connect", "createConnection"]], ["node:dns", ["lookup", "resolve"]], ["node:child_process", ["spawn", "exec", "execFile", "spawnSync", "execSync", "execFileSync"]]]) {',
      '  const target = require(module);',
      '  for (const name of names) target[name] = refuse(module + "." + name);',
      '}',
      'globalThis.fetch = refuse("fetch");',
      'process.on("exit", () => { require("node:fs").writeFileSync(process.env.CALLS_FILE, JSON.stringify(calls)); });',
    ].join("\n"));
    const callsFile = path.join(root, "calls.json");
    const result = spawnSync(process.execPath, ["-r", preload, recordScript, "--root", root, "--json", "--kind", "product-issue", "--source", "user", "--title", "Chart does not load", "--summary", "Empty chart.", "--component", "chart", "--code", "E1", "--app-version", "1.0.0"], { cwd: root, encoding: "utf8", env: { ...process.env, CALLS_FILE: callsFile } });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.deepEqual(JSON.parse(fs.readFileSync(callsFile, "utf8")), []);
    const observation = observations(root)[0];
    assert.equal(observation.privacy.remotePublished, false);
    assert.equal(Object.hasOwn(observation, "publication"), false);
    assert.match(fs.readFileSync(path.join(root, observation.draftPath), "utf8"), /Remote publication: not performed/);
    // The preload really refuses: the same call made by the test's own preload throws.
    const probe = spawnSync(process.execPath, ["-r", preload, "-e", 'require("node:https").request("https://example.invalid")'], { cwd: root, encoding: "utf8", env: { ...process.env, CALLS_FILE: callsFile } });
    assert.notEqual(probe.status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(callsFile, "utf8")), ["node:https.request"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
