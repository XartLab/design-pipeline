"use strict";
// A stand-in agent for the repair eval: `good` copies the case's reference fix into the workdir,
// `noop` changes nothing. The workdir name starts with the case name.
const fs = require("node:fs");
const path = require("node:path");
process.stdin.resume();
process.stdin.on("end", () => {
  const mode = process.argv[2];
  const name = path.basename(process.cwd()).replace(/-[^-]+$/, "");
  if (mode === "good") fs.copyFileSync(path.join(__dirname, "../../evals/ablation/repair", name, "fixed/index.html"), path.join(process.cwd(), "index.html"));
  process.stdout.write(`${JSON.stringify({ type: "result", usage: { input_tokens: 100, output_tokens: 20 } })}\n`);
});
