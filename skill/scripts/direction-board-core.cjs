"use strict";

// `direction board`: the mechanical half of the direction stage. From a direction-preview.json whose cards and
// three versions are written (each version's HTML in place), it writes the thumbnail board and the comparison
// page, captures the board and the three versions at the receipt's viewport, and binds every artifact the
// receipt names to its current sha256. The judgement (cards, versions, reasons) stays with the agent and the
// owner; this only removes the hand work that drifts (#456). It extends `direction check`, it is not a gate:
// the result carries that check's verdict.

const fs = require("node:fs");
const path = require("node:path");
const { readJson, resolveInside, sha256, fail } = require("./contract-utils.cjs");

const PREVIEWS = "direction-previews";
const CELL_WIDTH = 480;
const GAP = 30;
const LABEL = 22;

const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rel = (from, to) => path.relative(from, to).split(path.sep).join("/");

// A card's key screen: its own `screen` page, else the full version built from it.
function cardScreen(card, directions) {
  if (typeof card.screen === "string" && card.screen.trim()) return card.screen;
  return directions.find((direction) => direction.card === card.id)?.html?.path || null;
}

function cardLabel(card, directions) {
  const version = directions.find((direction) => direction.card === card.id);
  const source = card.source || {};
  const name = source.name || source.style || card.logic;
  return `${card.id} · ${name}${version ? ` (${version.id})` : ""}`;
}

// Six cells in three columns, each a scaled live render of the card's screen; a card with no screen says so.
function boardLayout(viewport) {
  const scale = CELL_WIDTH / viewport.width;
  const cellHeight = Math.round(viewport.height * scale);
  const width = CELL_WIDTH * 3 + GAP * 2;
  const height = (cellHeight + LABEL) * 2 + GAP * 3;
  return { scale, cellHeight, width, height };
}

function boardHtml(root, receipt) {
  const viewport = receipt.comparison.viewport;
  const { scale, cellHeight, width, height } = boardLayout(viewport);
  const dir = path.join(root, PREVIEWS);
  const cells = receipt.cards.map((card) => {
    const screen = cardScreen(card, receipt.directions);
    const label = esc(cardLabel(card, receipt.directions));
    const file = screen ? resolveInside(root, screen, `card ${card.id} screen`, { scope: "direction board" }) : null;
    const body = file && fs.existsSync(file)
      ? `<iframe src="${esc(rel(dir, file))}" title="${label}" width="${viewport.width}" height="${viewport.height}" style="transform:scale(${scale})"></iframe>`
      : `<p class="missing">${esc(card.id)} has no key screen: give the card a \`screen\` page or build a version from it</p>`;
    return `<figure class="w"><figcaption>${label}</figcaption><div class="cell" data-card-id="${esc(card.id)}">${body}</div></figure>`;
  }).join("\n");
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Direction cards</title>
<style>
*{margin:0;box-sizing:border-box}
body{width:${width}px;height:${height}px;background:#1c1c1c;color:#d0d0d0;font:12px/1.2 system-ui,"Noto Sans CJK SC",sans-serif;display:grid;grid-template-columns:repeat(3,${CELL_WIDTH}px);grid-auto-rows:${cellHeight + LABEL}px;gap:${GAP}px;padding-top:${GAP}px}
figcaption{height:${LABEL}px}
.cell{position:relative;width:${CELL_WIDTH}px;height:${cellHeight}px;overflow:hidden;outline:1px solid #3a3a3a;background:#111}
.cell iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0}
.missing{padding:16px;color:#e0b070}
</style></head>
<body>
${cells}
</body>
</html>
`;
}

function indexHtml(root, receipt) {
  const dir = path.join(root, PREVIEWS);
  const stages = receipt.directions.map((direction) => {
    const shot = rel(dir, resolveInside(root, direction.screenshot.path, `direction ${direction.id} screenshot`, { scope: "direction board" }));
    return `<section data-direction-id="${esc(direction.id)}"><h2>${esc(direction.id)} · ${esc(direction.name)}</h2><p>${esc(direction.thesis)}</p><img src="${esc(shot)}" alt="${esc(direction.name)}"></section>`;
  }).join("\n");
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Direction preview</title>
<style>
body{margin:0;background:#202020;color:#ddd;font:14px/1.5 system-ui,"Noto Sans CJK SC",sans-serif}
header{padding:24px 32px;color:#aaa}
section{padding:0 32px 40px}
h2{font-size:15px;font-weight:600;margin:0}
p{margin:4px 0 12px;color:#aaa}
img{display:block;width:100%;max-width:${receipt.comparison.viewport.width}px;outline:1px solid #444}
</style></head>
<body data-direction-preview>
<header>Direction preview: three versions on the same content fixture at ${receipt.comparison.viewport.width}×${receipt.comparison.viewport.height}. A comparison, not the product.</header>
${stages}
</body>
</html>
`;
}

// Bind {path, sha256} pairs to the files on disk; a missing file is left for `direction check` to report.
function bind(root, artifact) {
  if (!artifact || typeof artifact.path !== "string") return;
  const file = resolveInside(root, artifact.path, artifact.path, { scope: "direction board" });
  if (fs.existsSync(file) && fs.statSync(file).isFile()) artifact.sha256 = sha256(fs.readFileSync(file));
}

// capture(htmlFile, outputDir, width, height) is injected by the CLI so the core stays free of process spawning.
function buildDirectionBoard(root, { artifact = "direction-preview.json", fixture = null, capture, skipCapture = false } = {}) {
  const receiptPath = resolveInside(root, artifact, "direction preview receipt", { scope: "direction board" });
  if (!fs.existsSync(receiptPath)) fail("direction board", `${artifact} does not exist. Fix: write the cards and the three versions first (references/direction-preview.md)`, { code: "ARTIFACT_MISSING" });
  const receipt = readJson(receiptPath, "direction preview");
  if (receipt.applicability?.status !== "required") fail("direction board", "a waived preview has no board to build");
  if (!Array.isArray(receipt.cards) || receipt.cards.length !== 6) fail("direction board", "the board needs the six cards in `cards`. Fix: write two designer, two reference and two roulette cards");
  if (!Array.isArray(receipt.directions) || receipt.directions.length !== 3) fail("direction board", "the board needs exactly three versions in `directions`");
  const viewport = receipt.comparison?.viewport;
  if (!viewport || !Number.isInteger(viewport.width) || !Number.isInteger(viewport.height)) fail("direction board", "comparison.viewport {width, height} is required");

  const dir = path.join(root, PREVIEWS);
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  const captured = [];
  receipt.comparison.index = { path: `${PREVIEWS}/index.html`, sha256: receipt.comparison.index?.sha256 || "0".repeat(64) };
  receipt.thumbs = { html: { path: `${PREVIEWS}/thumbs.html`, sha256: "0".repeat(64) }, png: { path: `${PREVIEWS}/thumbs/screenshot.png`, sha256: "0".repeat(64) } };
  if (!receipt.comparison.brief?.path) fail("direction board", "comparison.brief.path names no brief. Fix: write direction-previews/brief.md and record its path");
  for (const direction of receipt.directions) {
    if (!direction.html?.path) fail("direction board", `version ${direction.id} names no html. Fix: build it as direction-previews/dir-<1-3>.html and record html.path`);
    if (!direction.screenshot?.path) direction.screenshot = { path: `${direction.html.path.replace(/\.html$/i, "")}/screenshot.png`, sha256: "0".repeat(64) };
  }

  // Versions first: the comparison page shows their captures.
  if (!skipCapture) {
    for (const direction of receipt.directions) {
      const html = resolveInside(root, direction.html.path, `direction ${direction.id} html`, { scope: "direction board" });
      if (!fs.existsSync(html)) fail("direction board", `${direction.html.path} does not exist. Fix: build version ${direction.id} as that page`, { code: "ARTIFACT_MISSING" });
      capture(html, path.join(root, path.dirname(direction.screenshot.path)), viewport.width, viewport.height);
      captured.push(direction.screenshot.path);
    }
  }
  fs.writeFileSync(path.join(dir, "thumbs.html"), boardHtml(root, receipt));
  written.push(`${PREVIEWS}/thumbs.html`);
  if (!skipCapture) {
    const { width, height } = boardLayout(viewport);
    capture(path.join(dir, "thumbs.html"), path.join(dir, "thumbs"), width, height);
    captured.push(`${PREVIEWS}/thumbs/screenshot.png`);
  }
  fs.writeFileSync(path.join(dir, "index.html"), indexHtml(root, receipt));
  written.push(`${PREVIEWS}/index.html`);

  bind(root, receipt.comparison.brief);
  bind(root, receipt.comparison.index);
  if (fixture) {
    const file = resolveInside(root, fixture, "--fixture", { scope: "direction board" });
    if (!fs.existsSync(file)) fail("direction board", `--fixture ${fixture} does not exist`, { code: "ARTIFACT_MISSING" });
    receipt.comparison.contentFixtureSha256 = sha256(fs.readFileSync(file));
  }
  for (const card of receipt.cards) bind(root, card.source?.board);
  bind(root, receipt.thumbs.html);
  bind(root, receipt.thumbs.png);
  for (const direction of receipt.directions) { bind(root, direction.html); bind(root, direction.screenshot); }
  fs.writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`);
  return { written, captured, receipt: path.relative(root, receiptPath).split(path.sep).join("/") };
}

module.exports = { buildDirectionBoard, boardHtml, boardLayout, cardScreen, indexHtml };
