"use strict";

// ComfyUI adapter for `materials comfyui` and `materials generate --engine comfyui`.
// ComfyUI (GPL-3.0) runs as its own local process; this file only speaks its HTTP API
// (/system_stats, /object_info, /models, /upload/image, /prompt, /history, /queue, /view) and
// vendors none of its code. Recipes (references/comfyui-recipes/) are API-format workflows written
// here, with declared inputs, params, seed targets and outputs; the catalog
// (references/comfyui-catalog.json) names the node packs and model files they use, with licences
// and install steps. Nothing here installs a node pack, downloads a model or starts a server.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { canonicalJson, fail, readJson, sha256 } = require("./contract-utils.cjs");

const SCOPE = "materials";
const DEFAULT_SERVER = "http://127.0.0.1:8188";
const SERVER_ENV = "COMFYUI_URL";
const CATALOG_FILE = path.resolve(__dirname, "../references/comfyui-catalog.json");
const RECIPES_DIR = path.resolve(__dirname, "../references/comfyui-recipes");
const RECIPE_SCHEMA = "design-pipeline.comfyui-recipe.v1";
const CATALOG_SCHEMA = "design-pipeline.comfyui-catalog.v1";
const PROJECT_RECIPES = "recipes";
const PROJECT_MODELS = "comfyui-models.json";
const RECIPE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const PARAM_TYPES = new Set(["number", "integer", "text", "choice", "boolean", "model"]);
const OUTPUT_KINDS = new Set(["image", "texture", "video"]);
// Loader inputs that name a model file in core nodes and the common packs; a value in one of them
// needs a recorded licence even when no recipe param selects it (exported project workflows).
const MODEL_INPUTS = new Set([
  "ckpt_name", "model_name", "unet_name", "vae_name", "clip_name", "clip_name1", "clip_name2", "clip_name3", "clip_name4",
  "lora_name", "control_net_name", "style_model_name", "gligen_name", "hypernetwork_name", "ipadapter_file", "instantid_file",
  "audio_encoder_name", "model_path",
]);
const OUTPUT_LISTS = ["images", "gifs", "videos", "video", "animated"];
const OUTPUT_EXT = /\.(png|jpe?g|webp|gif|mp4|webm|mov|mkv)$/i;
const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);
const MAX_DOWNLOAD = 1024 * 1024 * 1024;

// ---- server URL and HTTP -------------------------------------------------------------------

function resolveServer(raw, env = process.env) {
  const value = String(raw || env[SERVER_ENV] || DEFAULT_SERVER).trim();
  let url;
  try { url = new URL(value); } catch { fail(SCOPE, `--server ${value} is not a URL. Fix: pass http://<host>:<port>, for example ${DEFAULT_SERVER}`, { code: "OPTION_VALUE_INVALID" }); }
  if (!["http:", "https:"].includes(url.protocol)) fail(SCOPE, `--server must be an http: or https: URL, got ${url.protocol}`, { code: "OPTION_VALUE_INVALID" });
  if (url.username || url.password) fail(SCOPE, "--server must not carry credentials in the URL", { code: "OPTION_VALUE_INVALID" });
  const base = `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
  return { url: base, host: url.host, loopback: LOOPBACK.has(url.hostname) };
}

class ComfyError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    Object.assign(this, details);
  }
}

function client(server, { fetchImpl = globalThis.fetch, timeoutMs = 30000 } = {}) {
  const at = (route, query) => `${server.url}${route}${query ? `?${new URLSearchParams(query)}` : ""}`;
  const call = async (route, init = {}, query, limit = timeoutMs) => {
    let response;
    try {
      response = await fetchImpl(at(route, query), { ...init, signal: AbortSignal.timeout(limit) });
    } catch (error) {
      const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
      throw new ComfyError(timedOut ? "timeout" : "unreachable", `${server.url}${route}: ${timedOut ? `no answer within ${limit} ms` : error.cause?.code || error.message}`);
    }
    return response;
  };
  const json = async (route, init, query, limit) => {
    const response = await call(route, init, query, limit);
    const text = await response.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = null; }
    if (!response.ok) throw new ComfyError("http", `${server.url}${route}: HTTP ${response.status} ${text.slice(0, 200).replace(/\s+/g, " ")}`, { httpStatus: response.status, body });
    if (body === null && text) throw new ComfyError("http", `${server.url}${route}: answered non-JSON: ${text.slice(0, 80).replace(/\s+/g, " ")}`, { httpStatus: response.status });
    return body;
  };
  return {
    server,
    get: (route, query, limit) => json(route, { method: "GET" }, query, limit),
    post: (route, body, limit) => json(route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, undefined, limit),
    async upload(bytes, filename) {
      const form = new FormData();
      form.append("image", new Blob([bytes]), filename);
      form.append("type", "input");
      form.append("overwrite", "true");
      return json("/upload/image", { method: "POST", body: form }, undefined, Math.max(timeoutMs, 120000));
    },
    async view(file) {
      const response = await call("/view", { method: "GET" }, { filename: file.filename, subfolder: file.subfolder || "", type: file.type || "output" }, Math.max(timeoutMs, 300000));
      if (!response.ok) throw new ComfyError("http", `${server.url}/view ${file.filename}: HTTP ${response.status}`, { httpStatus: response.status });
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > MAX_DOWNLOAD) throw new ComfyError("http", `${file.filename} is larger than ${MAX_DOWNLOAD} bytes`);
      return bytes;
    },
  };
}

// ---- catalog and recipes -------------------------------------------------------------------

let catalogCache = null;
function loadCatalog() {
  if (catalogCache) return catalogCache;
  const catalog = readJson(CATALOG_FILE, "comfyui catalog");
  if (catalog.schema !== CATALOG_SCHEMA) fail(SCOPE, `references/comfyui-catalog.json is not ${CATALOG_SCHEMA}`, { code: "CONTRACT_INVALID" });
  const packOf = new Map();
  for (const [id, pack] of Object.entries(catalog.packs)) for (const name of pack.classes || []) packOf.set(name, id);
  catalogCache = { ...catalog, packOf };
  return catalogCache;
}

function projectModels(project) {
  if (!project) return {};
  const file = path.join(project, "materials", PROJECT_MODELS);
  if (!fs.existsSync(file)) return {};
  const value = readJson(file, "comfyui models");
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(SCOPE, `materials/${PROJECT_MODELS} must be an object keyed by model file name, like {"<file>": {"license": "...", "commercialUse": false, "source": "<model card URL>"}}`, { code: "CONTRACT_INVALID" });
  for (const [name, entry] of Object.entries(value)) {
    if (!entry || typeof entry.license !== "string" || !entry.license.trim() || typeof entry.commercialUse !== "boolean") fail(SCOPE, `materials/${PROJECT_MODELS} ${name} needs license (string) and commercialUse (boolean) from its model card`, { code: "CONTRACT_INVALID" });
  }
  return value;
}

// ComfyUI lists models in subfolders with the platform separator; the catalog keys the file name.
function modelKey(name) {
  return String(name).split(/[\\/]/).pop();
}

function modelLicense(name, project, models = projectModels(project)) {
  const catalog = loadCatalog().models;
  const own = models[name] || models[modelKey(name)];
  if (own) return { license: own.license, commercialUse: own.commercialUse, source: own.source || null, from: `materials/${PROJECT_MODELS}` };
  const entry = catalog[name] || catalog[modelKey(name)];
  if (entry) return { license: entry.license, commercialUse: entry.commercialUse, source: entry.card || entry.url || null, from: "references/comfyui-catalog.json" };
  return null;
}

function recipeFile(id, project) {
  if (!RECIPE_ID.test(String(id))) fail(SCOPE, `--recipe ${id} is not a recipe id (lowercase letters, digits and hyphens)`, { code: "OPTION_VALUE_INVALID" });
  const builtin = path.join(RECIPES_DIR, `${id}.json`);
  const own = project ? path.join(project, "materials", PROJECT_RECIPES, `${id}.json`) : null;
  const hasBuiltin = fs.existsSync(builtin), hasOwn = Boolean(own && fs.existsSync(own));
  if (hasBuiltin && hasOwn) fail(SCOPE, `materials/${PROJECT_RECIPES}/${id}.json reuses the built-in recipe id ${id}. Fix: rename the project recipe (file and id)`, { code: "CONTRACT_INVALID" });
  if (hasBuiltin) return { file: builtin, origin: "builtin", label: `references/comfyui-recipes/${id}.json` };
  if (hasOwn) return { file: own, origin: "project", label: `materials/${PROJECT_RECIPES}/${id}.json` };
  return null;
}

function recipeIds(project) {
  const ids = (dir, origin) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => ({ id: f.slice(0, -5), origin })) : []);
  return [...ids(RECIPES_DIR, "builtin"), ...(project ? ids(path.join(project, "materials", PROJECT_RECIPES), "project") : [])];
}

function isLink(value) {
  return Array.isArray(value) && value.length === 2 && typeof value[0] === "string" && Number.isInteger(value[1]);
}

function checkTargets(recipe, label, targets, what) {
  if (!Array.isArray(targets) || !targets.length) fail(SCOPE, `recipe ${label}: ${what} needs targets [[<node id>, <input name>], ...]`, { code: "CONTRACT_INVALID" });
  for (const target of targets) {
    if (!Array.isArray(target) || target.length !== 2 || typeof target[0] !== "string" || typeof target[1] !== "string") fail(SCOPE, `recipe ${label}: ${what} target ${JSON.stringify(target)} is not [<node id>, <input name>]`, { code: "CONTRACT_INVALID" });
    const node = recipe.workflow[target[0]];
    if (!node) fail(SCOPE, `recipe ${label}: ${what} targets node ${target[0]}, which the workflow does not have`, { code: "CONTRACT_INVALID" });
    if (!Object.hasOwn(node.inputs, target[1])) fail(SCOPE, `recipe ${label}: ${what} targets ${target[0]}.${target[1]}, an input node ${target[0]} (${node.class_type}) does not set`, { code: "CONTRACT_INVALID" });
    if (isLink(node.inputs[target[1]])) fail(SCOPE, `recipe ${label}: ${what} targets ${target[0]}.${target[1]}, which is a link to another node, not a value`, { code: "CONTRACT_INVALID" });
  }
}

function checkValue(spec, value, label) {
  const bad = (why) => fail(SCOPE, `${label} ${why}`, { code: "OPTION_VALUE_INVALID" });
  switch (spec.type) {
    case "number":
    case "integer":
      if (typeof value !== "number" || !Number.isFinite(value) || (spec.type === "integer" && !Number.isInteger(value))) bad(`must be ${spec.type === "integer" ? "an integer" : "a number"}`);
      if ((spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max)) bad(`must be from ${spec.min ?? "-inf"} to ${spec.max ?? "inf"}, got ${value}`);
      if (spec.multipleOf && value % spec.multipleOf !== 0) bad(`must be a multiple of ${spec.multipleOf}, got ${value}`);
      return value;
    case "text":
      if (typeof value !== "string") bad("must be text");
      if (value.length > (spec.maxLength || 4000)) bad(`is ${value.length} characters; the limit is ${spec.maxLength || 4000}`);
      if (spec.pattern && !new RegExp(spec.pattern).test(value)) bad(`must match ${spec.pattern}, got ${JSON.stringify(value)}`);
      return value;
    case "choice":
      if (!spec.choices.includes(value)) bad(`must be one of ${spec.choices.join(", ")}, got ${JSON.stringify(value)}`);
      return value;
    case "boolean":
      if (typeof value !== "boolean") bad("must be true or false");
      return value;
    case "model":
      if (typeof value !== "string" || !value.trim() || value.length > 260 || value.split(/[\\/]/).includes("..")) bad("must be a model file name as ComfyUI lists it");
      return value;
    default:
      return bad(`has unknown type ${spec.type}`);
  }
}

function validateRecipe(recipe, id, label) {
  const bad = (why) => fail(SCOPE, `recipe ${label}: ${why}`, { code: "CONTRACT_INVALID" });
  if (!recipe || typeof recipe !== "object" || Array.isArray(recipe)) bad("is not a JSON object");
  if (recipe.schema !== RECIPE_SCHEMA) bad(`schema must be ${RECIPE_SCHEMA}`);
  if (recipe.id !== id) bad(`id ${JSON.stringify(recipe.id)} does not match its file name ${id}`);
  if (!Number.isInteger(recipe.version) || recipe.version < 1) bad("version must be an integer from 1");
  if (typeof recipe.title !== "string" || !recipe.title.trim()) bad("needs a title");
  if (!OUTPUT_KINDS.has(recipe.kind)) bad(`kind must be one of ${[...OUTPUT_KINDS].join(", ")}`);
  const workflow = recipe.workflow;
  if (!workflow || typeof workflow !== "object" || Array.isArray(workflow) || !Object.keys(workflow).length) bad("workflow must be an API-format object keyed by node id (ComfyUI: Workflow > Export (API))");
  if (Array.isArray(workflow.nodes) || workflow.links) bad("workflow is in UI format (nodes and links). Fix: export it with Workflow > Export (API) and use that file");
  for (const [nodeId, node] of Object.entries(workflow)) {
    if (!node || typeof node.class_type !== "string" || !node.inputs || typeof node.inputs !== "object" || Array.isArray(node.inputs)) bad(`node ${nodeId} needs class_type and an inputs object`);
    for (const [input, value] of Object.entries(node.inputs)) if (isLink(value) && !workflow[value[0]]) bad(`node ${nodeId}.${input} links to node ${value[0]}, which the workflow does not have`);
  }
  const inputs = recipe.inputs || {};
  for (const [slot, spec] of Object.entries(inputs)) {
    if (!RECIPE_ID.test(slot)) bad(`input slot ${slot} must be lowercase letters, digits and hyphens`);
    checkTargets(recipe, label, spec?.targets, `input ${slot}`);
  }
  const params = recipe.params || {};
  for (const [name, spec] of Object.entries(params)) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(name)) bad(`param ${name} must be a plain identifier`);
    if (!spec || !PARAM_TYPES.has(spec.type)) bad(`param ${name} type must be one of ${[...PARAM_TYPES].join(", ")}`);
    if (spec.type === "choice" && (!Array.isArray(spec.choices) || !spec.choices.length)) bad(`param ${name} is a choice without choices`);
    if (spec.type === "model" && typeof spec.folder !== "string") bad(`param ${name} is a model without its folder (checkpoints, upscale_models, controlnet, ...)`);
    checkTargets(recipe, label, spec.targets, `param ${name}`);
    if (spec.default === undefined && spec.required !== true) bad(`param ${name} needs a default or required: true`);
    if (spec.default !== undefined) checkValue(spec, spec.default, `recipe ${label}: param ${name} default`);
  }
  if (recipe.seed !== undefined && recipe.seed !== null) checkTargets(recipe, label, recipe.seed?.targets, "seed");
  const outputs = recipe.outputs || {};
  if (!Object.keys(outputs).length) bad("declares no outputs ({\"<save node id>\": {\"name\": \"<file stem>\"}})");
  const names = new Set();
  for (const [nodeId, spec] of Object.entries(outputs)) {
    if (!workflow[nodeId]) bad(`output node ${nodeId} is not in the workflow`);
    if (!spec || !RECIPE_ID.test(String(spec.name))) bad(`output ${nodeId} needs a name (lowercase letters, digits and hyphens)`);
    if (names.has(spec.name)) bad(`output name ${spec.name} is used twice`);
    if (spec.kind !== undefined && !OUTPUT_KINDS.has(spec.kind)) bad(`output ${nodeId} kind must be one of ${[...OUTPUT_KINDS].join(", ")}`);
    names.add(spec.name);
  }
  for (const pack of recipe.packs || []) if (!loadCatalog().packs[pack]) bad(`pack ${pack} is not in references/comfyui-catalog.json`);
  return recipe;
}

function loadRecipe(id, project) {
  const found = recipeFile(id, project);
  if (!found) {
    const known = recipeIds(project).map((entry) => entry.id);
    fail(SCOPE, `unknown recipe ${id}. Fix: pick one of ${known.join(", ")}, or write materials/${PROJECT_RECIPES}/${id}.json`, { code: "OPTION_VALUE_INVALID" });
  }
  const bytes = fs.readFileSync(found.file);
  let recipe;
  try { recipe = JSON.parse(bytes.toString("utf8")); } catch (error) { fail(SCOPE, `recipe ${found.label} is not JSON: ${error.message}`, { code: "CONTRACT_INVALID" }); }
  validateRecipe(recipe, id, found.label);
  return { recipe, origin: found.origin, file: found.label, sha256: sha256(Buffer.from(canonicalJson(recipe))) };
}

// The recipe's hash as it is now, or null when it is gone or no longer valid.
function currentRecipeHash(id, project) {
  try { return loadRecipe(id, project).sha256; } catch { return null; }
}

function resolveParams(recipe, raw = {}) {
  const params = recipe.params || {};
  for (const key of Object.keys(raw)) if (!Object.hasOwn(params, key)) fail(SCOPE, `recipe ${recipe.id} has no param ${key}; params: ${Object.keys(params).join(", ") || "none"}`, { code: "OPTION_VALUE_INVALID" });
  const out = {};
  for (const [name, spec] of Object.entries(params)) {
    if (raw[name] === undefined) {
      if (spec.default === undefined) fail(SCOPE, `recipe ${recipe.id} needs params.${name}${spec.description ? ` (${spec.description})` : ""}`, { code: "OPTION_REQUIRED" });
      out[name] = spec.default;
    } else {
      out[name] = checkValue(spec, raw[name], `params.${name}`);
    }
  }
  return out;
}

// Defaults only: a required param without a default keeps the workflow's own value, so a recipe can
// be listed and checked before the owner supplies it.
function previewParams(recipe) {
  return Object.fromEntries(Object.entries(recipe.params || {}).filter(([, spec]) => spec.default !== undefined).map(([name, spec]) => [name, spec.default]));
}

// The workflow to submit: params, seed and uploaded input names set; save nodes write under one prefix.
function instantiate(recipe, { params, seed, uploads = {}, prefix }) {
  const workflow = JSON.parse(JSON.stringify(recipe.workflow));
  for (const [name, spec] of Object.entries(recipe.params || {})) {
    if (params[name] === undefined) continue;
    for (const [node, input] of spec.targets) workflow[node].inputs[input] = params[name];
  }
  if (recipe.seed) for (const [node, input] of recipe.seed.targets) workflow[node].inputs[input] = seed;
  for (const [slot, spec] of Object.entries(recipe.inputs || {})) if (uploads[slot]) for (const [node, input] of spec.targets) workflow[node].inputs[input] = uploads[slot];
  if (prefix) for (const node of Object.keys(recipe.outputs)) if (typeof workflow[node].inputs.filename_prefix === "string") workflow[node].inputs.filename_prefix = prefix;
  return workflow;
}

function inputTargets(recipe) {
  const out = new Set();
  for (const spec of Object.values(recipe.inputs || {})) for (const [node, input] of spec.targets) out.add(`${node}:${input}`);
  return out;
}

function modelParamTargets(recipe) {
  const out = new Map();
  for (const [name, spec] of Object.entries(recipe.params || {})) if (spec.type === "model") for (const [node, input] of spec.targets) out.set(`${node}:${input}`, { param: name, folder: spec.folder });
  return out;
}

// Every model file the workflow loads, with its licence (null when nobody recorded one).
function modelsUsed(recipe, workflow, project) {
  const catalog = loadCatalog().models, byParam = modelParamTargets(recipe), own = projectModels(project), out = [];
  const skip = inputTargets(recipe);
  for (const [nodeId, node] of Object.entries(workflow)) {
    for (const [input, value] of Object.entries(node.inputs)) {
      if (typeof value !== "string" || skip.has(`${nodeId}:${input}`)) continue;
      const param = byParam.get(`${nodeId}:${input}`);
      if (!param && !MODEL_INPUTS.has(input) && !catalog[value] && !catalog[modelKey(value)]) continue;
      const licence = modelLicense(value, project, own);
      const folder = param?.folder || (catalog[value] || catalog[modelKey(value)])?.folder || null;
      out.push({ node: nodeId, class: node.class_type, input, name: value, folder, license: licence?.license ?? null, commercialUse: licence?.commercialUse ?? false, ...(licence?.source ? { source: licence.source } : {}), ...(licence ? { recordedIn: licence.from } : {}) });
    }
  }
  for (const extra of recipe.models || []) {
    const licence = modelLicense(extra.name, project, own);
    out.push({ node: extra.node || null, class: extra.node ? workflow[extra.node]?.class_type || null : null, input: null, name: extra.name, folder: extra.folder || null, license: licence?.license ?? null, commercialUse: licence?.commercialUse ?? false, ...(licence?.source ? { source: licence.source } : {}), ...(licence ? { recordedIn: licence.from } : {}), ...(extra.note ? { note: extra.note } : {}) });
  }
  return out;
}

// ---- the server's node and model lists -------------------------------------------------------

// `/object_info` input specs: [type, options]. A list of options is either the old form
// [[...values], {...}] or the new form ["COMBO", {options: [...]}].
function optionsOf(spec) {
  if (!Array.isArray(spec)) return null;
  if (Array.isArray(spec[0])) return spec[0];
  if (spec[0] === "COMBO" && Array.isArray(spec[1]?.options)) return spec[1].options;
  return null;
}

function inputSpec(info, input) {
  return info?.input?.required?.[input] ?? info?.input?.optional?.[input] ?? null;
}

function packInstall(packId) {
  const pack = loadCatalog().packs[packId];
  return [
    `comfy node install ${pack.registryId}   (comfy-cli: installs into the ComfyUI it manages; restart ComfyUI)`,
    `ComfyUI-Manager: Manager > Custom Nodes Manager > search "${pack.managerName}" > Install, then restart ComfyUI`,
    `manual: git clone ${pack.repo} into ComfyUI/custom_nodes/, install its requirements.txt with ComfyUI's Python, restart ComfyUI`,
  ];
}

function modelInstall(name, folder) {
  const entry = loadCatalog().models[name] || loadCatalog().models[modelKey(name)];
  const dir = folder || entry?.folder || "<folder>";
  if (entry?.url) return [`comfy model download --url ${entry.url} --relative-path models/${dir}`, `or download ${entry.url} into ComfyUI/models/${dir}/ (the list is re-read on the next request; no restart)`];
  if (entry?.autoDownload) return [entry.autoDownload];
  return [`put ${name} into ComfyUI/models/${dir}/ (from its model card${entry?.card ? `: ${entry.card}` : ""}), or pick a file the server lists`];
}

// What the server lacks for this workflow: node classes, model files and option values.
function checkWorkflow(recipe, workflow, objectInfo) {
  const catalog = loadCatalog(), skip = inputTargets(recipe), byParam = modelParamTargets(recipe);
  const nodes = new Map(), models = [], options = [];
  for (const [nodeId, node] of Object.entries(workflow)) {
    const info = objectInfo[node.class_type];
    if (!info) {
      const packId = catalog.packOf.get(node.class_type) || null;
      const entry = nodes.get(node.class_type) || { class: node.class_type, nodes: [], pack: packId, ...(packId ? { repo: catalog.packs[packId].repo, license: catalog.packs[packId].license, install: packInstall(packId) } : { install: [`search ComfyUI-Manager (Custom Nodes Manager) or https://registry.comfy.org for the pack that provides ${node.class_type}, install it and restart ComfyUI`] }) };
      entry.nodes.push(nodeId);
      nodes.set(node.class_type, entry);
      continue;
    }
    // Partner API nodes send the job to a cloud service: this route is local only.
    if (info.api_node === true) options.push({ code: "api-node", node: nodeId, class: node.class_type, fix: `${node.class_type} is a partner API node: it sends the inputs to a cloud service. Replace it with a local node; this route runs local models only` });
    for (const required of Object.keys(info.input?.required || {})) {
      if (!Object.hasOwn(node.inputs, required)) options.push({ code: "required-input-missing", node: nodeId, class: node.class_type, input: required, fix: `The server's ${node.class_type} needs input ${required}, which the recipe does not set: the node pack is newer than the recipe. Update the recipe, or install the pack version it was written for` });
    }
    for (const [input, value] of Object.entries(node.inputs)) {
      if (isLink(value) || skip.has(`${nodeId}:${input}`)) continue;
      const allowed = optionsOf(inputSpec(info, input));
      if (!allowed || allowed.includes(value)) continue;
      const param = byParam.get(`${nodeId}:${input}`);
      const isModel = Boolean(param) || MODEL_INPUTS.has(input) || Boolean(catalog.models[value] || catalog.models[modelKey(value)]);
      if (isModel) models.push({ node: nodeId, class: node.class_type, input, name: value, folder: param?.folder || (catalog.models[value] || catalog.models[modelKey(value)])?.folder || null, ...(param ? { param: param.param } : {}), installed: allowed.length, install: modelInstall(value, param?.folder) });
      else options.push({ code: "option-not-offered", node: nodeId, class: node.class_type, input, value, allowed: allowed.slice(0, 20), fix: `Use one of the values the server offers for ${node.class_type}.${input}${allowed.length > 20 ? " (first 20 shown)" : ""}` });
    }
  }
  const missing = { nodes: [...nodes.values()], models, options };
  return { status: missing.nodes.length || missing.models.length || missing.options.length ? "missing" : "ready", missing };
}

async function discover(api) {
  const stats = await api.get("/system_stats");
  const objectInfo = await api.get("/object_info", undefined, 120000);
  let models = null;
  try {
    const folders = await api.get("/models");
    if (Array.isArray(folders)) {
      models = {};
      await Promise.all(folders.map(async (folder) => {
        try { const list = await api.get(`/models/${encodeURIComponent(folder)}`); if (Array.isArray(list)) models[folder] = list.length; } catch { /* a folder that does not list is skipped */ }
      }));
    }
  } catch { models = null; }
  const system = stats?.system || {};
  return {
    comfyuiVersion: system.comfyui_version || null,
    python: system.python_version ? String(system.python_version).split(" ")[0] : null,
    pytorch: system.pytorch_version || null,
    devices: (stats?.devices || []).map((device) => ({ name: device.name, type: device.type, vramTotal: device.vram_total ?? null, vramFree: device.vram_free ?? null })),
    nodeClasses: Object.keys(objectInfo || {}).length,
    models,
    objectInfo,
  };
}

function unreachable(server, error) {
  return {
    status: "unreachable",
    server: { url: server.url, loopback: server.loopback },
    message: error.message,
    fix: `Start ComfyUI (comfy launch, the ComfyUI desktop app or the portable build) so it answers at ${server.url}, or pass --server <url> / set ${SERVER_ENV} to the server you run; then run materials comfyui again`,
  };
}

function summarizeRecipe(entry, project) {
  const { recipe, origin } = entry;
  const workflow = instantiate(recipe, { params: previewParams(recipe), seed: 1 });
  const packs = [...new Set(Object.values(recipe.workflow).map((node) => loadCatalog().packOf.get(node.class_type)).filter(Boolean))];
  return {
    id: recipe.id, title: recipe.title, effect: recipe.effect || null, origin, version: recipe.version,
    inputs: Object.fromEntries(Object.entries(recipe.inputs || {}).map(([slot, spec]) => [slot, spec.description || "image"])),
    params: Object.fromEntries(Object.entries(recipe.params || {}).map(([name, spec]) => [name, { type: spec.type, ...(spec.default !== undefined ? { default: spec.default } : { required: true }), ...(spec.min !== undefined ? { min: spec.min } : {}), ...(spec.max !== undefined ? { max: spec.max } : {}), ...(spec.choices ? { choices: spec.choices } : {}), ...(spec.folder ? { folder: spec.folder } : {}) }])),
    seed: Boolean(recipe.seed),
    packs: packs.map((id) => ({ id, license: loadCatalog().packs[id].license, repo: loadCatalog().packs[id].repo })),
    models: modelsUsed(recipe, workflow, project).map(({ name, folder, license, commercialUse }) => ({ name, folder, license, commercialUse })),
    ...(recipe.notes ? { notes: recipe.notes } : {}),
  };
}

// `materials comfyui`: the server, and every recipe (or one) checked against it.
async function inspect({ server: raw, recipe: only, project, env, fetchImpl } = {}) {
  const server = resolveServer(raw, env);
  const entries = only ? [loadRecipe(only, project)] : recipeIds(project).map(({ id }) => loadRecipe(id, project));
  const api = client(server, { fetchImpl });
  let found;
  try { found = await discover(api); } catch (error) {
    if (!(error instanceof ComfyError)) throw error;
    return { ...unreachable(server, error), recipes: entries.map((entry) => ({ ...summarizeRecipe(entry, project), status: "unchecked" })) };
  }
  const recipes = entries.map((entry) => {
    const workflow = instantiate(entry.recipe, { params: previewParams(entry.recipe), seed: 1 });
    const checked = checkWorkflow(entry.recipe, workflow, found.objectInfo);
    return { ...summarizeRecipe(entry, project), status: checked.status, ...(checked.status === "missing" ? { missing: checked.missing } : {}) };
  });
  const status = only ? recipes[0].status : "checked";
  return {
    status,
    server: { url: server.url, loopback: server.loopback, comfyuiVersion: found.comfyuiVersion, python: found.python, pytorch: found.pytorch, devices: found.devices, nodeClasses: found.nodeClasses, models: found.models },
    recipes,
    installs: "nothing was installed or downloaded",
    next: recipes.some((entry) => entry.status === "missing")
      ? ["Run the install steps the owner approves, restart ComfyUI after a node pack, then check again: materials comfyui --recipe <id>", "Run a ready recipe: materials generate --project-root <dir> --engine comfyui --recipe <id> --set <slot>=materials/<file>.png"]
      : ["Run a recipe: materials generate --project-root <dir> --engine comfyui --recipe <id> --set <slot>=materials/<file>.png [--params <json>] [--seed <n>]"],
  };
}

// ---- submit and wait ----------------------------------------------------------------------

function nodeErrors(body) {
  const out = [];
  for (const [nodeId, entry] of Object.entries(body?.node_errors || {})) {
    for (const error of entry.errors || []) out.push({ node: nodeId, class: entry.class_type || null, type: error.type || null, message: error.message || null, details: error.details || null });
  }
  return out;
}

async function submit(api, workflow, clientId) {
  try {
    const answer = await api.post("/prompt", { prompt: workflow, client_id: clientId });
    const errors = nodeErrors(answer);
    if (!answer?.prompt_id || errors.length) return { status: "rejected", error: answer?.error || null, nodeErrors: errors };
    return { status: "queued", promptId: answer.prompt_id, number: answer.number ?? null };
  } catch (error) {
    if (error instanceof ComfyError && error.status === "http" && error.body) return { status: "rejected", error: error.body.error || null, nodeErrors: nodeErrors(error.body) };
    throw error;
  }
}

function executionError(entry) {
  for (const message of entry?.status?.messages || []) {
    if (Array.isArray(message) && message[0] === "execution_error") {
      const data = message[1] || {};
      return { node: data.node_id ?? null, class: data.node_type ?? null, message: data.exception_message ?? null, type: data.exception_type ?? null };
    }
  }
  return { node: null, class: null, message: "ComfyUI reported an error without an execution_error message" };
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function wait(api, promptId, { timeoutMs = 600000, intervalMs = 500 } = {}) {
  const deadline = Date.now() + timeoutMs;
  for (let poll = 1; ; poll += 1) {
    const history = await api.get(`/history/${encodeURIComponent(promptId)}`);
    const entry = history?.[promptId];
    if (entry) {
      const status = entry.status?.status_str;
      if (status === "error") return { status: "failed", promptId, error: executionError(entry) };
      if (entry.status?.completed || status === "success") return { status: "done", promptId, entry };
    }
    if (poll % 10 === 0 && !entry) {
      const queue = await api.get("/queue");
      const listed = [...(queue?.queue_running || []), ...(queue?.queue_pending || [])].some((item) => Array.isArray(item) && item[1] === promptId);
      if (!listed) {
        const again = (await api.get(`/history/${encodeURIComponent(promptId)}`))?.[promptId];
        if (!again) return { status: "lost", promptId, message: "the prompt is neither queued, running nor in the history (was ComfyUI restarted or the queue cleared?)" };
        continue;
      }
    }
    if (Date.now() >= deadline) return { status: "timeout", promptId, message: `not finished within ${timeoutMs} ms` };
    await pause(intervalMs);
  }
}

// The files a finished prompt saved for one output node, in order; previews (type temp) excluded.
function outputFiles(entry, nodeId) {
  const out = entry?.outputs?.[nodeId] || {};
  const files = [];
  for (const key of OUTPUT_LISTS) for (const file of Array.isArray(out[key]) ? out[key] : []) {
    if (file && typeof file.filename === "string" && (file.type || "output") === "output" && OUTPUT_EXT.test(file.filename)) files.push(file);
  }
  return files;
}

function uploadName(bytes, rel) {
  return `dp-${sha256(bytes).slice(0, 16)}${path.extname(rel).toLowerCase() || ".png"}`;
}

function clientId() {
  return crypto.randomUUID();
}

module.exports = {
  CATALOG_FILE, DEFAULT_SERVER, MODEL_INPUTS, PROJECT_MODELS, PROJECT_RECIPES, RECIPES_DIR, RECIPE_SCHEMA, SERVER_ENV,
  ComfyError, checkWorkflow, client, clientId, currentRecipeHash, discover, inspect, instantiate, loadCatalog, loadRecipe, modelLicense, modelsUsed,
  optionsOf, outputFiles, previewParams, projectModels, recipeIds, resolveParams, resolveServer, submit, unreachable, uploadName, validateRecipe, wait,
};
