# ComfyUI material recipes

Some materials the bundled tools cannot make: a clean cut of a photographed object on a busy
backdrop, a small scan upscaled for a large plate, a depth or normal map of a still for parallax and
relighting, a still restyled while keeping its composition, in-between frames for a loop. A local
[ComfyUI](https://github.com/comfyanonymous/ComfyUI) server makes these with open models and a large
ecosystem of node packs. `materials comfyui` and `materials generate --engine comfyui` run
parameterised node graphs (recipes) on that server and record every output in
`materials/licenses.json`, so `materials check` covers it like any other material.

ComfyUI is GPL-3.0 and runs as its own process; the pipeline only talks to its HTTP API and ships
no ComfyUI code. Nothing installs a node pack, downloads a model or starts the server: the check
prints the step and the owner runs it.

## Start a server

Any local ComfyUI works: the desktop app, the portable build, a source checkout
(`python main.py`), or [comfy-cli](https://github.com/Comfy-Org/comfy-cli) (`comfy install`, then
`comfy launch`). The default address is `http://127.0.0.1:8188`; point `--server` or `COMFYUI_URL`
at another one (a GPU machine on the LAN). Inputs are uploaded only to the server you name, and the
result says whether it is loopback. `doctor` shows whether a server answers.

```sh
designer-pipeline materials comfyui                      # server, devices, every recipe ready or missing
designer-pipeline materials comfyui --recipe depth-map   # one recipe; exit 2 while it cannot run
```

For each missing node class the result names the pack, its repository and licence, and three ways to
install it: `comfy node install <id>` (comfy-cli), the ComfyUI-Manager search name (Manager >
Custom Nodes Manager), or a manual `git clone` into `custom_nodes/` with its `requirements.txt`.
Restart ComfyUI after a node pack. For a missing model it names the folder and, when the catalog has
the file's URL, `comfy model download --url <url> --relative-path models/<folder>`; model lists are
re-read on each request, so no restart is needed. A required input the server's node has and the
recipe does not set means the pack is newer than the recipe (`required-input-missing`).

Some preprocessor packs (depth, normal, line art) download their weights from Hugging Face on the
first run into the pack's own folder; after that they run offline.

## Recipes

| Recipe | Makes | Node pack (licence) | Default model (licence, commercial use) |
| --- | --- | --- | --- |
| `remove-background` | transparent cut-out and its matte from a photo or figure on any backdrop | ComfyUI-RMBG (GPL-3.0) | BiRefNet-general (MIT, yes) |
| `upscale` | an enlarged still; `scale` rescales after the model | core | RealESRGAN_x4plus (BSD-3-Clause, yes) |
| `depth-map` | depth map, near is light (parallax, fog, depth of field, ControlNet hint) | comfyui_controlnet_aux (Apache-2.0) | Depth Anything V2 Small (Apache-2.0, yes); Base and Large are CC BY-NC |
| `normal-map` | surface normals (relighting, embossed and lit materials) | comfyui_controlnet_aux | BAE `scannet.pt` (licence unstated, no) |
| `line-art` | learned line drawing of a photo | comfyui_controlnet_aux | `sk_model.pth` (licence unstated, no) |
| `edges` | Canny edge map | core | none |
| `restyle` | the still restyled from a prompt, layout kept (`denoise`) | core | SD 1.5 (CreativeML OpenRAIL-M, yes) |
| `restyle-depth` | restyled while a depth ControlNet holds the forms | core + comfyui_controlnet_aux | SD 1.5, ControlNet v1.1 depth (OpenRAIL, yes) |
| `relight` | the subject relit from a chosen side and colour | ComfyUI-IC-Light, kijai (Apache-2.0) | SD 1.5 + IC-Light fc (CreativeML OpenRAIL-M, yes) |
| `interpolate` | in-between frames from one keyframe to the next | ComfyUI-Frame-Interpolation (MIT) | RIFE 4.9 (MIT, yes) |

Recipes with a sampler (`restyle`, `restyle-depth`, `relight`) take `--seed`; the others are
deterministic and refuse it. The recipes were written from the node sources at the commits the
catalog records; a node pack that changes its inputs shows up as `required-input-missing` or a
rejected prompt, never as a silently different result.

List them with their params, packs and model licences: `materials comfyui` (offline it lists them
as `unchecked`). Every recipe is an API-format workflow in `references/comfyui-recipes/<id>.json`.

## Run one

```sh
designer-pipeline materials generate --project-root . --engine comfyui --recipe upscale \
  --set image=materials/raw/rijksmuseum-sk-a-1505.png --use "plate background"
designer-pipeline materials generate --project-root . --engine comfyui --recipe restyle \
  --set image=materials/owner/brass-key.png --params '{"prompt":"woodcut print, black ink on cream paper","denoise":0.5}' --seed 7
```

Inputs come from `materials/` and must already be recorded (`materials fetch`, `add`, `generate`,
`cut`) and unchanged. The run checks the server first (a missing node or model returns `blocked`
with the same steps and uploads nothing), uploads the inputs, submits the workflow, waits for it by
polling `/history` (`--timeout-ms`, default ten minutes; a cold model load takes a while), and
downloads each output into `materials/generated/<stem>/` beside `workflow.json`, the exact workflow
it submitted. A node error (`rejected`), an execution error such as out of memory (`failed`, with the
node and message) or a timeout writes nothing and exits 2.

Each output's record carries the recipe (id, version, hash, origin), the workflow file and hash, the
node classes, every model with its licence, the seed, the params, the ComfyUI version, the device and
the prompt id, and `derivedFrom` with every input's file, hash and licence. Its `license` is the
inputs' licences (`generated` when it has none); a model licence stays with the model, and
`commercialUse` is false when any input or model is not cleared for commercial use.

`materials generate --file materials/generated/<stem>/<file>` runs the recorded workflow again and
compares decoded pixels: `reproduced` or `differs`. Some GPU kernels and node packs are not
deterministic, so `differs` on an untouched file is possible; it never overwrites.

`materials check` reports a changed or missing workflow file, an input that changed or is gone (with
the exact re-run command), a model without a licence, and commercial use that an input or model does
not allow; a recipe that changed since the run and a retouched output are warnings.

None of this judges the look. Look at every output at its use size, and ask the owner.

## Model licences

The catalog (`references/comfyui-catalog.json`) records each model a recipe uses with its licence
and whether it allows commercial use, from the model card. Several popular weights do not: the
larger Depth Anything V2 checkpoints and BRIA RMBG-2.0 are CC BY-NC 4.0, and many community
upscalers are non-commercial. A run with a model the catalog does not know is refused
(`model-license-unknown`) until the owner records it in `materials/comfyui-models.json`:

```json
{ "4x-Foo.pth": { "license": "CC-BY-NC-SA-4.0", "commercialUse": false, "source": "https://openmodeldb.info/models/4x-Foo" } }
```

## Use an existing workflow

Official templates (ComfyUI's Workflow > Browse Templates), community workflows and your own graphs
become project recipes. Open the workflow in ComfyUI, check it runs, and save it with
Workflow > Export (API): that file is the `workflow` (the UI format with `nodes` and `links` is
refused). Wrap it in `materials/recipes/<id>.json`:

```json
{
  "schema": "design-pipeline.comfyui-recipe.v1",
  "id": "wan-loop", "version": 1, "title": "Animate a still with Wan 2.2 (from the official template)", "kind": "video",
  "inputs": { "image": { "targets": [["52", "image"]] } },
  "params": {
    "prompt": { "type": "text", "default": "slow camera push-in", "targets": [["6", "text"]] },
    "frames": { "type": "integer", "default": 81, "min": 17, "max": 121, "targets": [["55", "length"]] }
  },
  "seed": { "targets": [["57", "noise_seed"]] },
  "outputs": { "58": { "name": "clip", "kind": "video" } },
  "workflow": { "...": "the exported API workflow, pasted as is" }
}
```

Targets are `[<node id>, <input name>]` pairs from the exported file; every target must exist in the
workflow. Param types are `number`, `integer` (with `min`/`max`), `text` (`maxLength`), `choice`
(`choices`), `boolean` and `model` (with `folder`; its value is checked against the server's list).
A param with no `default` needs `"required": true` and must then be given in `--params`. Output
nodes are the save nodes whose files are downloaded (core `SaveImage`, `SaveVideo`, or a pack's
combine node). `materials comfyui --project-root .` checks project recipes with the built-in ones; a
project recipe cannot reuse a built-in id. Record every model the workflow loads in
`materials/comfyui-models.json` unless the catalog has it.

Use local nodes only. A node the server flags as a partner API node (it sends the job to a cloud
service) makes the check report `api-node` and the run `blocked`.
