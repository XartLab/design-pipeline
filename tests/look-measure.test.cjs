"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { after, test } = require("node:test");
const { compareLooks, labToHex, measureLook, srgbToLab } = require("../skill/scripts/look-core.cjs");

const ff = spawnSync("ffmpeg", ["-version"], { encoding: "utf8", windowsHide: true });
const unavailable = ff.error || ff.status !== 0 ? "ffmpeg is required" : false;
const cli = path.join(__dirname, "../skill/scripts/designer-pipeline.cjs");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "look-"));
after(() => fs.rmSync(root, { recursive: true, force: true }));

function make(name, args) {
  const file = path.join(root, name);
  const result = spawnSync("ffmpeg", ["-v", "error", "-y", ...args, file], { encoding: "utf8", windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  return file;
}

test("Lab conversion round-trips sRGB and places white, black and red where CIELAB has them", () => {
  const white = srgbToLab(255, 255, 255);
  assert.ok(Math.abs(white[0] - 100) < 0.5 && Math.abs(white[1]) < 0.5 && Math.abs(white[2]) < 0.5);
  assert.ok(Math.abs(srgbToLab(0, 0, 0)[0]) < 0.01);
  const red = srgbToLab(255, 0, 0);
  assert.ok(Math.abs(red[0] - 53.2) < 0.5 && red[1] > 75);
  assert.equal(labToHex(srgbToLab(18, 120, 200)), "#1278c8");
});

test("a picture measures its key, contrast, chroma, warmth and palette", { skip: unavailable }, () => {
  const amber = make("amber.png", ["-f", "lavfi", "-i", "color=c=0xd08a30:s=320x180", "-frames:v", "1"]);
  const look = measureLook(amber);
  assert.equal(look.frames, 1);
  assert.ok(look.warmth > 30, `warmth ${look.warmth}`);
  assert.ok(look.contrast < 2);
  assert.equal(look.colourfulShare, 1);
  assert.equal(look.palette[0].hex.length, 7);
  const grey = measureLook(make("grey.png", ["-f", "lavfi", "-i", "color=c=0x808080:s=320x180", "-frames:v", "1"]));
  assert.ok(grey.chroma < 1 && grey.colourfulShare === 0);
});

test("compare is close for the same clip and warns where a graded render departs", { skip: unavailable }, () => {
  const reference = make("reference.mp4", ["-f", "lavfi", "-i", "testsrc2=s=320x180:d=3", "-pix_fmt", "yuv420p"]);
  assert.equal(compareLooks(reference, reference).status, "close");
  const graded = make("graded.mp4", ["-i", reference, "-vf", "eq=brightness=-0.22:saturation=0.45", "-pix_fmt", "yuv420p"]);
  const result = compareLooks(reference, graded);
  const codes = result.findings.map((finding) => finding.code);
  assert.ok(codes.includes("look-key-off"), JSON.stringify(result.delta));
  assert.ok(codes.includes("look-chroma-off"));
  assert.ok(result.delta.key < 0);
  assert.ok(result.palette.every((match) => typeof match.deltaE === "number"));
});

test("look CLI measures and compares inside --root", { skip: unavailable }, () => {
  make("a.png", ["-f", "lavfi", "-i", "color=c=0x2050c0:s=160x90", "-frames:v", "1"]);
  make("b.png", ["-f", "lavfi", "-i", "color=c=0xc05020:s=160x90", "-frames:v", "1"]);
  const measured = spawnSync(process.execPath, [cli, "look", "measure", "--root", root, "--input", "a.png", "--json"], { encoding: "utf8", windowsHide: true });
  assert.equal(measured.status, 0, measured.stderr);
  assert.equal(JSON.parse(measured.stdout).status, "measured");
  const compared = spawnSync(process.execPath, [cli, "look", "compare", "--root", root, "--reference", "a.png", "--input", "b.png", "--json"], { encoding: "utf8", windowsHide: true });
  const result = JSON.parse(compared.stdout);
  assert.equal(result.status, "differs");
  assert.ok(result.findings.some((finding) => finding.code === "look-warmth-off"));
});
