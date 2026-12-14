"use strict";
const fs = require("node:fs");
const path = require("node:path");
const {resolveInside} = require("./contract-utils.cjs");
const file = "ui-layout.json";
const text = x => typeof x === "string" && x.trim().length > 0;
const key = x => x.normalize("NFKC").replace(/\s+/g,"").toLowerCase();

function inspect(root, state) {
  const source = path.join(root,file);
  if (!fs.existsSync(source)) return {error:"Create ui-layout.json."};
  try {
    const spec = JSON.parse(fs.readFileSync(resolveInside(root,file,"layout"),"utf8").replace(/^\uFEFF/,""));
    const {goal, paths, selected, primary, secondary, title, detail, reason} = spec;
    if (state?.layoutVersion && state.deliverable==="ui" && !["html","native"].includes(spec.target))
      return {error:"Set target to html for index.html or native for a non-HTML interface."};
    if (![goal,primary,secondary,title,detail,reason].every(text) ||
        new Set([primary,secondary,title,detail]).size !== 4)
      return {error:"Set goal, reason and four distinct CSS selectors (native: component IDs): title, detail, primary, secondary."};
    if (!Array.isArray(paths) || !paths.length || !Number.isInteger(selected) || !paths[selected])
      return {error:"Choose a zero-based selected path."};
    if (state?.mode !== "replicate" && paths.length < 2 && !text(spec.constraint))
      return {error:"Compare at least two paths or document the fixed-flow constraint."};
    const structures = new Set();
    for (const p of paths) {
      if (!text(p.grouping) || !text(p.tradeoff) || !Array.isArray(p.steps) ||
          p.steps.length < 2 || !p.steps.every(text))
        return {error:"Each path needs grouping, at least two task steps and a tradeoff."};
      const signature = JSON.stringify([key(p.grouping),p.steps.map(key)]);
      if (structures.has(signature)) return {error:"Repeated task path. Change grouping or sequence, or use a single constrained path."};
      structures.add(signature);
    }
    if (spec.assets !== undefined && (!Array.isArray(spec.assets) || !spec.assets.every(text)))
      return {error:"assets must be local file names."};
    return {spec};
  } catch(e) { return {error:e.message}; }
}

module.exports={inspect};
