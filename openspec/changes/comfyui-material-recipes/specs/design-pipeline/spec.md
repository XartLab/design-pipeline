## ADDED Requirements

### Requirement: A local ComfyUI server is discovered and recipes are checked against it

`materials comfyui` SHALL query the server named by `--server`, else `COMFYUI_URL`, else `http://127.0.0.1:8188`, and report reachability, version, devices, node class count and model files. It SHALL check each recipe's node classes, model files and option values against `/object_info` and name, for each missing item, the pack or model that provides it and its install step. It SHALL NOT install, download or start anything.

#### Scenario: Everything installed

- **WHEN** the server lists every node class and option value a recipe uses
- **THEN** the recipe SHALL report `status: "ready"` and `materials comfyui --recipe <id>` SHALL exit 0

#### Scenario: A node pack is missing

- **WHEN** the server lacks `DepthAnythingV2Preprocessor`
- **THEN** the `depth-map` recipe SHALL report `missing` with that class, the pack `comfyui_controlnet_aux`, its licence and the steps `comfy node install comfyui_controlnet_aux` and the ComfyUI-Manager search name, and `--recipe depth-map` SHALL exit 2

#### Scenario: A model file is missing

- **WHEN** a recipe's model value is not in the server's list for that input
- **THEN** the finding SHALL name the input, the folder, the model and a `comfy model download --url <url> --relative-path models/<folder>` step when the catalog has its URL

#### Scenario: Server unreachable

- **WHEN** nothing answers at the server URL
- **THEN** the result SHALL be `unreachable` with a fix to start ComfyUI or pass `--server`, recipes SHALL be listed as `unchecked`, and the command SHALL exit 2

#### Scenario: Not an HTTP URL

- **WHEN** `--server` is not an `http:` or `https:` URL
- **THEN** the command SHALL fail with `OPTION_VALUE_INVALID` and exit 1

### Requirement: ComfyUI recipes are parameterised API-format workflows

A recipe SHALL hold an API-format workflow and declare its image inputs, params (type, default, bounds or choices, and the node inputs they set), seed targets and output nodes. Built-in recipes SHALL live in `references/comfyui-recipes/` and use only local nodes; a project recipe in `materials/recipes/<id>.json` SHALL use the same shape and SHALL NOT reuse a built-in id. An invalid recipe or param SHALL be refused before anything is sent.

#### Scenario: Exported workflow as a project recipe

- **WHEN** the owner wraps a workflow exported with "Export (API)" in a recipe that maps an input slot, two params and one output node
- **THEN** `materials comfyui` SHALL check it and `materials generate --engine comfyui --recipe <id>` SHALL run it like a built-in recipe

#### Scenario: Bad target

- **WHEN** a recipe maps a param or input to a node id or input name its workflow does not have
- **THEN** loading the recipe SHALL fail with `CONTRACT_INVALID` naming the recipe and the target

#### Scenario: Partner API node

- **WHEN** a recipe uses a node that `/object_info` flags `api_node: true`
- **THEN** the check SHALL report `api-node` for it and a run SHALL be `blocked` before any upload

#### Scenario: Param outside its bounds

- **WHEN** `--params` gives an unknown key, a value outside a number param's range or a choice not in its list
- **THEN** the run SHALL fail with `OPTION_VALUE_INVALID` and send nothing to the server

### Requirement: A ComfyUI run records each output as generated material

`materials generate --engine comfyui --recipe <id>` SHALL take inputs only from recorded, unchanged materials, run the workflow, write each declared output and the submitted workflow under `materials/generated/<stem>/`, and record each output with engine, recipe, version and hash, workflow hash, node classes, models with licences, seed, params, ComfyUI version and prompt id. A model without a recorded licence SHALL be refused. The result SHALL state `creativeAcceptance: not-assessed`.

#### Scenario: Upscale run

- **WHEN** the `upscale` recipe runs on a recorded CC0 PNG with `RealESRGAN_x4plus.pth`
- **THEN** the output record SHALL carry the input's licence, `derivedFrom` with the input file and hash, `generator.models` with `BSD-3-Clause`, and `commercialUse: true`

#### Scenario: Non-commercial model

- **WHEN** a run uses a model whose catalog entry has `commercialUse: false`
- **THEN** every output SHALL record `commercialUse: false`

#### Scenario: Unrecorded or changed input

- **WHEN** `--set image=` names a file without a licence record, or one whose bytes changed since it was recorded
- **THEN** the run SHALL fail with `LICENSE_UNRECORDED` or `SOURCE_CHANGED` and send nothing

#### Scenario: Model licence unknown

- **WHEN** the workflow loads a model file that neither the catalog nor `materials/comfyui-models.json` records
- **THEN** the run SHALL report `refused` with code `model-license-unknown` and a fix to record the licence from the model card, and exit 2

#### Scenario: Server rejects or fails the workflow

- **WHEN** `/prompt` answers with node errors, or the history reports an execution error
- **THEN** the run SHALL report `rejected` or `failed` with the node id, class and message, write no output, and exit 2

#### Scenario: Timeout

- **WHEN** the prompt has not finished within `--timeout-ms`
- **THEN** the run SHALL report `timeout` with the prompt id, write no output, and exit 2

#### Scenario: Missing nodes found before submitting

- **WHEN** the server lacks a node class or model the recipe uses
- **THEN** the run SHALL report `blocked` with the same findings as `materials comfyui` and SHALL NOT upload or submit

#### Scenario: Replay

- **WHEN** `materials generate --file` names a ComfyUI output
- **THEN** it SHALL re-run the recorded workflow with the recorded inputs, compare decoded pixels, report `reproduced` (exit 0) or `differs` (exit 2), and SHALL NOT overwrite the file

### Requirement: materials check covers ComfyUI outputs

`materials check` SHALL treat a ComfyUI output like other generated material and SHALL also report, as errors, a missing or changed workflow file, an input that is gone, unrecorded or changed, a model without a licence, and `commercialUse: true` while an input or model is not cleared for commercial use; and, as a warning, a recipe that changed or is gone since the run. Video files SHALL be material files.

#### Scenario: Source photo changed

- **WHEN** the input of a depth map is re-recorded with different bytes
- **THEN** the depth map SHALL be `material-derived-stale` with the exact re-run command

#### Scenario: Workflow edited

- **WHEN** `materials/generated/<stem>/workflow.json` no longer matches its recorded hash
- **THEN** every output of that run SHALL be `material-workflow-changed`

#### Scenario: Recipe moved on

- **WHEN** the built-in or project recipe a file was made from has a different hash now
- **THEN** the file SHALL be `material-recipe-changed` as a warning, since its bytes and workflow are recorded

#### Scenario: Commercial use overstated

- **WHEN** a ComfyUI output records `commercialUse: true` but one of its models or inputs records `commercialUse: false`
- **THEN** the check SHALL report `material-commercial-use-mismatch` and exit 2

### Requirement: doctor reports the ComfyUI server

`doctor` SHALL list a reachable ComfyUI server as an optional item with its URL and version, and an unreachable one with how to start it or point `COMFYUI_URL` at it. The probe SHALL time out within a few seconds and SHALL NOT change the doctor's ready or blocked result.

#### Scenario: No server

- **WHEN** nothing answers at the configured URL
- **THEN** the optional `comfyui` item SHALL be missing with a todo, and the result SHALL stay `ready` when the required items are present
