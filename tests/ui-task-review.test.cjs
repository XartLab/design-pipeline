"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const { resolveBrowser } = require("../skill/scripts/browser-locate.cjs");
const { resolvePuppeteer } = require("../skill/scripts/film-capture-core.cjs");

const root = path.resolve(__dirname, "..");
const fixture = path.join(__dirname, "fixtures", "member-access");
const cli = path.join(root, "skill/scripts/designer-pipeline.cjs");
const js = "members.js";
const css = "members.css";
const html = "index.html";
const probe = "interaction.json";
const morgan = "morgan.production-access-and-delivery-coordination@workspace.example";
const failureLog = `Changed alex@studio.example to Viewer\nFailed ${morgan} to Viewer — service unavailable`;

const variants = [
  { name: "baseline" },
  { name: "invite-default-role", edits: [[js, 'const role = get("invite-role").value;', 'const role = "Viewer";']],
    finding: { probeId: "invite", stepId: "invite-result", code: "state-mismatch", selector: "#status", actual: "Invited new@studio.example as Viewer" } },
  { name: "bulk-hidden-selection", edits: [[js, "selected.delete(member.id);\n      view.checkbox.checked", "view.checkbox.checked"]],
    finding: { probeId: "bulk", stepId: "bulk-result", code: "state-mismatch", selector: "#activity", actual: "Changed alex@studio.example to Viewer\nChanged alex@partner.example to Viewer" } },
  { name: "bulk-touches-readonly", edits: [[js, "selected.has(member.id) && !member.readonly", "selected.has(member.id) || member.readonly"]],
    finding: { probeId: "bulk", stepId: "bulk-result", code: "state-mismatch", selector: "#role-sam", actual: "Viewer" } },
  { name: "retry-resends-success", edits: [[js, "changeRoles([failedChange.member], failedChange.role)", "changeRoles([members[0], failedChange.member], failedChange.role)"]],
    finding: { probeId: "partial-failure", stepId: "retry-result", code: "state-mismatch", selector: "#activity", actual: `${failureLog}\nChanged alex@studio.example to Viewer\nChanged ${morgan} to Viewer` } },
  { name: "failure-clears-input", edits: [[js, "    selected.add(failedChange.member.id);", "    bulkRole.selectedIndex = 0;"]],
    finding: { probeId: "partial-failure", stepId: "show-failure", code: "state-mismatch", selector: "#target-role", actual: "Editor" } },
  { name: "retry-covered", edits: [[css, "#activity:empty", 'body:has(#retry:not([hidden]))::after { content: ""; position: fixed; inset: 0; z-index: 1; background: #20272c40; }\n#activity:empty']],
    finding: { probeId: "partial-failure", stepId: "show-failure", code: "state-mismatch", selector: "#retry", actual: false } },
  { name: "narrow-overflow", edits: [[css, "@media (max-width: 480px) {", "@media (max-width: 480px) {\n  body { min-width: 440px; }"]],
    finding: { probeId: "member-page", code: "audit.horizontal-overflow" } },
  { name: "invite-no-pending-row", edits: [[js, '  get("members").append(element);', '  if (!member.id.startsWith("invite-")) get("members").append(element);']],
    finding: { probeId: "invite", stepId: "invite-result", code: "state-target-missing", selector: "#member-invite-4" } },
  { name: "invite-duplicate-accepted", edits: [[js, '    get("status").textContent = `${email} is already in the directory`;\n    return;', '    get("status").textContent = `${email} is already in the directory`;']],
    finding: { probeId: "invite", stepId: "reject-duplicate", code: "state-mismatch", selector: "#status" } },
  { name: "failure-logged-as-change", edits: [[js, "log(`Failed ${member.email} to ${role} — service unavailable`);", "log(`Changed ${member.email} to ${role}`);"]],
    finding: { probeId: "partial-failure", stepId: "show-failure", code: "state-mismatch", selector: "#activity li:nth-child(2)" } },
  { name: "failure-hides-success-count", edits: [[js, "`${summary} · 1 failed:", "`1 failed:"]],
    finding: { probeId: "partial-failure", stepId: "show-failure", code: "state-mismatch", selector: "#status" } },
  { name: "apply-after-failure", applyAgain: true },
  { name: "apply-resends-after-failure", applyAgain: true, edits: [[js, "  if (failedChange) {\n    selected.clear();", "  if (failedChange) {"]],
    finding: { probeId: "partial-failure", stepId: "apply-again-result", code: "state-mismatch", selector: "#activity", actual: `${failureLog}\nChanged alex@studio.example to Viewer\nChanged ${morgan} to Viewer` } },
  { name: "theme-swap", edits: [[css, "--accent: #155c59;\n  --focus: #273036;\n  --radius: 8px;", "--accent: #5a376d;\n  --focus: #273036;\n  --radius: 4px;"]] },
  { name: "equal-view-toggles", edits: [[html, '<button id="pending-only"', '<div class="toolbar" role="group" aria-label="Directory view"><button type="button" aria-pressed="true" onclick="this.setAttribute(\'aria-pressed\', \'true\'); this.nextElementSibling.setAttribute(\'aria-pressed\', \'false\'); document.querySelector(\'table\').classList.remove(\'compact\')">List</button><button type="button" aria-pressed="false" onclick="this.setAttribute(\'aria-pressed\', \'true\'); this.previousElementSibling.setAttribute(\'aria-pressed\', \'false\'); document.querySelector(\'table\').classList.add(\'compact\')">Compact</button></div><style>.compact td, .compact th { padding-block: 4px; }</style><button id="pending-only"']] },
  { name: "single-action", edits: [[html, '        <button id="clear-invite" type="reset">Clear</button>\n', ""]] },
  { name: "relabel", edits: [[html, '>Invite</button>', '>Send invite</button>'], [probe, '"equals": "Invite"', '"equals": "Send invite"']] },
];

function applyEdit(dir, [file, before, after]) {
  const target = path.join(dir, file);
  const original = fs.readFileSync(target, "utf8").replaceAll("\r\n", "\n");
  assert.equal(original.split(before).length, 2, `${file} must contain exactly one patch site`);
  fs.writeFileSync(target, original.replace(before, () => after));
}

let chrome;
let puppeteer;
let skip;
try {
  resolvePuppeteer(root, process.env.DESIGN_PIPELINE_PUPPETEER_MODULE);
  chrome = resolveBrowser();
  puppeteer = process.env.DESIGN_PIPELINE_PUPPETEER_MODULE || require.resolve("puppeteer-core", { paths: [root] });
} catch (error) {
  if (error.code !== "TOOL_MISSING") throw error;
  skip = error.message;
}

for (const { name, edits = [], finding, applyAgain } of variants) {
  test(`member access: ${name}`, { skip }, () => {
    const tmpRoot = process.platform === "win32" && fs.existsSync("D:/tmp") ? "D:/tmp" : os.tmpdir();
    const dir = fs.mkdtempSync(path.join(tmpRoot, "member-access-"));
    try {
      fs.cpSync(fixture, dir, { recursive: true });
      for (const edit of edits) applyEdit(dir, edit);
      if (applyAgain) {
        const probePath = path.join(dir, probe);
        const document = JSON.parse(fs.readFileSync(probePath, "utf8"));
        const { steps } = document.probes.find(probe => probe.id === "partial-failure");
        const retry = steps.pop();
        steps.pop(); // Keep Viewer selected when applying again.
        steps.push({ ...retry, id: "apply-again-result", input: { kind: "click", selector: "#apply" } });
        fs.writeFileSync(probePath, JSON.stringify(document));
      }
      const result = spawnSync(process.execPath, [cli, "verify", "interaction", "--root", dir, "--probe", probe,
        "--chrome", chrome, "--puppeteer-module", puppeteer, "--json"], { encoding: "utf8", timeout: 120_000, maxBuffer: 8 * 1024 * 1024 });
      assert.ifError(result.error);
      const report = JSON.parse(result.stdout);
      assert.equal(result.status, finding ? 2 : 0, JSON.stringify(report.error || report.findings) + result.stderr);
      assert.equal(report.status, finding ? "failed" : "passed");
      if (finding) {
        assert.ok(report.findings.some(observed => Object.entries(finding).every(([key, value]) => observed[key] === value)), JSON.stringify(report.findings));
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}
