#!/usr/bin/env node
"use strict";

// Kernel for `materials probe|search|fetch` and the ComfyUI actions (`materials comfyui`,
// `materials generate --engine comfyui`, replay of a ComfyUI output): network calls are async, so
// they run in their own process and report JSON on stdout to the synchronous CLI. Exit 0 done,
// 2 blocked/refused/drift (and a ComfyUI server that is unreachable, a recipe that cannot run, a
// rejected, failed or timed-out prompt, or a replay that differs), 1 usage error or an unreachable
// environment (no probe route answered at all).

const { fetchMaterial, generateComfyui, probeSources, replayComfyui, searchSources } = require("./material-core.cjs");
const { inspect: inspectComfyui } = require("./comfyui-core.cjs");

const NOT_DONE = new Set(["blocked", "refused", "drift", "unreachable", "missing", "rejected", "failed", "timeout", "lost", "differs"]);

(async () => {
  try {
    const [action, raw] = process.argv.slice(2);
    const args = JSON.parse(raw || "{}");
    let result;
    if (action === "probe") result = await probeSources({ sources: args.sources });
    else if (action === "search") result = await searchSources(args);
    else if (action === "fetch") result = await fetchMaterial(args);
    else if (action === "comfyui") result = await inspectComfyui(args);
    else if (action === "comfyui-run") result = await generateComfyui(args.project, args);
    else if (action === "comfyui-replay") result = await replayComfyui(args.project, args.file, args);
    else throw new Error(`unknown action ${action}`);
    if (result.status === "unreachable-env") {
      process.stderr.write(`materials probe: no source answered at the network level; check DNS/proxy and probe again (registry unchanged)\n`);
      process.exitCode = 1;
      return;
    }
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exitCode = NOT_DONE.has(result.status) ? 2 : 0;
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
})();
