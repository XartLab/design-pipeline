"use strict";

// Writes docs/chart-pack: the gallery and the one-file chart, for readers and for tools without Node.

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { gallery, kit } = require("../skill/tools/chart-pack/chart-pack.cjs");

const out = path.join(__dirname, "..", "docs", "chart-pack");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chart-pack-docs-"));
try {
  kit(dir);
  gallery(path.join(dir, "index.html"));
  fs.mkdirSync(out, { recursive: true });
  for (const name of ["chart.html", "CHART-PACK.md", "index.html"]) fs.copyFileSync(path.join(dir, name), path.join(out, name));
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
