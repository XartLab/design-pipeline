# ComfyUI material recipes: run local node graphs for effects the pipeline cannot make, and record what made each file

## Why

The materials route can fetch public-domain images, cut them, generate procedural paper, halftone
and line art, and process stills into print looks. It cannot remove a photographic background
cleanly, upscale a small source, pull a depth or normal map from a still, restyle a still while
keeping its composition, or make in-between frames. Those are the effects a local ComfyUI server
already makes with open models and a large ecosystem of node packs. The owner asked (2026-11-19) to
use ComfyUI to make materials and effects the pipeline could not make before, quickly assembling the
node graphs needed, and to adapt the existing ComfyUI wheels (official templates, community node
packs, exported workflows) rather than only calling the server.

Today an agent that uses ComfyUI does so by hand: it guesses node names, finds out at submit time
that a node pack or model is missing, downloads the output through the browser and registers it with
`materials add --kind photo`, losing which graph, model, seed and parameters made it, and which model
licence applies. `materials check` then cannot say that a depth map is stale after its source photo
changed, or that a background cut with a non-commercial model may not ship in commercial work.

## What Changes

- `materials comfyui [--server <url>] [--recipe <id>] [--project-root <dir>]` discovers a ComfyUI
  server (default `http://127.0.0.1:8188`, overridable by `--server` or `COMFYUI_URL`): reachability,
  ComfyUI version, devices, installed node classes and model files (`/system_stats`,
  `/object_info`, `/models`). It checks each recipe against what is installed: node classes the
  server lacks, model files and option values that are not in the server's lists, with the pack or
  model that provides them and the install step (comfy-cli, ComfyUI-Manager, or a manual clone or
  download). It installs nothing. Unreachable, or a named recipe that cannot run, exits 2.
- A small library of parameterised recipes in `references/comfyui-recipes/`: an API-format
  workflow (the format ComfyUI's `/prompt` accepts and "Export (API)" writes) plus declared inputs,
  params, seed targets and outputs. Built in: background removal, upscale, depth map, normal map,
  line art, Canny edges, restyle (image to image), depth-guided restyle (ControlNet), relight
  (IC-Light) and frame interpolation between two keyframes. `references/comfyui-catalog.json` names the node packs (repository,
  licence, install ids) and the model files (folder, licence, commercial use, download URL) the
  recipes use.
- Project recipes in `materials/recipes/<id>.json` use the same shape, so an exported official
  template or community workflow becomes a recipe by adding the input, param and output mapping.
  Project model licences go in `materials/comfyui-models.json`.
- `materials generate --engine comfyui --recipe <id> --set <slot>=materials/<file> [--params <json>]
  [--seed <n>] [--name <stem>] [--server <url>] [--timeout-ms <ms>] [--replace]` uploads the recorded
  inputs, submits the workflow, waits for it (polling `/history`), downloads every declared output
  with `/view` into `materials/generated/<stem>/`, writes the exact submitted workflow beside them,
  and records each output in `materials/licenses.json` as generated material with a `generator`
  block: engine, recipe, recipe version and hash, workflow file and hash, node classes, models with
  their licences, seed, params, server version and prompt id; outputs made from inputs carry
  `derivedFrom` with every input's file, hash and licence. `commercialUse` is false when any input
  or model is not cleared for it.
- `materials generate --file materials/generated/<stem>/<file>` on a ComfyUI output re-runs the
  recorded workflow and compares decoded pixels: `reproduced` exits 0, `differs` exits 2; it never
  overwrites.
- `materials check` covers ComfyUI outputs: the workflow file missing or changed, an input gone,
  unrecorded or changed (stale), a model without a recorded licence, `commercialUse` true while an
  input or model forbids it (errors), and a recipe that changed or is gone since the run (warning).
- `doctor` lists the ComfyUI server as an optional item: reachable with its version, or how to start
  one.
- Guide `references/comfyui.md`; a route line in `SKILL.md`; video files (`.mp4`, `.webm`, `.mov`,
  `.mkv`) become material files with kind `video`, so a project recipe's video output is recorded
  and checked like a still.

## Capabilities

- `design-pipeline`: ADDED `A local ComfyUI server is discovered and recipes are checked against it`,
  ADDED `ComfyUI recipes are parameterised API-format workflows`, ADDED `A ComfyUI run records each
  output as generated material`, ADDED `materials check covers ComfyUI outputs`.

## Reuse

- The materials ledger of `public-domain-materials` and `procedural-materials`: the same
  `materials/licenses.json` records, `generator` block, `derivedFrom` lineage, `--replace`, replay by
  `--file` and `materials check`. No new receipt schema, ledger or gate.
- The `fetch-materials.cjs` kernel for network calls from the synchronous CLI; its exit convention
  (0 done, 2 blocked or refused, 1 usage).
- Existing flags `--engine`, `--set`, `--params`, `--seed`, `--name`, `--timeout-ms`, `--replace`,
  `--project-root`; new flags `--recipe` and `--server`.
- `doctor`'s optional tier and its injected probes.

## Not taken

- Installing node packs or models, or starting the server: the check names the step; the owner runs
  it.
- Vendoring ComfyUI, ComfyUI-Manager, comfy-cli or any node pack: all are GPL-3.0 or carry their own
  licences; the pipeline talks to a separate local process over HTTP only.
- Cloud API nodes (Comfy.org partner nodes): a node `/object_info` flags `api_node` is reported as
  `api-node` and blocks the run.
- Converting UI-format workflow files (nodes and links) to API format: ComfyUI's own "Export (API)"
  does it exactly; the guide says how.
- Websocket progress: `/history` polling is enough for a CLI that waits; progress per step is not
  reported.

## Impact

- New: `skill/scripts/comfyui-core.cjs`, `skill/references/comfyui-catalog.json`,
  `skill/references/comfyui-recipes/*.json`, `skill/references/comfyui.md`,
  `tests/comfyui-materials.test.cjs`.
- Changed: `skill/scripts/material-core.cjs` (ComfyUI run, replay and check; video files),
  `skill/scripts/fetch-materials.cjs` (kernel actions), `skill/scripts/cli-core.cjs` (`materials
  comfyui`, `--engine comfyui`, `--recipe`, `--server`, help), `skill/scripts/doctor-report.cjs`,
  `skill/SKILL.md`, `skill/references/package-resources.json`, `scripts/test-manifest.json`,
  `tests/install-doctor.test.cjs`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`.
