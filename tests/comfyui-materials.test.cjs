"use strict";

// ComfyUI recipes against a fake ComfyUI HTTP server (no GPU, no ComfyUI install): discovery and
// the install check, runs recorded in materials/licenses.json, replay, and materials check.

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { after, test } = require("node:test");
const { decodePng, encodePng } = require("../skill/scripts/png-core.cjs");
const materials = require("../skill/scripts/material-core.cjs");
const comfyui = require("../skill/scripts/comfyui-core.cjs");
const { execute } = require("../skill/scripts/cli-core.cjs");
const { inspectEnvironment } = require("../skill/scripts/doctor-report.cjs");
const { inspectDoctor } = require("../skill/scripts/cli-core.cjs");

const repoRoot = path.resolve(__dirname, "..");
const cli = path.join(repoRoot, "skill/scripts/designer-pipeline.cjs");
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "comfyui-materials-"));
after(() => fs.rmSync(temporary, { recursive: true, force: true }));

const builtinIds = comfyui.recipeIds().map((entry) => entry.id);
const recipes = builtinIds.map((id) => comfyui.loadRecipe(id).recipe);
const catalog = comfyui.loadCatalog();
const env = {};

// ---- fixtures ------------------------------------------------------------------------------

function png(width, height, seed = 0) {
  const data = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) data.set([(i * 7 + seed) % 256, (i * 13 + seed) % 256, (i * 29 + seed) % 256, 255], i * 4);
  return encodePng({ width, height, data });
}

let projects = 0;
function project({ license = "CC0", commercialUse } = {}) {
  const dir = path.join(temporary, `p${(projects += 1)}`);
  fs.mkdirSync(path.join(dir, "materials", "raw"), { recursive: true });
  fs.writeFileSync(path.join(dir, "materials", "raw", "key.png"), png(8, 6));
  fs.writeFileSync(path.join(dir, "materials", "raw", "door.png"), png(8, 6, 50));
  for (const file of ["key", "door"]) materials.addMaterial(dir, { file: `materials/raw/${file}.png`, license, author: "test", kind: "photo", ...(commercialUse === undefined ? {} : { commercialUse }) });
  return dir;
}

const textParams = new Set();
for (const recipe of recipes) for (const spec of Object.values(recipe.params || {})) if (spec.type === "text") for (const [node, input] of spec.targets) textParams.add(`${recipe.id}:${node}:${input}`);

// The object_info a server with every recipe's nodes installed would answer, built from the recipes:
// links become types, numbers FLOAT, text STRING, other strings a list of options holding the value.
// Lists alternate between the old ([[...], {}]) and the new (["COMBO", {options}]) form.
function objectInfo({ drop = new Set(), withoutModels = new Set(), extra = [] } = {}) {
  const info = {}, slots = new Set();
  for (const recipe of [...recipes, ...extra]) for (const spec of Object.values(recipe.inputs || {})) for (const [node, input] of spec.targets) slots.add(`${recipe.id}:${node}:${input}`);
  let n = 0;
  for (const recipe of [...recipes, ...extra]) {
    const choices = {};
    for (const spec of Object.values(recipe.params || {})) if (spec.choices) for (const [node, input] of spec.targets) choices[`${node}:${input}`] = spec.choices;
    for (const [nodeId, node] of Object.entries(recipe.workflow)) {
      if (drop.has(node.class_type)) continue;
      const entry = info[node.class_type] || (info[node.class_type] = { input: { required: {}, optional: {} }, output: [], name: node.class_type, python_module: "nodes" });
      for (const [input, value] of Object.entries(node.inputs)) {
        const key = `${recipe.id}:${nodeId}:${input}`;
        if (Array.isArray(value)) entry.input.required[input] = ["*"];
        else if (typeof value === "number") entry.input.required[input] = [Number.isInteger(value) ? "INT" : "FLOAT", {}];
        else if (typeof value === "boolean") entry.input.required[input] = ["BOOLEAN", {}];
        else if (input === "filename_prefix" || textParams.has(key)) entry.input.required[input] = ["STRING", {}];
        else if (slots.has(key)) entry.input.required[input] = [[], { image_upload: true }];
        else {
          const have = optionsOf(entry.input.required[input]) || [];
          const values = [...new Set([...have, value, ...(choices[`${nodeId}:${input}`] || [])])].filter((v) => !withoutModels.has(v));
          entry.input.required[input] = (n += 1) % 2 ? [values, {}] : ["COMBO", { options: values }];
        }
      }
    }
  }
  return info;
}
const optionsOf = comfyui.optionsOf;

// A fake ComfyUI: /system_stats, /object_info, /models, /upload/image, /prompt, /history, /queue, /view.
async function fakeServer({ info = objectInfo(), mode = "ok", framesPerOutput = 1, completeAfter = 2, changeOnSecondView = false } = {}) {
  const state = { requests: [], uploads: {}, prompts: [], polls: 0, views: 0 };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://fake");
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    state.requests.push(`${req.method} ${url.pathname}`);
    const send = (status, value, type = "application/json") => { res.writeHead(status, { "Content-Type": type }); res.end(type === "application/json" ? JSON.stringify(value) : value); };
    if (url.pathname === "/system_stats") return send(200, { system: { os: "nt", comfyui_version: "0.3.99", python_version: "3.12.7 (main)", pytorch_version: "2.7.0+cu128" }, devices: [{ name: "cuda:0 Fake GPU", type: "cuda", vram_total: 25769803776, vram_free: 20000000000 }] });
    if (url.pathname === "/object_info") return send(200, info);
    if (url.pathname === "/models") return send(200, ["checkpoints", "upscale_models"]);
    if (url.pathname.startsWith("/models/")) return send(200, url.pathname.endsWith("checkpoints") ? ["a.safetensors"] : ["RealESRGAN_x4plus.pth", "b.pth"]);
    if (url.pathname === "/upload/image" && req.method === "POST") {
      const form = await new Response(body, { headers: { "content-type": req.headers["content-type"] } }).formData();
      const file = form.get("image");
      state.uploads[file.name] = Buffer.from(await file.arrayBuffer());
      return send(200, { name: file.name, subfolder: "", type: form.get("type") });
    }
    if (url.pathname === "/prompt" && req.method === "POST") {
      const payload = JSON.parse(body.toString("utf8"));
      state.prompts.push(payload);
      if (mode === "reject") return send(400, { error: { type: "prompt_outputs_failed_validation", message: "Prompt outputs failed validation", details: "" }, node_errors: { 2: { errors: [{ type: "value_not_in_list", message: "Value not in list", details: "model_name: 'x.pth' not in []" }], class_type: "UpscaleModelLoader" } } });
      return send(200, { prompt_id: `prompt-${state.prompts.length}`, number: state.prompts.length, node_errors: {} });
    }
    if (url.pathname.startsWith("/history/")) {
      const id = decodeURIComponent(url.pathname.slice("/history/".length));
      state.polls += 1;
      if (mode === "crash") return req.socket.destroy();
      if (mode === "hang" || mode === "lost" || state.polls % (completeAfter + 1) !== 0) return send(200, {});
      const prompt = state.prompts.at(-1).prompt;
      if (mode === "error") return send(200, { [id]: { prompt: [], outputs: {}, status: { status_str: "error", completed: false, messages: [["execution_start", {}], ["execution_error", { node_id: "2", node_type: "ImageUpscaleWithModel", exception_message: "CUDA out of memory", exception_type: "torch.OutOfMemoryError" }]] } } });
      const outputs = {};
      for (const [nodeId, node] of Object.entries(prompt)) {
        if (typeof node.inputs.filename_prefix !== "string") continue;
        outputs[nodeId] = { images: [...Array.from({ length: framesPerOutput }, (_, i) => ({ filename: `${path.basename(node.inputs.filename_prefix)}_${String(i + 1).padStart(5, "0")}_.png`, subfolder: path.dirname(node.inputs.filename_prefix), type: "output" })), { filename: "preview_00001_.png", subfolder: "", type: "temp" }] };
      }
      return send(200, { [id]: { prompt: [], outputs, status: { status_str: "success", completed: true, messages: [] } } });
    }
    if (url.pathname === "/queue") return send(200, mode === "lost" ? { queue_running: [], queue_pending: [] } : { queue_running: [[1, state.prompts.at(-1)?.prompt ? `prompt-${state.prompts.length}` : "x", {}, {}, []]], queue_pending: [] });
    if (url.pathname === "/view") {
      state.views += 1;
      const frame = Number(/_(\d+)_\.png$/.exec(url.searchParams.get("filename"))?.[1] || 1);
      return send(200, png(16, 12, frame + (changeOnSecondView && state.views > 1 ? 99 : 0)), "image/png");
    }
    return send(404, { error: "not found" });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, state, close: () => new Promise((resolve) => server.close(resolve)) };
}

function runCli(args) {
  return new Promise((resolve) => {
    execFile(process.execPath, [cli, ...args, "--json"], { cwd: repoRoot, encoding: "utf8", windowsHide: true, env: { ...process.env, COMFYUI_URL: "" } }, (error, stdout, stderr) => {
      let json = null;
      try { json = JSON.parse(stdout); } catch { json = null; }
      resolve({ code: error ? error.code : 0, json, stdout, stderr });
    });
  });
}

function records(dir) {
  return JSON.parse(fs.readFileSync(path.join(dir, "materials", "licenses.json"), "utf8"));
}

function codes(check) {
  return check.findings.map((finding) => finding.code).sort();
}

const fast = { intervalMs: 5 };

// ---- recipes and catalog -------------------------------------------------------------------

test("every built-in recipe loads, names its node packs and records a licence for every default model", () => {
  assert.ok(recipes.length >= 6, `expected a recipe library, got ${builtinIds.join(", ")}`);
  const core = new Set(catalog.core);
  for (const recipe of recipes) {
    for (const node of Object.values(recipe.workflow)) assert.ok(core.has(node.class_type) || catalog.packOf.has(node.class_type), `${recipe.id}: ${node.class_type} is neither core nor in a catalog pack`);
    const workflow = comfyui.instantiate(recipe, { params: comfyui.previewParams(recipe), seed: 1 });
    for (const model of comfyui.modelsUsed(recipe, workflow)) assert.ok(model.license, `${recipe.id}: ${model.name} has no licence in the catalog`);
    assert.equal(recipe.workflow[Object.keys(recipe.outputs)[0]].class_type.length > 0, true);
  }
  for (const [id, pack] of Object.entries(catalog.packs)) {
    for (const key of ["repo", "license", "registryId", "managerName"]) assert.ok(pack[key], `pack ${id} lacks ${key}`);
    assert.match(pack.repo, /^https:\/\/github\.com\//);
  }
  for (const [name, model] of Object.entries(catalog.models)) {
    assert.equal(typeof model.commercialUse, "boolean", `${name} commercialUse`);
    assert.ok(model.license && model.folder, `${name} license and folder`);
  }
});

test("invalid recipes and params are refused before anything is sent", () => {
  const base = JSON.parse(fs.readFileSync(path.join(comfyui.RECIPES_DIR, "upscale.json"), "utf8"));
  const broken = (edit) => { const copy = JSON.parse(JSON.stringify(base)); edit(copy); return copy; };
  assert.throws(() => comfyui.validateRecipe(broken((r) => { r.params.model.targets = [["99", "model_name"]]; }), "upscale", "t"), (e) => e.code === "CONTRACT_INVALID" && /node 99/.test(e.message));
  assert.throws(() => comfyui.validateRecipe(broken((r) => { r.inputs.image.targets = [["1", "nope"]]; }), "upscale", "t"), (e) => e.code === "CONTRACT_INVALID" && /nope/.test(e.message));
  assert.throws(() => comfyui.validateRecipe(broken((r) => { r.workflow = { nodes: [], links: [] }; }), "upscale", "t"), /UI format/);
  assert.throws(() => comfyui.validateRecipe(broken((r) => { r.outputs = { 42: { name: "x" } }; }), "upscale", "t"), /output node 42/);
  assert.throws(() => comfyui.validateRecipe(broken((r) => { r.id = "other"; }), "upscale", "t"), /does not match/);
  const recipe = comfyui.loadRecipe("upscale").recipe;
  assert.throws(() => comfyui.resolveParams(recipe, { nope: 1 }), (e) => e.code === "OPTION_VALUE_INVALID");
  const numeric = Object.entries(recipe.params).find(([, spec]) => spec.type === "number" && spec.max !== undefined);
  if (numeric) assert.throws(() => comfyui.resolveParams(recipe, { [numeric[0]]: numeric[1].max + 1 }), (e) => e.code === "OPTION_VALUE_INVALID");
  assert.throws(() => comfyui.loadRecipe("../x"), (e) => e.code === "OPTION_VALUE_INVALID");
  assert.throws(() => comfyui.loadRecipe("no-such-recipe"), (e) => e.code === "OPTION_VALUE_INVALID" && /upscale/.test(e.message));
});

test("the server URL comes from --server, then COMFYUI_URL, then the loopback default", () => {
  assert.deepEqual(comfyui.resolveServer(undefined, {}), { url: "http://127.0.0.1:8188", host: "127.0.0.1:8188", loopback: true });
  assert.equal(comfyui.resolveServer(undefined, { COMFYUI_URL: "http://192.168.1.20:8188/" }).url, "http://192.168.1.20:8188");
  assert.equal(comfyui.resolveServer(undefined, { COMFYUI_URL: "http://192.168.1.20:8188/" }).loopback, false);
  assert.equal(comfyui.resolveServer("http://localhost:9000", { COMFYUI_URL: "http://x:1" }).url, "http://localhost:9000");
  assert.throws(() => comfyui.resolveServer("ftp://127.0.0.1", {}), (e) => e.code === "OPTION_VALUE_INVALID");
  assert.throws(() => comfyui.resolveServer("http://user:pw@127.0.0.1:8188", {}), (e) => e.code === "OPTION_VALUE_INVALID");
  const cliResult = execute(["materials", "comfyui", "--server", "ftp://127.0.0.1", "--json"]);
  assert.equal(cliResult.exitCode, 1);
  assert.equal(cliResult.output.error.code, "OPTION_VALUE_INVALID");
});

// ---- discovery and the install check ---------------------------------------------------------

test("a server with every node installed reports every recipe ready, with version, devices and models", async () => {
  const fake = await fakeServer();
  try {
    const result = await comfyui.inspect({ server: fake.url, env });
    assert.equal(result.status, "checked");
    assert.equal(result.server.comfyuiVersion, "0.3.99");
    assert.equal(result.server.devices[0].type, "cuda");
    assert.deepEqual(result.server.models, { checkpoints: 1, upscale_models: 2 });
    for (const recipe of result.recipes) assert.equal(recipe.status, "ready", `${recipe.id}: ${JSON.stringify(recipe.missing)}`);
    assert.equal(result.installs, "nothing was installed or downloaded");
    assert.equal(fake.state.requests.some((r) => r.startsWith("POST")), false, "discovery sends nothing but GETs");
  } finally { await fake.close(); }
});

test("a missing node pack and a missing model are named with their install steps", async () => {
  const depth = comfyui.loadRecipe("depth-map").recipe;
  const packClasses = Object.values(depth.workflow).map((node) => node.class_type).filter((name) => catalog.packOf.has(name));
  assert.ok(packClasses.length, "depth-map uses a node pack");
  const packId = catalog.packOf.get(packClasses[0]);
  const upscale = comfyui.loadRecipe("upscale").recipe;
  const upscaleModel = comfyui.previewParams(upscale).model;
  const fake = await fakeServer({ info: objectInfo({ drop: new Set(catalog.packs[packId].classes), withoutModels: new Set([upscaleModel]) }) });
  try {
    const result = await comfyui.inspect({ server: fake.url, recipe: "depth-map", env });
    assert.equal(result.status, "missing");
    const node = result.recipes[0].missing.nodes[0];
    assert.equal(node.pack, packId);
    assert.equal(node.license, catalog.packs[packId].license);
    assert.ok(node.install.some((step) => step.startsWith(`comfy node install ${catalog.packs[packId].registryId}`)));
    assert.ok(node.install.some((step) => step.includes(catalog.packs[packId].managerName)));
    const up = await comfyui.inspect({ server: fake.url, recipe: "upscale", env });
    assert.equal(up.status, "missing");
    const model = up.recipes[0].missing.models[0];
    assert.equal(model.name, upscaleModel);
    assert.equal(model.folder, "upscale_models");
    assert.match(model.install[0], new RegExp(`^comfy model download --url \\S+ --relative-path models/upscale_models$`));
    const cliResult = await runCli(["materials", "comfyui", "--server", fake.url, "--recipe", "depth-map"]);
    assert.equal(cliResult.code, 2, cliResult.stderr);
    assert.equal(cliResult.json.status, "missing");
  } finally { await fake.close(); }
  const full = await fakeServer();
  try {
    const ready = await runCli(["materials", "comfyui", "--server", full.url, "--recipe", "depth-map"]);
    assert.equal(ready.code, 0, ready.stderr);
    assert.equal(ready.json.status, "ready");
  } finally { await full.close(); }
});

test("an unreachable server lists the recipes as unchecked and says how to start one", async () => {
  const fake = await fakeServer();
  const url = fake.url;
  await fake.close();
  const result = await comfyui.inspect({ server: url, env });
  assert.equal(result.status, "unreachable");
  assert.match(result.fix, /comfy launch/);
  assert.ok(result.recipes.every((recipe) => recipe.status === "unchecked"));
  const cliResult = await runCli(["materials", "comfyui", "--server", url]);
  assert.equal(cliResult.code, 2);
  assert.equal(cliResult.json.status, "unreachable");
});

// ---- runs ----------------------------------------------------------------------------------

test("an upscale run uploads the recorded input, records the output and passes materials check", async () => {
  const dir = project();
  const fake = await fakeServer();
  try {
    const result = await materials.generateComfyui(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" }, server: fake.url, use: "hero key" }, { env, ...fast });
    assert.equal(result.status, "generated", JSON.stringify(result));
    assert.equal(result.creativeAcceptance, "not-assessed");
    assert.equal(result.files.length, 1);
    const rel = result.files[0].file.replace(/^materials\//, "");
    assert.equal(rel, "generated/upscale-key/upscaled.png");
    const record = records(dir)[rel];
    assert.equal(record.source, "comfyui");
    assert.equal(record.license, "CC0");
    assert.equal(record.commercialUse, true);
    assert.equal(record.use, "hero key");
    assert.equal(record.width, 16);
    assert.equal(record.generator.engine, "comfyui");
    assert.equal(record.generator.recipe, "upscale");
    assert.equal(record.generator.origin, "builtin");
    assert.equal(record.generator.seed, null);
    assert.equal(record.generator.server.comfyuiVersion, "0.3.99");
    assert.ok(record.generator.nodes.includes("ImageUpscaleWithModel"));
    assert.equal(record.generator.models[0].license, catalog.models[record.generator.models[0].name].license);
    assert.equal(record.derivedFrom.operation, "comfyui");
    assert.equal(record.derivedFrom.inputs[0].file, "raw/key.png");
    const uploaded = record.derivedFrom.inputs[0].uploaded;
    assert.deepEqual(fake.state.uploads[uploaded], fs.readFileSync(path.join(dir, "materials/raw/key.png")));
    const submitted = fake.state.prompts[0].prompt;
    assert.ok(Object.values(submitted).some((node) => node.class_type === "LoadImage" && node.inputs.image === uploaded));
    assert.ok(Object.values(submitted).some((node) => node.inputs.filename_prefix === "design-pipeline/upscale-key"));
    const workflowFile = path.join(dir, "materials", record.generator.workflow.file);
    assert.deepEqual(JSON.parse(fs.readFileSync(workflowFile, "utf8")), submitted);
    assert.equal(fs.existsSync(path.join(dir, "materials/generated/upscale-key/preview.png")), false, "temp previews are not downloaded");
    const check = materials.checkMaterials(dir);
    assert.equal(check.status, "passed", JSON.stringify(check.findings));

    assert.throws(() => materials.prepareComfyRun(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" } }), (e) => e.code === "OUTPUT_EXISTS");
    const replay = await materials.replayComfyui(dir, `materials/${rel}`, { server: fake.url, env, ...fast });
    assert.equal(replay.status, "reproduced", JSON.stringify(replay));
    assert.equal(fs.readFileSync(path.join(dir, "materials", rel)).length > 0, true);

    // workflow edited
    const original = fs.readFileSync(workflowFile);
    fs.writeFileSync(workflowFile, `${original.toString().trim()} `);
    assert.deepEqual(codes(materials.checkMaterials(dir)), ["material-workflow-changed"]);
    assert.equal((await materials.replayComfyui(dir, `materials/${rel}`, { server: fake.url, env, ...fast })).reason, "workflow-changed");
    fs.writeFileSync(workflowFile, original);
    // output retouched
    const output = path.join(dir, "materials", rel), bytes = fs.readFileSync(output);
    fs.writeFileSync(output, png(16, 12, 7));
    const edited = materials.checkMaterials(dir);
    assert.deepEqual(codes(edited), ["material-changed"]);
    assert.equal(edited.status, "passed", "a retouched output warns");
    fs.writeFileSync(output, bytes);
    // source photo re-recorded with other bytes
    fs.writeFileSync(path.join(dir, "materials/raw/key.png"), png(8, 6, 3));
    materials.addMaterial(dir, { file: "materials/raw/key.png", license: "CC0", author: "test", kind: "photo", replace: true });
    const stale = materials.checkMaterials(dir);
    assert.deepEqual(codes(stale), ["material-derived-stale"]);
    assert.match(stale.findings[0].fix, /materials generate --project-root .* --engine comfyui --recipe upscale --set image=materials\/raw\/key\.png .*--name upscale-key --replace/);
    // a run with --replace makes it current again
    const again = await materials.generateComfyui(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" }, server: fake.url, replace: true }, { env, ...fast });
    assert.equal(again.status, "generated");
    assert.equal(materials.checkMaterials(dir).status, "passed");
  } finally { await fake.close(); }
});

test("a seeded recipe records its seed, and a seedless recipe refuses --seed", async () => {
  const dir = project();
  const seeded = recipes.find((recipe) => recipe.seed);
  assert.ok(seeded, "a recipe with a sampler");
  const fake = await fakeServer();
  try {
    const set = Object.fromEntries(Object.keys(seeded.inputs || {}).map((slot, i) => [slot, i ? "materials/raw/door.png" : "materials/raw/key.png"]));
    const required = Object.fromEntries(Object.entries(seeded.params).filter(([, spec]) => spec.default === undefined).map(([name, spec]) => [name, spec.type === "text" ? "a brass key on blue felt" : spec.choices?.[0]]));
    const result = await materials.generateComfyui(dir, { recipe: seeded.id, set, params: JSON.stringify(required), seed: "42", server: fake.url }, { env, ...fast });
    assert.equal(result.status, "generated", JSON.stringify(result));
    const record = records(dir)[result.files[0].file.replace(/^materials\//, "")];
    assert.equal(record.generator.seed, 42);
    for (const [node, input] of seeded.seed.targets) assert.equal(fake.state.prompts[0].prompt[node].inputs[input], 42);
    assert.match(result.files[0].file, /-s42\//);
  } finally { await fake.close(); }
  assert.throws(() => materials.prepareComfyRun(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" }, seed: "3" }), (e) => e.code === "OPTION_VALUE_INVALID");
});

test("a recipe with several frames numbers its outputs", async () => {
  const dir = project();
  const multi = recipes.find((recipe) => Object.keys(recipe.inputs || {}).length >= 2);
  assert.ok(multi, "a two-keyframe recipe");
  const fake = await fakeServer({ framesPerOutput: 3 });
  try {
    const set = Object.fromEntries(Object.keys(multi.inputs).map((slot, i) => [slot, i ? "materials/raw/door.png" : "materials/raw/key.png"]));
    const result = await materials.generateComfyui(dir, { recipe: multi.id, set, server: fake.url }, { env, ...fast });
    assert.equal(result.status, "generated", JSON.stringify(result));
    assert.equal(result.files.length, 3);
    assert.match(result.files[2].file, /-0003\.png$/);
    const record = records(dir)[result.files[1].file.replace(/^materials\//, "")];
    assert.equal(record.generator.output.index, 1);
    assert.deepEqual(record.derivedFrom.inputs.map((input) => input.file), ["raw/key.png", "raw/door.png"]);
    assert.equal(materials.checkMaterials(dir).status, "passed");
  } finally { await fake.close(); }
});

test("inputs must be recorded and unchanged, and an unknown model licence is refused before the server is asked", async () => {
  const dir = project();
  fs.writeFileSync(path.join(dir, "materials/raw/loose.png"), png(4, 4));
  assert.throws(() => materials.prepareComfyRun(dir, { recipe: "upscale", set: { image: "materials/raw/loose.png" } }), (e) => e.code === "LICENSE_UNRECORDED");
  fs.rmSync(path.join(dir, "materials/raw/loose.png"));
  const keyBytes = fs.readFileSync(path.join(dir, "materials/raw/key.png"));
  fs.writeFileSync(path.join(dir, "materials/raw/key.png"), png(8, 6, 9));
  assert.throws(() => materials.prepareComfyRun(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" } }), (e) => e.code === "SOURCE_CHANGED");
  fs.writeFileSync(path.join(dir, "materials/raw/key.png"), keyBytes);
  assert.throws(() => materials.prepareComfyRun(dir, { recipe: "upscale", set: { image: "materials/raw/door.png", other: "materials/raw/door.png" } }), (e) => e.code === "OPTION_VALUE_INVALID");
  assert.throws(() => materials.prepareComfyRun(dir, { recipe: "upscale", set: {} }), (e) => e.code === "OPTION_REQUIRED");
  const fake = await fakeServer();
  try {
    const result = await materials.generateComfyui(dir, { recipe: "upscale", set: { image: "materials/raw/door.png" }, params: JSON.stringify({ model: "mystery-4x.pth" }), server: fake.url }, { env, ...fast });
    assert.equal(result.status, "refused");
    assert.equal(result.code, "model-license-unknown");
    assert.match(result.fix, /comfyui-models\.json/);
    assert.equal(fake.state.requests.length, 0, "nothing was sent");
    const cliResult = execute(["materials", "generate", "--root", dir, "--project-root", ".", "--engine", "comfyui", "--recipe", "upscale", "--set", "image=materials/raw/door.png", "--params", JSON.stringify({ model: "mystery-4x.pth" }), "--server", fake.url, "--json"]);
    assert.equal(cliResult.exitCode, 2);
    assert.equal(cliResult.output.code, "model-license-unknown");
    // the owner records the licence from the model card: the run goes ahead and inherits it
    fs.writeFileSync(path.join(dir, "materials", comfyui.PROJECT_MODELS), JSON.stringify({ "mystery-4x.pth": { license: "CC-BY-NC-SA-4.0", commercialUse: false, source: "https://example.org/card" } }));
    const info = objectInfo();
    for (const entry of Object.values(info)) for (const [input, spec] of Object.entries(entry.input.required)) if (input === "model_name" && optionsOf(spec)) optionsOf(spec).push("mystery-4x.pth");
    const second = await fakeServer({ info });
    try {
      const run = await materials.generateComfyui(dir, { recipe: "upscale", set: { image: "materials/raw/door.png" }, params: JSON.stringify({ model: "mystery-4x.pth" }), server: second.url }, { env, ...fast });
      assert.equal(run.status, "generated", JSON.stringify(run));
      assert.equal(run.commercialUse, false);
      const rel = run.files[0].file.replace(/^materials\//, "");
      const clean = materials.checkMaterials(dir);
      assert.equal(clean.status, "passed", JSON.stringify(clean.findings));
      // commercial use claimed by hand is caught
      const all = records(dir);
      all[rel].commercialUse = true;
      materials.writeRecords(path.join(dir, "materials"), all);
      assert.ok(codes(materials.checkMaterials(dir)).includes("material-commercial-use-mismatch"));
    } finally { await second.close(); }
  } finally { await fake.close(); }
});

test("a server that lacks a node blocks the run before any upload", async () => {
  const dir = project();
  const fake = await fakeServer({ info: objectInfo({ drop: new Set(["ImageUpscaleWithModel"]) }) });
  try {
    const result = await materials.generateComfyui(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" }, server: fake.url }, { env, ...fast });
    assert.equal(result.status, "blocked");
    assert.equal(result.missing.nodes[0].class, "ImageUpscaleWithModel");
    assert.equal(Object.keys(fake.state.uploads).length, 0);
    assert.equal(fake.state.prompts.length, 0);
    assert.equal(fs.existsSync(path.join(dir, "materials/generated")), false);
  } finally { await fake.close(); }
});

test("rejected, failed, lost, crashed and timed-out prompts write nothing", async () => {
  for (const [mode, status, extra] of [["reject", "rejected"], ["error", "failed"], ["lost", "lost"], ["crash", "failed"], ["hang", "timeout", { timeoutMs: 300 }]]) {
    const dir = project();
    const fake = await fakeServer({ mode });
    try {
      const result = await materials.generateComfyui(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" }, server: fake.url, ...(extra || {}) }, { env, ...fast });
      assert.equal(result.status, status, `${mode}: ${JSON.stringify(result)}`);
      if (mode === "reject") assert.equal(result.nodeErrors[0].type, "value_not_in_list");
      if (mode === "error") assert.deepEqual([result.error.node, result.error.class, result.error.message], ["2", "ImageUpscaleWithModel", "CUDA out of memory"]);
      if (mode === "hang") assert.ok(result.promptId);
      if (mode === "crash") assert.match(result.fix, /stopped answering/);
      assert.equal(fs.existsSync(path.join(dir, "materials/generated")), false, mode);
    } finally { await fake.close(); }
  }
});

test("replay reports differs when the server gives other pixels", async () => {
  const dir = project();
  const fake = await fakeServer({ changeOnSecondView: true });
  try {
    const result = await materials.generateComfyui(dir, { recipe: "upscale", set: { image: "materials/raw/key.png" }, server: fake.url }, { env, ...fast });
    const replay = await materials.replayComfyui(dir, result.files[0].file, { server: fake.url, env, ...fast });
    assert.equal(replay.status, "differs");
    assert.match(replay.fix, /not deterministic/);
  } finally { await fake.close(); }
});

test("an exported API workflow becomes a project recipe and runs like a built-in one", async () => {
  const dir = project();
  const exported = {
    3: { class_type: "LoadImage", inputs: { image: "example.png", upload: "image" } },
    7: { class_type: "ImageInvert", inputs: { image: ["3", 0] } },
    9: { class_type: "SaveImage", inputs: { images: ["7", 0], filename_prefix: "ComfyUI" } },
  };
  const recipe = { schema: comfyui.RECIPE_SCHEMA, id: "invert", version: 1, title: "Invert (exported)", kind: "image", inputs: { image: { targets: [["3", "image"]] } }, outputs: { 9: { name: "inverted" } }, workflow: exported };
  fs.mkdirSync(path.join(dir, "materials", comfyui.PROJECT_RECIPES), { recursive: true });
  fs.writeFileSync(path.join(dir, "materials", comfyui.PROJECT_RECIPES, "invert.json"), JSON.stringify(recipe));
  const fake = await fakeServer({ info: objectInfo({ extra: [recipe] }) });
  try {
    const listed = await comfyui.inspect({ server: fake.url, project: dir, env });
    assert.equal(listed.recipes.find((entry) => entry.id === "invert").status, "ready");
    assert.equal(listed.recipes.find((entry) => entry.id === "invert").origin, "project");
    const result = await materials.generateComfyui(dir, { recipe: "invert", set: { image: "materials/raw/key.png" }, server: fake.url }, { env, ...fast });
    assert.equal(result.status, "generated", JSON.stringify(result));
    const rel = result.files[0].file.replace(/^materials\//, "");
    assert.equal(records(dir)[rel].generator.origin, "project");
    assert.equal(materials.checkMaterials(dir).status, "passed");
    // the owner edits the recipe after the run: a warning, the file stays usable
    fs.writeFileSync(path.join(dir, "materials", comfyui.PROJECT_RECIPES, "invert.json"), JSON.stringify({ ...recipe, version: 2 }));
    const drift = materials.checkMaterials(dir);
    assert.deepEqual(codes(drift), ["material-recipe-changed"]);
    assert.equal(drift.status, "passed");
  } finally { await fake.close(); }
  // a partner API node (cloud) blocks the run before anything is uploaded
  const cloudInfo = objectInfo({ extra: [recipe] });
  cloudInfo.ImageInvert.api_node = true;
  const cloud = await fakeServer({ info: cloudInfo });
  try {
    const blocked = await materials.generateComfyui(dir, { recipe: "invert", set: { image: "materials/raw/key.png" }, server: cloud.url, name: "cloud" }, { env, ...fast });
    assert.equal(blocked.status, "blocked");
    assert.equal(blocked.missing.options[0].code, "api-node");
    assert.equal(Object.keys(cloud.state.uploads).length, 0);
  } finally { await cloud.close(); }
  fs.writeFileSync(path.join(dir, "materials", comfyui.PROJECT_RECIPES, "upscale.json"), JSON.stringify({ ...recipe, id: "upscale" }));
  assert.throws(() => comfyui.loadRecipe("upscale", dir), (e) => e.code === "CONTRACT_INVALID" && /reuses the built-in/.test(e.message));
});

test("the CLI runs a recipe through the kernel and registers its flags", async () => {
  const dir = project();
  const fake = await fakeServer();
  try {
    const run = await runCli(["materials", "generate", "--root", dir, "--project-root", ".", "--engine", "comfyui", "--recipe", "upscale", "--set", "image=materials/raw/key.png", "--server", fake.url, "--timeout-ms", "60000"]);
    assert.equal(run.code, 0, run.stderr || run.stdout);
    assert.equal(run.json.status, "generated");
    const replay = await runCli(["materials", "generate", "--root", dir, "--project-root", ".", "--file", run.json.files[0].file, "--server", fake.url]);
    assert.equal(replay.code, 0, replay.stderr || replay.stdout);
    assert.equal(replay.json.status, "reproduced");
    const check = execute(["materials", "check", "--root", dir, "--project-root", ".", "--json"]);
    assert.equal(check.exitCode, 0, JSON.stringify(check.output));
  } finally { await fake.close(); }
  const other = execute(["materials", "generate", "--root", dir, "--project-root", ".", "--engine", "blender", "--recipe", "upscale", "--json"]);
  assert.equal(other.exitCode, 1);
  assert.equal(other.output.error.code, "OPTION_VALUE_INVALID");
});

test("video files under materials/ must be recorded", () => {
  const dir = project();
  fs.mkdirSync(path.join(dir, "materials/clips"), { recursive: true });
  fs.writeFileSync(path.join(dir, "materials/clips/loop.mp4"), Buffer.from("not really a video"));
  assert.ok(codes(materials.checkMaterials(dir)).includes("material-unrecorded"));
  materials.addMaterial(dir, { file: "materials/clips/loop.mp4", license: "owner-video", author: "test", kind: "video" });
  assert.equal(materials.checkMaterials(dir).status, "passed");
});

test("doctor lists the ComfyUI server as optional", () => {
  const doctor = { ...inspectDoctor(path.join(repoRoot, "skill")), downloads: [] };
  const base = { locateBrowser: () => ({ executable: "/usr/bin/chromium", source: "chromium" }), findBlender: () => ({ path: "/usr/bin/blender", version: "4.2.1", major: 4, minor: 2 }), probeTool: () => "7.0", platform: "linux", env: {} };
  const up = inspectEnvironment(doctor, { ...base, probeComfyui: (url) => (url === "http://127.0.0.1:8188" ? { version: "0.3.99" } : null) });
  const item = up.tiers.optional.find((entry) => entry.id === "comfyui");
  assert.equal(item.ok, true);
  assert.equal(item.detail, "http://127.0.0.1:8188: ComfyUI 0.3.99");
  const down = inspectEnvironment(doctor, { ...base, env: { COMFYUI_URL: "http://10.0.0.5:8188" }, probeComfyui: () => null });
  const missing = down.tiers.optional.find((entry) => entry.id === "comfyui");
  assert.equal(missing.ok, false);
  assert.match(missing.detail, /10\.0\.0\.5:8188/);
  assert.match(missing.todo, /COMFYUI_URL/);
});
