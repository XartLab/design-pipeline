"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const tool = path.join(__dirname, "../skill/tools/export-presets/export-presets.cjs");
const { PRESETS, plan, moovFirst, check } = require(tool);

const box = (type, size = 8) => { const b = Buffer.alloc(size); b.writeUInt32BE(size, 0); b.write(type, 4, "latin1"); return b; };

test("each preset fixes the frame, the rate and an encoding every player reads", () => {
  assert.deepEqual(Object.keys(PRESETS), ["landscape-16x9", "square-1x1", "vertical-9x16", "pr-inline"]);
  for (const [name, p] of Object.entries(PRESETS)) {
    const made = plan(name, { input: "in.mov", output: "out.mp4" });
    assert.deepEqual(made.expect, { width: p.width, height: p.height, fps: p.fps, codec: "h264", pixFmt: "yuv420p", moovFirst: true }, name);
    const filter = made.args[made.args.indexOf("-vf") + 1];
    assert.match(filter, new RegExp(`^scale=${p.width}:${p.height}:force_original_aspect_ratio=decrease`), "fit inside, never crop");
    assert.match(filter, /fps=60,format=yuv420p$/);
    for (const flag of ["libx264", "+faststart", "veryfast"]) assert.ok(made.args.includes(flag), `${name}: ${flag}`);
  }
  assert.equal(plan("landscape-16x9", { input: "a", output: "b", pad: "#ffffff" }).args.join(" ").includes("color=0xffffff"), true);
});

test("an unknown preset, a missing path or a malformed pad gives no plan", () => {
  for (const [name, opts] of [["4k", { input: "a", output: "b" }], ["square-1x1", { output: "b" }], ["square-1x1", { input: "a" }], ["square-1x1", { input: "a", output: "b", pad: "black" }]]) assert.equal(plan(name, opts), null);
});

test("moov before mdat is read from the top-level boxes", () => {
  assert.equal(moovFirst(Buffer.concat([box("ftyp", 16), box("moov"), box("mdat")])), true);
  assert.equal(moovFirst(Buffer.concat([box("ftyp", 16), box("mdat"), box("moov")])), false);
  assert.equal(moovFirst(Buffer.from("not a video")), null);
});

test("check names each field that differs from the preset", () => {
  const ok = { width: 1080, height: 1920, codec_name: "h264", pix_fmt: "yuv420p", avg_frame_rate: "60/1" };
  assert.equal(check("vertical-9x16", ok, true).pass, true);
  const bad = check("vertical-9x16", { ...ok, width: 1920, height: 1080, pix_fmt: "yuv444p", avg_frame_rate: "30000/1001" }, false);
  assert.deepEqual(bad.findings.map((f) => f.field), ["width", "height", "fps", "pixFmt", "moovFirst"]);
});

const ffmpeg = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("ffprobe", ["-version"]).status === 0;
test("a real 4:3 clip exported to each preset matches it, measured by ffprobe", { skip: ffmpeg ? false : "ffmpeg and ffprobe are not installed" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "export-presets-"));
  const input = path.join(dir, "in.mp4");
  assert.equal(spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "testsrc=size=640x480:rate=30:duration=1", "-pix_fmt", "yuv444p", "-c:v", "libx264", "-preset", "ultrafast", input]).status, 0);
  for (const name of Object.keys(PRESETS)) {
    const output = path.join(dir, `${name}.mp4`);
    const run = spawnSync(process.execPath, [tool, "--preset", name, "--input", input, "--output", output], { encoding: "utf8" });
    assert.equal(run.status, 0, `${name}: ${run.stdout}${run.stderr}`);
    const out = JSON.parse(run.stdout);
    assert.equal(out.pass, true);
    assert.equal(out.actual.moovFirst, true);
  }
  fs.rmSync(dir, { recursive: true, force: true });
});
