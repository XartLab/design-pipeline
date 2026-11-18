# Design: ComfyUI material recipes

## Boundary

ComfyUI (GPL-3.0) runs as its own local process. The pipeline sends HTTP requests to it
(`/system_stats`, `/object_info`, `/models`, `/upload/image`, `/prompt`, `/history/<id>`, `/queue`,
`/view`) and vendors none of its code, nor ComfyUI-Manager, comfy-cli or any node pack. Recipes are
workflow JSON written here from core and node-pack class names; the catalog stores names,
repositories, licences and install commands only. Model weights are never downloaded by the
pipeline; the check prints the download step.

The server URL defaults to `http://127.0.0.1:8188`. A LAN server (another machine of the owner's)
is allowed by `--server` or `COMFYUI_URL`; the result says whether the host is loopback. Inputs are
uploaded only to the server the owner named.

## Files

| Path | Owner | Shape |
| --- | --- | --- |
| `skill/scripts/comfyui-core.cjs` | this change | HTTP client, recipe loading and validation, instantiation, discovery, check, submit and wait |
| `skill/references/comfyui-catalog.json` | this change | `design-pipeline.comfyui-catalog.v1`: `packs` (id, repository, licence, registry id, Manager name, classes), `models` (file name, folder, licence, commercial use, URL, card), `core` classes |
| `skill/references/comfyui-recipes/<id>.json` | this change | `design-pipeline.comfyui-recipe.v1` (below) |
| `skill/references/comfyui.md` | this change | guide |
| `materials/recipes/<id>.json` | the project | same recipe shape |
| `materials/comfyui-models.json` | the project | `{"<model file>": {"license", "commercialUse", "source"}}` |
| `materials/generated/<stem>/` | a run | the outputs and `workflow.json`, the exact submitted workflow |
| `materials/licenses.json` | the existing ledger | one record per output (below) |

## Recipe

```json
{
  "schema": "design-pipeline.comfyui-recipe.v1",
  "id": "upscale", "version": 1, "title": "...", "effect": "upscale", "kind": "image",
  "inputs": { "image": { "node": "1", "input": "image" } },
  "params": { "model": { "type": "model", "folder": "upscale_models", "default": "RealESRGAN_x4plus.pth", "targets": [["2", "model_name"]] } },
  "seed": [],
  "outputs": { "4": { "name": "upscaled" } },
  "workflow": { "1": { "class_type": "LoadImage", "inputs": { "image": "input.png" } } }
}
```

Param types: `number` (min, max), `integer` (min, max), `text` (maxLength), `choice` (choices),
`boolean`, `model` (folder; its value is checked against the server's list and needs a licence).
Every target must exist in the workflow. Output node ids must exist and save to the output folder.
The recipe hash is the SHA-256 of its canonical JSON; the record keeps it with the recipe's origin
(`builtin` or `project`).

## Check against the server

A workflow node whose `class_type` is not in `/object_info` is a missing class; the catalog maps it
to its pack. Every literal input whose `/object_info` spec is a list of options (old form
`[[...], {...}]` or new form `["COMBO", {"options": [...]}]`) must hold one of them; otherwise it is
a missing model (when the value names a catalog model or the param is a `model`) or a missing
option. Inputs filled from an image slot are skipped (they name uploads). The same check runs
before every submit.

## Record of an output

```json
{
  "license": "CC0", "commercialUse": true, "kind": "image",
  "source": "comfyui", "sourceUrl": "comfyui:recipe/upscale@1", "author": "ComfyUI recipe upscale (design-pipeline)",
  "retrieved": "2026-11-19", "sha256": "...", "bytes": 1234, "width": 2048, "height": 2048,
  "generator": {
    "name": "comfyui", "engine": "comfyui", "recipe": "upscale", "origin": "builtin", "version": 1, "recipeSha256": "...",
    "seed": null, "params": { "model": "RealESRGAN_x4plus.pth" },
    "workflow": { "file": "generated/up/workflow.json", "sha256": "..." },
    "nodes": ["ImageUpscaleWithModel", "LoadImage", "SaveImage", "UpscaleModelLoader"],
    "models": [{ "node": "2", "input": "model_name", "name": "RealESRGAN_x4plus.pth", "license": "BSD-3-Clause", "commercialUse": true }],
    "server": { "comfyuiVersion": "0.3.x", "loopback": true }, "promptId": "...", "output": { "node": "4", "index": 0 }
  },
  "derivedFrom": { "file": "raw/x.png", "sha256": "...", "operation": "comfyui", "recipe": "upscale",
    "inputs": [{ "slot": "image", "file": "raw/x.png", "sha256": "...", "license": "CC0", "commercialUse": true }] }
}
```

`license` is the inputs' licences joined with ` + ` (the composite convention), or `generated` when
the recipe has no inputs. Model licences stay in `generator.models`: a model licence governs the
model's use, and a non-commercial one makes the output `commercialUse: false`. A ComfyUI record never
uses `kind: "generated"`, which stays the task-sheet route for external image models.

## Waiting

Submit returns a prompt id. The run polls `/history/<id>` every 0.5 s; every 10 polls it reads
`/queue` and fails `lost` if the prompt is neither queued, running nor in history. `status_str:
"error"` reports the `execution_error` message's node id, class and exception. The deadline is
`--timeout-ms` (default 10 minutes); on timeout nothing is written and the prompt id is reported so
the owner can look at it in ComfyUI.

## Replay

Replay reads the record's `workflow.json`, uploads the recorded inputs again (failing if any changed),
submits the same workflow, and compares the decoded pixels of the same output node and index with the
file on disk. GPU kernels are not always deterministic; `differs` on an untouched file says so.

## Compatibility

No existing record changes. `materials check` gains findings for records with `source: "comfyui"`
only, plus video files: an unrecorded `.mp4` under `materials/` is now `material-unrecorded`.
