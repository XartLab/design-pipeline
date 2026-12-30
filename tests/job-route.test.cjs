"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const repoRoot = path.resolve(__dirname, "..");
const cli = path.join(repoRoot, "skill/scripts/designer-pipeline.cjs");
const packageResources = JSON.parse(fs.readFileSync(path.join(repoRoot, "skill/references/package-resources.json"), "utf8"));
const bundledRegistry = JSON.parse(fs.readFileSync(path.join(repoRoot, "skill/references/job-registry.json"), "utf8"));
const { canonicalJson, sha256 } = require("../skill/scripts/contract-utils.cjs");
const {
  KERNEL_STEPS,
  PLAN_SCHEMA,
  ROUTE_SCHEMA,
  buildJobPlan,
  classifyDeliverableForm,
  loadCommandCatalog,
  loadJobRegistry,
  routeCommand,
  routeJob,
  validateJobPlan,
  validateJobRegistry,
} = require("../skill/scripts/job-route-core.cjs");

function run(args, cwd = repoRoot) {
  const child = spawnSync(process.execPath, [cli, ...args, "--json"], {
    cwd,
    encoding: "utf8",
    windowsHide: true,
  });
  let output;
  try { output = JSON.parse(child.stdout); } catch { output = { stdout: child.stdout, stderr: child.stderr }; }
  return { ...child, output };
}

function knowledge(id, command, action, admission) {
  return { id, command, action, admission };
}

function job(overrides) {
  return {
    id: "product-design",
    activation: "default",
    priority: 0,
    keywords: ["design"],
    primaryKnowledge: knowledge("prism", "prism", "route", "inert"),
    secondaries: [],
    kernel: ["foundation", "toolchain"],
    ...overrides,
  };
}

function registry(jobs) {
  return { schema: "design-pipeline.job-registry.v1", version: "1", jobs };
}

test("packages the job registry, schemas, and dispatcher core", () => {
  assert.equal(loadJobRegistry().jobs.length, bundledRegistry.jobs.length);
  assert.equal(bundledRegistry.jobs.filter((entry) => entry.activation === "default").length, 1);
  for (const resource of [
    "scripts/job-route-core.cjs",
    "references/job-registry.json",
    "references/schemas/job-registry.schema.json",
    "references/schemas/job-route.schema.json",
    "references/schemas/job-plan.schema.json",
  ]) assert.ok(packageResources.required.includes(resource), resource);
});

test("invalid registries fail closed", () => {
  assert.throws(() => validateJobRegistry({ schema: "nope", version: "1", jobs: [job()] }), /unsupported job registry schema/);
  assert.throws(() => validateJobRegistry(registry([])), /job registry has no jobs/);
  assert.throws(() => validateJobRegistry(registry([job({ id: "a" }), job({ id: "a", activation: "explicit" })])), /duplicate job a/);
  assert.throws(() => validateJobRegistry(registry([job({ activation: "explicit" })])), /exactly one default job/);
  assert.throws(
    () => validateJobRegistry(registry([job(), job({ id: "other", activation: "default" })])),
    /exactly one default job/,
  );
  const missing = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-job-route-"));
  try {
    const file = path.join(missing, "broken.json");
    fs.writeFileSync(file, "{");
    assert.throws(() => loadJobRegistry(file), /cannot read job registry/);
  } finally {
    fs.rmSync(missing, { recursive: true, force: true });
  }
});

test("clone briefs dispatch to website-clone as the only primary", () => {
  const result = routeJob({ query: "clone this live landing page 1:1" });
  assert.equal(result.schema, ROUTE_SCHEMA);
  assert.equal(result.status, "ready");
  assert.equal(result.job, "website-clone");
  assert.equal(result.ambiguous, false);
  assert.equal(result.primaryKnowledge.id, "website-cloning");
  assert.deepEqual(result.secondaries, []);
  assert.ok(result.next.some((step) => step.command === "foundation" && step.role === "kernel"));
  assert.ok(result.next.some((step) => step.command === "toolchain" && step.role === "kernel"));
  assert.equal(result.next.filter((step) => step.role === "primary").length, 0);
  assert.deepEqual(KERNEL_STEPS.map((step) => step.command), ["foundation", "toolchain"]);

  const chinese = routeJob({ query: "复刻这个网站" });
  assert.equal(chinese.job, "website-clone");
  assert.equal(chinese.status, "ready");
});

test("explicit jobs beat scored jobs, and default catches unmatched briefs", () => {
  const explicit = routeJob({ query: "clone this gsap landing page" });
  assert.equal(explicit.job, "website-clone");

  const scored = routeJob({ query: "gsap scrolltrigger playbook" });
  assert.equal(scored.status, "ready");
  assert.equal(scored.job, "technique");
  assert.equal(scored.primaryKnowledge.admission, "inert");
  assert.equal(scored.secondaries[0].id, "prism");

  const fallback = routeJob({ query: "make a quiet operations dashboard" });
  assert.equal(fallback.job, "product-design");
  assert.equal(fallback.confidence, "low");
  assert.equal(fallback.primaryKnowledge.id, "prism");
});

test("refine intents route to the refine-intents guide in English and Chinese", () => {
  const guide = "references/refine-intents.md";
  assert.ok(fs.existsSync(path.join(repoRoot, "skill", guide)), guide);
  assert.ok(packageResources.required.includes(guide), guide);
  for (const [query, keyword] of [
    ["critique this page", "critique"],
    ["帮我点评一下这个页面", "点评"],
    ["make this quieter", "quieter"],
    ["这页太吵了，克制一点", "太吵"],
    ["distill this screen", "distill"],
    ["帮我把这页收一收", "收一收"],
    ["polish before ship", "polish"],
    ["上线前打磨一遍", "打磨"],
  ]) {
    const result = run(["route", "--root", repoRoot, "--query", query]);
    assert.equal(result.status, 0, `${query}: ${result.stderr || result.stdout}`);
    assert.equal(result.output.status, "ready", query);
    assert.equal(result.output.job, "refine-intents", query);
    assert.ok(result.output.candidates[0].score > 0, query);
    assert.ok(result.output.candidates[0].matchedKeywords.includes(keyword), query);
    assert.notEqual(result.output.confidence, "low", query);
    assert.equal(`references/${result.output.primaryKnowledge.id}.md`, guide, query);
    assert.equal(result.output.primaryKnowledge.admission, "ready", query);
    // The guide is read, not executed: the route adds no step beyond the kernel.
    assert.deepEqual(result.output.next.map((step) => step.role), ["kernel", "kernel"], query);
  }
  for (const keyword of ["critique", "评审", "点评", "polish", "打磨", "抛光", "distill", "精简", "收一收", "quieter", "太吵", "降噪", "克制"]) {
    assert.equal(routeJob({ query: keyword }).job, "refine-intents", keyword);
  }
});

test("industrial sci-fi sheet briefs route to the industrial-document-sheets guide in English and Chinese", () => {
  const guide = "references/industrial-document-sheets.md";
  assert.ok(fs.existsSync(path.join(repoRoot, "skill", guide)), guide);
  assert.ok(packageResources.required.includes(guide), guide);
  for (const [query, keyword] of [
    ["a poster about the Tay Bridge collapse in an Arknights style", "arknights"],
    ["Endfield-style information sheet about a glacier", "endfield"],
    ["industrial sci-fi poster about a measurement", "industrial sci-fi"],
    ["做一张关于圭表测影的舟工业信息图", "舟工业"],
    ["方舟风的海报，主题是三峡大坝", "方舟风"],
    ["终末地风格的档案卡", "终末地"],
    ["冷工业配色的信息图", "冷工业"],
    ["做一个工业风界面的监控屏", "工业风界面"],
  ]) {
    const result = run(["route", "--root", repoRoot, "--query", query]);
    assert.equal(result.status, 0, `${query}: ${result.stderr || result.stdout}`);
    assert.equal(result.output.status, "ready", query);
    assert.equal(result.output.job, "industrial-document-sheets", query);
    assert.ok(result.output.candidates[0].matchedKeywords.includes(keyword), query);
    assert.notEqual(result.output.confidence, "low", query);
    assert.equal(`references/${result.output.primaryKnowledge.id}.md`, guide, query);
    assert.deepEqual(result.output.next.map((step) => step.role), ["kernel", "kernel"], query);
  }
  // A stronger or explicit job still wins, and an unrelated "industrial" brief keeps the default job.
  assert.equal(routeJob({ query: "clone this page in an Arknights style" }).job, "website-clone");
  assert.equal(routeJob({ query: "make an industrial inventory dashboard" }).job, "product-design");
});

test("briefs that name tactile-design or ask for its look route to the tactile-product-ui direction", () => {
  const guide = "references/tactile-product-ui.md";
  assert.ok(fs.existsSync(path.join(repoRoot, "skill", guide)), guide);
  assert.ok(packageResources.required.includes(guide), guide);
  for (const [query, keyword] of [
    ["build the settings page with tactile-design", "tactile-design"],
    ["use the tactile design system for the billing dashboard", "tactile design"],
    ["a tactile UI for the admin table", "tactile ui"],
    ["a tactile, layered, quiet dashboard", "tactile, layered"],
    ["做一个触感界面的设置页", "触感界面"],
    ["触感设计的后台管理", "触感设计"],
    ["触感风的控制台", "触感风"],
  ]) {
    const result = run(["route", "--root", repoRoot, "--query", query]);
    assert.equal(result.status, 0, `${query}: ${result.stderr || result.stdout}`);
    assert.equal(result.output.status, "ready", query);
    assert.equal(result.output.job, "tactile-product-ui", query);
    assert.ok(result.output.candidates[0].matchedKeywords.includes(keyword), query);
    assert.equal(`references/${result.output.primaryKnowledge.id}.md`, guide, query);
  }
  // Opt-in: a plain product brief or a loose "tactile" word keeps its route, and the direction is not a default layer.
  assert.equal(routeJob({ query: "design a settings page for the dashboard" }).job, "product-design");
  assert.notEqual(routeJob({ query: "build a tactile keyboard prototype" }).job, "tactile-product-ui");
  assert.equal(routeJob({ query: "clone this page in a tactile-design style" }).job, "website-clone");
});

test("a refine word does not take a brief from an explicit job or a stronger scored match", () => {
  assert.equal(routeJob({ query: "clone this page and polish it" }).job, "website-clone");
  assert.equal(routeJob({ query: "critique this three.js scene" }).job, "graphics-runtime");
  assert.equal(routeJob({ query: "polish the gsap scrolltrigger animation" }).job, "technique");
  const single = routeJob({ query: "polish the animation" });
  assert.equal(single.status, "ready");
  assert.equal(single.job, "refine-intents");
});

test("game VFX and shader briefs select graphics without a library name", () => {
  for (const query of [
    "制作游戏法术 VFX 效果，蓄力、冲击波、火花和消散，GPU shader，可重播和调整强度",
    "开发游戏特效：蓄力、冲击和消散",
    "Build a GLSL material editor",
    "Implement a WGSL compute effect",
  ]) {
    const result = routeJob({ query });
    assert.equal(result.status, "ready", query);
    assert.equal(result.job, "graphics-runtime", query);
    assert.equal(result.primaryKnowledge.id, "graphics-runtime", query);
  }
  const ordinary = routeJob({ query: "Build a material settings form" });
  assert.equal(ordinary.job, "product-design");
  const film = routeJob({ query: "Create a product launch video demonstrating a VFX shader" });
  assert.equal(film.job, "motion-graphics");
  assert.equal(film.deliverableForm, "product-launch-video");
});

test("equal explicit score and priority needs clarification instead of a silent primary", () => {
  const result = routeJob({ query: "clone this holosticker" });
  assert.equal(result.status, "needs-clarification");
  assert.equal(result.job, null);
  assert.equal(result.deliverableForm, "ui-motion");
  assert.equal(result.ambiguous, true);
  assert.equal(result.primaryKnowledge, null);
  assert.deepEqual(result.next, []);
  assert.ok(result.candidates.some((candidate) => candidate.id === "website-clone"));
  assert.ok(result.candidates.some((candidate) => candidate.id === "holosticker"));
});

test("selecting a catalog does not make it executable-ready", () => {
  const result = routeJob({ query: "ingest designmd.directory skills" });
  assert.equal(result.job, "designmd-ingest");
  assert.equal(result.primaryKnowledge.admission, "reference-only");
  assert.ok(result.next.some((step) => step.command === "designmd" && step.role === "primary" && step.required === true));
  assert.ok(result.next.some((step) => step.command === "prism" && step.role === "secondary" && step.required === false));

  const examples = routeJob({ query: "use dimabraven designmd-cli examples" });
  assert.equal(examples.job, "designmd-ingest");

  const motion = routeJob({ query: "make a tiktok caption animation" });
  assert.equal(motion.job, "motion-graphics");
  assert.equal(motion.primaryKnowledge.id, "iart");
  assert.equal(motion.primaryKnowledge.action, "route");
  assert.equal(motion.primaryKnowledge.admission, "inert");
});

test("a new job is a registry entry, not dispatcher source", () => {
  const extended = registry([
    ...bundledRegistry.jobs,
    job({
      id: "voice-over",
      activation: "explicit",
      priority: 90,
      keywords: ["voiceover", "配音"],
      primaryKnowledge: knowledge("hyperframes", "foundation", "check", "review"),
    }),
  ]);
  const result = routeJob({ query: "add a voiceover reel", registry: extended });
  assert.equal(result.status, "ready");
  assert.equal(result.job, "voice-over");
  assert.equal(result.primaryKnowledge.id, "hyperframes");
  assert.equal(result.primaryKnowledge.admission, "review");
});

test("public CLI routes ready briefs, clarifies ties, and rejects an extra action", () => {
  const ready = run(["route", "--root", repoRoot, "--query", "clone this landing page"]);
  assert.equal(ready.status, 0, ready.stderr || ready.stdout);
  assert.equal(ready.output.ok, true);
  assert.equal(ready.output.status, "ready");
  assert.equal(ready.output.job, "website-clone");

  const clarify = run(["route", "--root", repoRoot, "--query", "clone this holosticker"]);
  assert.equal(clarify.status, 2, clarify.stderr || clarify.stdout);
  assert.equal(clarify.output.ok, true);
  assert.equal(clarify.output.status, "needs-clarification");
  assert.equal(clarify.output.job, null);
  assert.equal(clarify.output.deliverableForm, "ui-motion");

  const invalid = run(["route", "search", "--root", repoRoot, "--query", "clone this landing page"]);
  assert.equal(invalid.status, 1);
  assert.equal(invalid.output.ok, false);
  assert.equal(invalid.output.error.code, "UNKNOWN_ARGUMENT");
});

test("CLI routes a newly registered job without changing dispatcher code", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-job-route-cli-"));
  try {
    const file = path.join(root, "job-registry.json");
    fs.writeFileSync(file, `${JSON.stringify(registry([
      ...bundledRegistry.jobs,
      job({
        id: "voice-over",
        activation: "explicit",
        priority: 90,
        keywords: ["voiceover", "配音"],
        primaryKnowledge: knowledge("hyperframes", "foundation", "check", "review"),
      }),
    ]), null, 2)}\n`);
    const result = run(["route", "--root", root, "--registry", "job-registry.json", "--query", "配音"]);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.equal(result.output.job, "voice-over");
    assert.equal(result.output.primaryKnowledge.id, "hyperframes");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a ready route writes a stable job plan and freezes admission", () => {
  const route = routeJob({ query: "gsap scrolltrigger playbook" });
  const plan = buildJobPlan(route);
  assert.equal(plan.schema, PLAN_SCHEMA);
  assert.equal(plan.jobId, "technique");
  assert.equal(plan.admission, "inert");
  assert.equal(plan.admission, plan.primaryKnowledge.admission);
  const { planSha256, ...body } = plan;
  assert.equal(planSha256, sha256(canonicalJson(body)));
  assert.equal(buildJobPlan(route).planSha256, planSha256);
  assert.deepEqual(validateJobPlan(plan), plan);
});

test("clarification and blocked routes cannot be written as a job plan", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-job-plan-"));
  try {
    const output = path.join(root, "job-plan.json");
    const clarify = run(["route", "--root", root, "--query", "clone this holosticker", "--write", "--output", "job-plan.json"]);
    assert.equal(clarify.status, 1);
    assert.equal(clarify.output.ok, false);
    assert.match(clarify.output.error.message, /only a ready route/);
    assert.equal(fs.existsSync(output), false);

    const ready = run(["route", "--root", root, "--query", "clone this landing page", "--write", "--output", "job-plan.json"]);
    assert.equal(ready.status, 0, ready.stderr || ready.stdout);
    assert.equal(ready.output.planSha256.length, 64);
    const written = JSON.parse(fs.readFileSync(output, "utf8"));
    assert.equal(written.schema, PLAN_SCHEMA);
    assert.equal(written.jobId, "website-clone");
    assert.equal(written.planSha256, ready.output.planSha256);
    assert.equal(written.admission, written.primaryKnowledge.admission);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("page product language does not imply a video job or form", () => {
  for (const query of [
    "Build a product showcase landing page",
    "Create a product demo page",
    "Design a product launch website",
    "Make a product dashboard",
  ]) {
    const result = routeJob({ query });
    assert.equal(result.job, "product-design", query);
    assert.equal(result.deliverableForm, "ui-motion", query);
    assert.equal(result.primaryKnowledge.id, "prism", query);
  }
  const ordinary = routeJob({ query: "Add subtle hover animation" });
  assert.notEqual(ordinary.job, "motion-graphics", "ordinary hover must not select the video job");
  assert.equal(ordinary.deliverableForm, "ui-motion");
});

test("product video variants select motion-graphics and product-launch-video", () => {
  for (const query of [
    "Create an HTML product launch video",
    "Create a product demo video",
    "Create a product showcase video",
    "Create a product showcase animation",
    "Create a product promotional video",
    "制作 HTML 产品发布宣传视频",
    "制作产品推广视频",
    "制作产品宣传展示动画",
    "制作产品宣传动画",
    "制作宣传片",
  ]) {
    const result = routeJob({ query });
    assert.equal(result.status, "ready", query);
    assert.equal(result.job, "motion-graphics", query);
    assert.equal(result.deliverableForm, "product-launch-video", query);
  }
});

test("product promo film phrasings select product-launch-video in English and Chinese", () => {
  for (const query of [
    "Make a 12-second promotional film for a node-canvas app where a typed prompt connects to a generated image and the image drops into a storyboard strip. Use the design-pipeline skill.",
    "Make a 15-second launch film for a developer CLI that turns a messy log into a clean report with one command. Use the design-pipeline skill.",
    "制作一支 Tern 产品宣传动画（product animation / product launch video）",
    "Make a promotional film for our app",
    "Make a promo film for our app",
    "Cut a promo reel",
    "Make promo clips for socials",
    "Make a launch trailer",
    "Make a launch teaser",
    "Create promotional videos",
    "Create a promotional movie",
    "Create a product trailer",
    "Create a product teaser",
    "Make a product film",
    "Make a product launch trailer",
    "Make a product walkthrough video",
    "Make a product tour video",
    "Make a showcase video for our app",
    "Make a showcase reel",
    "做一个宣传视频",
    "做一个推广视频",
    "推广片",
    "广告片",
    "做一个宣传短片",
    "做一个广告视频",
    "产品介绍短片",
    "产品演示片",
  ]) {
    const result = routeJob({ query });
    assert.equal(result.status, "ready", query);
    assert.equal(result.deliverableForm, "product-launch-video", query);
    assert.equal(result.job, "motion-graphics", query);
  }
  for (const query of ["Make a product promo for X", "Make a launch-film", "Make a 30-second promo spot", "Create a product feature film"]) {
    assert.equal(classifyDeliverableForm(query), "product-launch-video", query);
  }
});

test("promo language for pages, offers and UI keeps its non-video form", () => {
  for (const query of [
    "product promo code",
    "Add a product promo code field",
    "Build a product promo page",
    "Create a product promo landing page",
    "Write a product promo email",
    "Plan a product promo campaign",
    "Design a promo banner",
    "Build a launch page",
    "产品推广方案",
    "产品宣传册",
    "宣传海报",
    "Add a showcase animation to the hero section",
    "Build a product showcase landing page",
    "制作产品宣传页面",
  ]) {
    const result = routeJob({ query });
    assert.equal(result.deliverableForm, "ui-motion", query);
    assert.notEqual(result.job, "motion-graphics", query);
  }
});

test("a persisted plan whose query now classifies as a product promo is rejected, not rewritten", () => {
  const query = "Make a promotional film for our app";
  const plan = buildJobPlan(routeJob({ query }));
  assert.equal(plan.deliverableForm, "product-launch-video");
  const { planSha256, ...body } = { ...plan, deliverableForm: "motion-graphics-video" };
  const stale = { ...body, planSha256: sha256(canonicalJson(body)) };
  const snapshot = JSON.stringify(stale);
  assert.throws(() => validateJobPlan(stale), (error) => {
    assert.match(error.message, /deliverable-form conflict/);
    assert.match(error.message, /stored motion-graphics-video, query classifies as product-launch-video/);
    assert.match(error.message, /re-plan/);
    assert.doesNotMatch(error.message, /`designer-pipeline /, "project-less plan validation must not advertise an unbound command");
    return true;
  });
  assert.equal(JSON.stringify(stale), snapshot);
});

test("job plans reject missing or blank route queries before classification", () => {
  const route = routeJob({ query: "Build a settings page" });
  for (const query of [undefined, null, 42, "", "   "]) {
    assert.throws(() => buildJobPlan({ ...route, query }), /ready route query is invalid/);
  }
});

test("deliverable forms are derived from query and protected by the plan hash", () => {
  const forms = [
    ["Create an HTML product launch video", "product-launch-video"],
    ["制作 HTML 产品发布宣传视频", "product-launch-video"],
    ["Create a kinetic typography video", "motion-graphics-video"],
    ["Build a scrollytelling page", "scrollytelling-page"],
    ["制作滚动叙事页面", "scrollytelling-page"],
    ["Build an interactive page", "interactive-page"],
    ["制作交互页面", "interactive-page"],
    ["Add subtle hover animation", "ui-motion"],
  ];
  for (const [query, form] of forms) {
    const route = routeJob({ query });
    assert.equal(route.deliverableForm, form);
    const plan = buildJobPlan(route);
    assert.equal(plan.query, query);
    assert.equal(validateJobPlan(plan).deliverableForm, form);
    assert.throws(() => validateJobPlan({ ...plan, query: query + " changed" }), /hash does not match/);
    assert.throws(() => validateJobPlan({ ...plan, deliverableForm: form === "ui-motion" ? "interactive-page" : "ui-motion" }), /hash does not match/);
  }
  const plan = buildJobPlan(routeJob({ query: "HTML product launch video" }));
  const { planSha256, ...body } = { ...plan, deliverableForm: "scrollytelling-page" };
  assert.throws(() => validateJobPlan({ ...body, planSha256: sha256(canonicalJson(body)) }), /deliverable-form conflict/);
});

test("a persisted route supplies an executable typed toolchain handoff", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-request-handoff-"));
  try {
    const routed = run(["route", "--root", root, "--query", "Three.js enamel component with GLSL", "--write", "--output", "job-plan.json"]);
    assert.equal(routed.status, 0, routed.stdout);
    assert.equal(routed.output.handoff?.action, "request");
    assert.deepEqual(routed.output.handoff.requiredInputs, ["framework", "graphics.family or graphics.adapter (or existing.graphics)"]);
    fs.writeFileSync(path.join(root, "stack-input.json"), JSON.stringify({ framework: "agnostic", graphics: { adapter: "threejs" } }));
    const argv = routed.output.handoff.argv;
    const child = spawnSync(argv[0], argv.slice(1), { cwd: root, encoding: "utf8", windowsHide: true });
    assert.equal(child.status, 0, child.stdout || child.stderr);
    const prepared = JSON.parse(child.stdout);
    assert.equal(prepared.status, "prepared");
    const request = JSON.parse(fs.readFileSync(path.join(root, "toolchain-request.json"), "utf8"));
    assert.equal(request.brief, "Three.js enamel component with GLSL");
    assert.equal(request.jobPlanSha256, routed.output.planSha256);
    assert.equal(request.jobPlanPath, "job-plan.json");
    assert.equal(request.jobId, "graphics-runtime");
    const resolved = run(["toolchain", "resolve", "--root", root, "--artifact", "toolchain-request.json"]);
    assert.equal(resolved.status, 0, resolved.stdout);
    assert.equal(resolved.output.plan.graphics.id, "threejs");
    assert.equal(resolved.output.plan.jobPlanSha256, routed.output.planSha256);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("a persisted film route hands off to the film workflow, not a toolchain request", () => {
  const cases = [["制作产品宣传动画", "product-launch-video"], ["Create a kinetic typography video", "motion-graphics-video"]];
  let exercised = 0;
  for (const [query, form] of cases) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-film-handoff-"));
    try {
      const routed = run(["route", "--root", root, "--query", query, "--write", "--output", "job-plan.json"]);
      assert.equal(routed.status, 0, routed.stdout);
      assert.equal(JSON.parse(fs.readFileSync(path.join(root, "job-plan.json"), "utf8")).deliverableForm, form);
      const { handoff } = routed.output;
      assert.equal(handoff.command, "next");
      assert.equal(handoff.requestPath, undefined);
      assert.match(handoff.note, /a film with a bound plan is standard/);
      assert.deepEqual(handoff.argv.slice(2), ["next", "--root", root, "--project-root", root, "--deliverable", "film", "--job-plan", "job-plan.json"]);
      const child = spawnSync(handoff.argv[0], handoff.argv.slice(1), { cwd: root, encoding: "utf8", windowsHide: true });
      assert.equal(child.status, 0, child.stdout || child.stderr);
      assert.equal(JSON.parse(child.stdout).deliverable, "film");
      const state = JSON.parse(fs.readFileSync(path.join(root, ".design-pipeline/state.json"), "utf8"));
      assert.equal(state.jobPlan.jobPlanSha256, routed.output.planSha256);
      exercised += 1;
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
  assert.equal(exercised, cases.length);
});

test("the film handoff binds the plan when run from outside the project", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-film-handoff-root-"));
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-film-handoff-cwd-"));
  try {
    const routed = run(["route", "--root", root, "--query", "制作产品宣传动画", "--write", "--output", "job-plan.json"]);
    assert.equal(routed.status, 0, routed.stdout);
    const { handoff } = routed.output;
    assert.equal(handoff.action, "bind-film");
    const child = spawnSync(handoff.argv[0], handoff.argv.slice(1), { cwd: elsewhere, encoding: "utf8", windowsHide: true });
    assert.equal(child.status, 0, child.stdout || child.stderr);
    assert.equal(JSON.parse(child.stdout).deliverable, "film");
    const state = JSON.parse(fs.readFileSync(path.join(root, ".design-pipeline/state.json"), "utf8"));
    assert.equal(state.jobPlan.jobPlanSha256, routed.output.planSha256);
    assert.equal(fs.existsSync(path.join(elsewhere, ".design-pipeline")), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(elsewhere, { recursive: true, force: true });
  }
});

test("request handoff rejects missing choices, binding drift and unsafe output before writing", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-request-boundaries-"));
  try {
    const plan = buildJobPlan(routeJob({ query: "Three.js enamel component with GLSL" }));
    const planFile = path.join(root, "job-plan.json");
    const choicesFile = path.join(root, "stack-input.json");
    const valid = { framework: "agnostic", graphics: { adapter: "threejs" } };
    fs.symlinkSync(root, path.join(root, "alias"), process.platform === "win32" ? "junction" : "dir");
    const cases = [
      { choices: {}, pattern: /framework/ },
      { choices: { ...valid, jobPlanSha256: "0".repeat(64) }, pattern: /jobPlanSha256/ },
      { choices: { ...valid, brief: "different query" }, pattern: /brief/ },
      { choices: valid, plan: { ...plan, query: plan.query + " drift" }, pattern: /hash does not match/ },
      { choices: valid, output: "../escaped-request.json", pattern: /inside|outside/ },
      { choices: valid, output: "job-plan.json", pattern: /overwrite/ },
      { choices: valid, output: "stack-input.json", pattern: /overwrite/ },
      { choices: valid, output: "alias/job-plan.json", pattern: /overwrite/ },
      ...(process.platform === "win32" ? [{ choices: valid, output: "JOB-PLAN.JSON", pattern: /overwrite/ }] : []),
    ];
    for (const entry of cases) {
      fs.writeFileSync(planFile, JSON.stringify(entry.plan || plan));
      fs.writeFileSync(choicesFile, JSON.stringify(entry.choices));
      const originalPlan = fs.readFileSync(planFile, "utf8");
      const originalChoices = fs.readFileSync(choicesFile, "utf8");
      const result = run(["toolchain", "request", "--root", root, "--plan", "job-plan.json", "--artifact", "stack-input.json", "--write", "--output", entry.output || "toolchain-request.json"]);
      assert.equal(result.status, 1, result.stdout);
      assert.match(result.output.error.message, entry.pattern);
      assert.equal(fs.existsSync(path.join(root, "toolchain-request.json")), false);
      assert.equal(fs.readFileSync(planFile, "utf8"), originalPlan);
      assert.equal(fs.readFileSync(choicesFile, "utf8"), originalChoices);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("route handoff keeps choices and request separate from any legal plan output", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "design-pipeline-handoff-names-"));
  try {
    for (const planPath of ["stack-input.json", "toolchain-request.json"]) {
      const routed = run(["route", "--root", root, "--query", "Three.js enamel component with GLSL", "--write", "--output", planPath]);
      assert.equal(routed.status, 0, routed.stdout);
      const { handoff } = routed.output;
      assert.notEqual(handoff.choicesPath, planPath);
      fs.writeFileSync(path.join(root, handoff.choicesPath), JSON.stringify({ framework: "agnostic", graphics: { adapter: "threejs" } }));
      const child = spawnSync(handoff.argv[0], handoff.argv.slice(1), { cwd: root, encoding: "utf8", windowsHide: true });
      assert.equal(child.status, 0, child.stdout || child.stderr);
      const prepared = JSON.parse(child.stdout);
      assert.equal(prepared.request.jobPlanPath, planPath);
      assert.equal(JSON.parse(fs.readFileSync(path.join(root, planPath), "utf8")).schema, PLAN_SCHEMA);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("routes a sentence to one command of commands.json, planned ones included", () => {
  const catalog = loadCommandCatalog();
  assert.ok(catalog.commands.length >= 40);
  for (const command of catalog.commands) {
    const route = catalog.routes[command.name];
    const result = routeCommand({ query: route.example, catalog });
    assert.equal(result.status, "ready", `${command.name}: ${JSON.stringify(result.candidates)}`);
    assert.equal(result.command, command.name, `${command.name} example routed to ${result.command}`);
    assert.equal(result.invoke, `/design-pipeline:${command.name}`);
    assert.equal(result.built, command.status !== "planned");
  }
  assert.deepEqual(Object.keys(catalog.routes).sort(), catalog.commands.map((command) => command.name).sort());
});

test("a command route asks when two commands tie or none matches, and a longer phrase beats a bare word", () => {
  const catalog = {
    commands: [{ name: "alpha", summary: "a", group: "开始设计前", kind: "judged" }, { name: "beta", summary: "b", group: "开始设计前", kind: "judged" }],
    routes: { alpha: { keywords: ["tune", "tune the panel"] }, beta: { keywords: ["tune", "panel"] } },
  };
  assert.equal(routeCommand({ query: "tune it", catalog }).status, "needs-clarification");
  assert.deepEqual(routeCommand({ query: "tune it", catalog }).candidates.map((c) => c.command), ["alpha", "beta"]);
  assert.equal(routeCommand({ query: "tune the panel", catalog }).command, "alpha");
  const none = routeCommand({ query: "xyz", catalog });
  assert.equal(none.status, "needs-clarification");
  assert.deepEqual(none.candidates, []);
  assert.equal(routeCommand({ query: "retuned", catalog }).status, "needs-clarification");
  assert.throws(() => routeCommand({ query: " ", catalog }));
});

test("an undecided keyword route hands the agent every built command instead of a dead end", () => {
  const catalog = loadCommandCatalog();
  const built = catalog.commands.filter((command) => command.status !== "planned").map((command) => command.name).sort();
  const none = routeCommand({ query: "点保存以后，按钮会变宽", catalog });
  assert.equal(none.status, "needs-clarification");
  assert.deepEqual(Object.keys(none.menu).sort(), built);
  assert.ok(Object.values(none.menu).every((example) => typeof example === "string" && example.trim()));
  assert.ok(Buffer.byteLength(JSON.stringify(none.menu)) <= 5000, "the menu stays small enough to read in one tool result");
  const chosen = routeCommand({ query: "/design-pipeline:shift 点保存以后，按钮会变宽", catalog });
  assert.equal(chosen.command, "shift");
  assert.ok(chosen.practice.action);
  assert.equal(chosen.menu, undefined);
  assert.equal(chosen.confidence, undefined);
  assert.equal(routeCommand({ query: "/design-pipeline:nope 按钮", catalog }).menu, undefined);
});

test("one bare topic word is a low-confidence route that carries the menu", () => {
  const catalog = loadCommandCatalog();
  const weak = routeCommand({ query: "手机上点完按钮一直停在高亮的颜色", catalog });
  assert.equal(weak.status, "ready");
  assert.equal(weak.confidence, "low");
  assert.ok(weak.menu.touch);
  for (const query of ["颜色", "/polish", "关闭弹窗后焦点丢了", "the shadows and nested border radius look wrong"]) {
    const sure = routeCommand({ query, catalog });
    assert.equal(sure.status, "ready", query);
    assert.equal(sure.confidence, undefined, query);
    assert.equal(sure.menu, undefined, query);
  }
});

test("route --commands names the command through the CLI without writing a plan", () => {
  const result = run(["route", "--query", "my animation drops frames and is janky", "--commands"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.output.command, "motion-perf");
  assert.equal(result.output.handoff, undefined);
  const unclear = run(["route", "--query", "make this better", "--commands"]);
  assert.equal(unclear.status, 2);
  assert.equal(unclear.output.status, "needs-clarification");
  assert.equal(unclear.output.practice, undefined);
});

test("every command round-trips its invocation and explicit requests keep their scope", () => {
  const catalog = loadCommandCatalog();
  for (const command of catalog.commands) {
    const invoke = "/design-pipeline:" + command.name;
    const plain = routeCommand({ query: invoke, catalog });
    assert.ok(plain.practice?.action && plain.practice?.check, invoke);
    for (const query of [invoke, invoke + " 颜色方向、表单和输入法", "  " + invoke.toUpperCase() + "\nreview this design"]) {
      const result = routeCommand({ query, catalog });
      assert.equal(result.invoke, invoke, query);
      assert.equal(result.command, command.name, query);
      assert.deepEqual(result.candidates.map(item => item.command), [command.name]);
      assert.equal(result.candidates[0].matchedKeywords[0], invoke);
    }
  }
  const byName = query => routeCommand({ query, catalog });
  const fromGuide = run(["route", "--commands", "--query", "/design-pipeline:color 给涨跌色加上方向箭头"]);
  assert.equal(fromGuide.status, 0);
  assert.equal(fromGuide.output.command, "color");
  assert.equal(fromGuide.output.practice.id, "color");
  assert.equal(byName("/design-pipeline:forms 连按两次下单").practice.id, "submit-once");
  assert.equal(byName("/design-pipeline:forms /ime-commit edit this field").practice.id, "ime-commit");
  assert.equal(byName("/design-pipeline:forms 输入法和重复提交").practice, undefined);
  assert.equal(byName("/design-pipeline:components /emil:interrupt-ui").practice.id, "component-design");
  for (const name of ["", "unknown", "colorful", "forms/other", "constructor"]) {
    const result = byName("/design-pipeline:" + name + " fix layout shift and input field");
    assert.equal(result.status, "needs-clarification", name);
    assert.deepEqual(result.candidates, []);
    assert.equal(result.practice, undefined);
  }
});

test("component requests distinguish caller selection, sorting and refresh recovery", () => {
  const catalog = loadCommandCatalog();
  for (const [query, command, practice] of [
    ["点选盘口把价格回填到订单", "build", "selection-binding"],
    ["让这个表格按更新时间排序", "components", "table-sort"],
    ["Retry a refresh without losing the current filter", "components", "refresh-retry"],
    ["一次点击后提交失败", "forms", "forms-and-inputs"],
    ["给已有按钮加个状态", "components", "component-design"],
  ]) {
    const result = routeCommand({ query, catalog });
    assert.deepEqual([result.command, result.practice?.id], [command, practice], query);
  }
  for (const query of ["恢复备份，原地恢复", "帮我写一条通知"]) {
    assert.equal(routeCommand({ query, catalog }).status, "needs-clarification", query);
  }
});

test("a named skill selects its own topic with provenance and one matching guide section", () => {
  const catalog = loadCommandCatalog();
  const { parity } = require("../skill/commands/commands.json");
  const publicSkills = new Set(require("../skill/vendor/emil-skills/manifest.json").skills.map(item => item.name));
  const bundledSkills = new Set(fs.readdirSync(path.join(repoRoot, "skill/vendor/interface-discipline/upstream/skills")));
  const guide = fs.readFileSync(path.join(repoRoot, "skill/references/frontend-practice.md"), "utf8");
  const ids = new Set();
  for (const command of catalog.commands) {
    const practices = catalog.routes[command.name].practices || [];
    assert.deepEqual(practices.filter(item => !["local", "companion"].includes(item.basis)).map(item => item.id).sort(), [...command.counterparts].sort(), command.name);
    for (const { id, basis, example, action, check } of practices) {
      assert.ok(!ids.has(id), id);
      ids.add(id);
      assert.equal(basis, id.startsWith("kubai-") ? "companion" : publicSkills.has(id) ? "public" : bundledSkills.has(id) ? "bundled" : parity.skills.includes(id) ? "inferred" : "local", id);
      if (basis === "bundled") assert.ok(action.includes("vendor/interface-discipline/upstream/skills/" + id + "/UPSTREAM-SKILL.md"), id);
      const result = routeCommand({ catalog, query: id });
      assert.equal(result.command, command.name, id);
      assert.equal(result.built, true, id);
      assert.equal(result.practice.id, id);
      assert.equal(result.practice.basis, basis);
      assert.equal(result.practice.action, basis === "public" ? "designer-pipeline skill --reference emil/" + id + " --list" : action, id);
      assert.equal(result.practice.check, "designer-pipeline skill --reference frontend-checks --section " + id, id);
      assert.ok(JSON.stringify(result.practice).length <= 500, id);
      const section = guide.split(`\n## ${id}\n`)[1]?.split("\n## ")[0];
      assert.match(example, /[\u3400-\u9fff]/, id);
      const selection = routeCommand({ catalog, query: example }).practice;
      assert.equal(selection?.id, id, example);
      if (basis === "public") {
        assert.ok(selection.action.startsWith("designer-pipeline skill --reference emil/" + id + " --section "), example);
      }
      assert.ok(section?.includes(example) && section.includes("frontend-checks.md#" + id), id);
      assert.ok(section.includes(basis === "public" ? "skills/" + id + "/UPSTREAM-SKILL.md" : action), id);
      assert.ok(!section.includes(check), id);
      const { readSection } = require("../skill/scripts/guide-core.cjs");
      assert.ok(readSection(undefined, { reference: "frontend-checks", section: id }).markdown.includes(check));
    }
  }
  assert.deepEqual(parity.skills.filter(name => !ids.has(name) && !parity.elsewhere[name]), []);
  assert.equal(routeCommand({ catalog, query: "/emil:interrupt-ui review this design" }).command, "interrupt");
  assert.equal(routeCommand({ catalog, query: "/writing-skills make a rule for my input" }).practice.id, "writing-skills");
});

test("a companion practice hands over to one whole installed tip", (t) => {
  const catalog = loadCommandCatalog();
  const tips = Object.values(catalog.routes).flatMap(route => route.practices || []).filter(item => item.basis === "companion");
  assert.equal(tips.length, 32);
  for (const { id, tip, action } of tips) {
    const file = "kubai-design-tips/" + (tip.startsWith("notes/") ? "" : "tips/") + tip + ".md";
    assert.ok(action.startsWith("Read all of `~/.vibedesign-skills/skills/" + file + "` and follow it whole"), id);
    assert.equal(action.includes("Demo: https://vibedesign.tips/" + tip + "/"), !tip.startsWith("notes/"), id);
  }
  // Where the companion is installed, every tip named here must exist in it.
  const root = path.join(require("node:os").homedir(), ".vibedesign-skills", "skills", "kubai-design-tips");
  if (!fs.existsSync(root)) return t.diagnostic("kubai-design-tips is not installed; tip files not checked");
  for (const { id, tip } of tips) {
    assert.ok(fs.existsSync(path.join(root, tip.startsWith("notes/") ? "" : "tips", tip + ".md")), id + ": " + tip + " is not in the installed skill; update the tip name in command-routes.json");
  }
});

test("every practice cue reaches its topic and a separate occurrence of a shorter word still counts", () => {
  const catalog = loadCommandCatalog();
  for (const { practices = [] } of Object.values(catalog.routes)) {
    for (const { id, cues, sections = [] } of practices) {
      for (const cue of [...cues, ...sections.flatMap(s => s.cues)]) {
        const query = Array.isArray(cue) ? cue.join(" ") : cue;
        assert.equal(routeCommand({ catalog, query }).practice?.id, id, query);
      }
    }
  }
  assert.equal(routeCommand({ catalog, query: "弹出方向" }).practice.id, "popup-origin");
  assert.equal(routeCommand({ catalog, query: "给首页做三个设计方向" }).command, "directions");
  for (const query of ["价格列表补上方向键导航", "用方向键浏览报价，焦点看不见了"]) {
    assert.equal(routeCommand({ catalog, query }).practice.id, "touch-and-accessibility", query);
  }
  for (const query of ["方向键切换时高亮跟不上", "去掉方向键切换时的动画", "连按方向键时高亮慢半拍"]) {
    assert.equal(routeCommand({ catalog, query }).practice.id, "remove-animations", query);
  }
  assert.equal(routeCommand({ catalog, query: "弹出方向和设计方向" }).status, "needs-clarification");
  assert.equal(routeCommand({ catalog, query: "搜索时用户清空了输入框，旧结果又回来了" }).practice.id, "latest-result");
  assert.equal(routeCommand({ catalog, query: "这个输入框在输入法选字时就发送了" }).practice.id, "ime-commit");
});

test("malformed and duplicate practices fail during catalog loading", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "practice-catalog-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const item = { id: "form", basis: "local", cues: ["error"], action: "Keep draft", check: "Retry" };
  fs.writeFileSync(path.join(dir, "commands.json"), JSON.stringify({ commands: [{ name: "test" }] }));
  const part = { anchor: "button", cues: ["press"] };
  for (const bad of [
    [item, item], [{ ...item, basis: "unverified" }], [{ ...item, cues: [["submit", ""]] }], [{ ...item, check: "" }],
    [{ ...item, sections: [part] }], [{ ...item, basis: "public", sections: [part, part] }],
    [{ ...item, basis: "public", sections: [{ ...part, local: "button" }] }],
    [{ ...item, basis: "public", sections: [{ ...part, anchor: "../private" }] }],
  ]) {
    fs.writeFileSync(path.join(dir, "command-routes.json"), JSON.stringify({
      schema: "design-pipeline.command-routes.v1", routes: { test: { keywords: ["test"], practices: bad } },
    }));
    assert.throws(() => loadCommandCatalog(dir), /invalid or duplicate practice/);
  }
});

test("ordinary symptoms route to a single edit and its nearest regression, including shared commands", () => {
  const catalog = loadCommandCatalog();
  const cases = [
    ["关闭弹窗后焦点丢了", "touch", "focus-return"],
    ["旁边的操作总是误触", "touch", "neighbor-targets"],
    ["输入法选字也发出去了", "forms", "ime-commit"],
    ["提交失败以后不能丢掉草稿", "forms", "forms-and-inputs"],
    ["快速搜索时旧结果覆盖新结果", "forms", "latest-result"],
    ["Double click on place order sends two requests", "forms", "submit-once"],
    ["买卖金额小数点没对齐", "type", "decimal-alignment"],
    ["盘口从 99.99 跳到 100.00，按钮被挤走", "shift", "live-values"],
    ["关到一半按第二次没用", "interrupt", "interrupt-ui"],
    ["这个弹层感觉像从按钮展开的", "polish", "popup-origin"],
    ["The menu flickers on hover", "polish", "hover-stability"],
    ["按下保存后没有反馈", "polish", "interaction-details"],
    ["手机软键盘遮住底部按钮", "mobile", "keyboard-occlusion"],
    ["键盘弹出后仍能提交", "mobile", "keyboard-occlusion"],
    ["键盘把保存按钮挡住了", "mobile", "keyboard-occlusion"],
    ["支持键盘提交表单", "forms", "forms-and-inputs"],
    ["用键盘操作底部保存按钮", "touch", "touch-and-accessibility"],
    ["用键盘操作弹出菜单", "touch", "touch-and-accessibility"],
    ["调整底栏的输入框", "forms", "forms-and-inputs"],
    ["输入法确认后用键盘提交", "forms", "ime-commit"],
    ["像模板一样的卡片", "review", "unslop-design"],
    ["The grid fights for attention", "review", "first-read"],
    ["帮我评审界面", "review", "ui-review"],
    ["界面里有好几种硬编码颜色", "foundations", "token-drift"],
    ["禁用和启用完全看不出区别", "color", "disabled-state"],
    ["这种布局叫什么", "words", "design-vocabulary"],
    ["给已有按钮加个状态", "components", "component-design"],
    ["Turn this into a skill", "learn", "writing-skills"],
    ["记住这个偏好", "learn", "learn-taste"],
  ];
  for (const [query, command, id] of cases) {
    const result = routeCommand({ query, catalog });
    assert.equal(result.command, command, query);
    assert.equal(result.practice?.id, id, query);
    assert.ok(result.candidates.every(item => !("practice" in item)), query);
  }
  for (const query of ["帮我看看", "formidable", "a drawer", "输入法和误触", "这个接口怎么写", "旧数据覆盖了备份"]) {
    const result = routeCommand({ query, catalog });
    assert.equal(result.status, "needs-clarification", query);
    assert.equal(result.practice, undefined, query);
  }
  const tie = routeCommand({ query: "输入法和重复提交", catalog });
  assert.equal(tie.command, "forms");
  assert.equal(tie.practice, undefined);
});

test("component and choreography routes select original headings without mixing in checks", () => {
  const { readSection } = require("../skill/scripts/guide-core.cjs");
  const catalog = loadCommandCatalog();
  const read = pointer => {
    const [, reference, section] = pointer.match(/^designer-pipeline skill --reference ([\w/-]+) --section ([\w-]+)$/);
    return readSection(undefined, { reference, section }).markdown;
  };
  for (const query of [
    "工具栏上的提示有点慢，能改一下吗？", "the tooltips on our toolbar feel sluggish, can you fix them?",
    "/emil-design-eng the tooltips on our toolbar feel sluggish, can you fix them?", "/design-pipeline:craft 相邻按钮的提示重复等待",
  ]) {
    const { command, practice, group } = routeCommand({ query, catalog });
    assert.equal(command, "craft", query);
    assert.equal(group, "构建界面");
    assert.match(read(practice.action), /data-instant/);
    assert.match(read(practice.supplement), /cancelled first hover/);
    assert.match(read(practice.check), /late reopen/);
    assert.doesNotMatch(JSON.stringify(practice), /press again|audit|late reopen/);
  }
  for (const command of catalog.commands) {
    for (const item of catalog.routes[command.name].practices) {
      for (const part of item.sections || []) {
        for (const cue of part.cues) {
          const phrase = Array.isArray(cue) ? cue.join(" ") : cue;
          const { practice } = routeCommand({ query: "/" + item.id + " " + phrase, catalog });
          assert.ok(practice.action.endsWith("--section " + part.anchor), phrase);
          assert.ok(read(practice.action).length > 40);
          if (part.local) assert.ok(read(practice.supplement).length > 50);
          assert.ok(read(practice.check).length > 40);
        }
      }
    }
  }
  const tied = routeCommand({ query: "/emil-design-eng tooltip and button press", catalog });
  assert.match(tied.practice.action, /buttons-must-feel-responsive/);
  const mixed = routeCommand({ query: "/emil-design-eng price flash and button press", catalog });
  assert.match(mixed.practice.action, /--list$/);
  assert.equal(mixed.practice.supplement, undefined);
});

test("the CLI can retrieve a single practice without unrelated examples or project files", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "practice-only-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const result = run(["route", "--commands", "--query", "please prevent duplicate submission"], root);
  assert.equal(result.status, 0);
  assert.equal(result.output.practice.id, "submit-once");
  const section = run(["skill", "--reference", "frontend-practice", "--section", result.output.practice.id], root);
  assert.equal(section.status, 0, section.stderr);
  assert.ok(JSON.stringify(section.output).includes("frontend-checks.md#submit-once"));
  const check = run(result.output.practice.check.split(" ").slice(1), root);
  assert.equal(check.status, 0, check.stderr);
  assert.ok(check.output.markdown.length > 25);
  assert.ok(!JSON.stringify(section.output).includes(check.output.markdown));
  assert.doesNotMatch(JSON.stringify(section.output), /ime-commit|latest-result|writing-skills/);
  assert.deepEqual(fs.readdirSync(root), []);
});
