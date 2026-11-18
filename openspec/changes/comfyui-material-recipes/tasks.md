# Tasks

## 1. Change records

- [x] 1.1 proposal.md, design.md and the `design-pipeline` spec delta.
- [x] 1.2 `npm exec -- openspec validate comfyui-material-recipes --strict` and `npm run specs:check` (122 passed, 0 failed).

## 2. Server and recipes

- [x] 2.1 `comfyui-core.cjs`: HTTP client with per-request timeouts, server URL resolution (`--server`, `COMFYUI_URL`, default), discovery (`/system_stats`, `/object_info`, `/models`).
- [x] 2.2 Recipe loading and validation (built-in and project), param resolution (`multipleOf`, `pattern`), instantiation, recipe hash.
- [x] 2.3 Check against `/object_info`: missing classes with pack and install steps, missing models and options with download steps, required inputs a newer pack added, partner API nodes.
- [x] 2.4 Catalog `references/comfyui-catalog.json` and ten built-in recipes (`remove-background`, `upscale`, `depth-map`, `normal-map`, `line-art`, `edges`, `restyle`, `restyle-depth`, `relight`, `interpolate`), with class and input names read from the upstream sources at the commits the catalog records, pack ids checked against registry.comfy.org and model URLs answering HTTP 200.

## 3. Runs and the ledger

- [x] 3.1 `materials generate --engine comfyui`: recorded inputs, model licences, upload, submit, wait, download, `workflow.json`, one record per output; network errors during a run return `failed` and write nothing.
- [x] 3.2 Replay by `--file` for ComfyUI outputs.
- [x] 3.3 `materials check`: workflow, inputs, model licences, commercial use, recipe drift; video files as material.
- [x] 3.4 `materials comfyui` action, kernel actions in `fetch-materials.cjs`, `--recipe` and `--server` in `KNOWN_OPTIONS`, help lines.
- [x] 3.5 `doctor` optional `comfyui` item with an injectable probe.

## 4. Guides and records

- [x] 4.1 `references/comfyui.md`, `SKILL.md` route line, package resources.
- [x] 4.2 `THIRD_PARTY_NOTICES.md` and CHANGELOG.

## 5. Tests

- [x] 5.1 `tests/comfyui-materials.test.cjs` (17 tests) with a fake ComfyUI HTTP server, registered in `scripts/test-manifest.json`; `tests/install-doctor.test.cjs` updated for the new optional item.
- [ ] 5.2 `npm test` green. Run 2026-11-19 on this branch: 2358 tests, 2340 pass, 7 fail, 11 skipped (browser-tool self-tests 13 of 13); the 7 are the failures known on a clean `origin/main` on this Windows machine (template-distill, measured-spec-drift x2, template-style-pack, browser-locate, atomic-age-kit, browser-practice-lint). `tests/ablation-eval.test.cjs` builds its variants from tracked files, so it fails until new files are staged.
- [ ] 5.3 One recipe end to end against a real local ComfyUI server (no ComfyUI server or install on the machine used; not run).
