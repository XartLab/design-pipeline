#!/usr/bin/env node

// 修复组：工具的使用者是代理，所以量的是代理拿到技能后能不能修好一个具体问题。
// 每个案例给一页有已知缺陷的页面和一句用户抱怨（不点名命令、不说怎么修），代理改完后用量出来的检查打分：
// 目标检查是否通过、其他检查有没有改坏、改了多少行、花了多少 token、有没有走到对应命令。
// 用法：node evals/ablation/repair.mjs --client claude|codex|omp [--variants bare,full] [--runs N] [--cases a,b]
//       [--out <结果目录>] [--work-root <目录>] [--timeout 秒] [--command '<JSON 数组>'] [--keep-workdir]

import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { CLIENTS, globalInstalls, prepare, runAgent, toolText } from "./lib.mjs";
import { buildVariants, REPO } from "./variants.mjs";

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
export const CASES = join(HERE, "repair");
const FONT = join(REPO, "skill/tools/art-motion/fonts/Inter-var.woff");
export const VARIANTS = ["bare", "full"];
export const HEADER = ["client", "variant", "case", "command", "run", "status", "fixed", "targets", "regressions", "changedLines", "tokens", "routed", "commandRead", "exit", "seconds", "workdir"];

const AGENTS = (name) => `# ${name}\n\n- 没有人会回答问题：需要拍板的地方自己定，在最后的回复里用一句话说定了什么，然后把事情做完。\n- 只改修这个问题需要改的文件，不新建页面。\n`;

export const cases = () => readdirSync(CASES).filter((name) => existsSync(join(CASES, name, "case.json"))).sort();
export const loadCase = (name) => ({ name, dir: join(CASES, name), ...JSON.parse(readFileSync(join(CASES, name, "case.json"), "utf8")), prompt: readFileSync(join(CASES, name, "prompt.md"), "utf8").trim() });

function browserTools() {
	const { resolveBrowser } = require(join(REPO, "skill/scripts/browser-locate.cjs"));
	return { chrome: resolveBrowser(), puppeteerModule: require.resolve("puppeteer-core", { paths: [REPO] }) };
}

/** 页面审计：把页面复制到临时目录，写上案例的探针，在浏览器里量。返回每个检查码的状态和全部失败项。 */
async function auditPage(dir, spec, tools) {
	const { SCHEMA, validateProbeFile, evaluateProbeFile } = require(join(REPO, "skill/scripts/interaction-core.cjs"));
	const { captureInteraction } = require(join(REPO, "skill/scripts/interaction-capture-core.cjs"));
	const stage = mkdtempSync(join(tmpdir(), "repair-measure-"));
	try {
		cpSync(dir, stage, { recursive: true, filter: (path) => !/[\\/](\.claude|\.agents)([\\/]|$)/.test(path) });
		const probe = { id: "repair", kind: "audit", viewports: [{ width: 1280, height: 800 }, { width: 390, height: 844 }], ...spec.probe };
		const doc = validateProbeFile({ schema: SCHEMA, id: "repair", url: spec.files[0], probes: [probe] });
		writeFileSync(join(stage, "interaction.json"), JSON.stringify(doc));
		const recorded = await captureInteraction(join(stage, "interaction.json"), { doc, ...tools });
		const row = evaluateProbeFile(doc, recorded, { project: stage }).probes[0];
		const status = {};
		for (const entry of row.coverage) for (const check of entry.checks) status[check.code] = status[check.code] === "failed" || check.status === "failed" ? "failed" : check.status;
		const failures = row.findings.filter((finding) => finding.severity === "error").map((finding) => `${finding.code} ${finding.selector ?? ""}`.trim());
		return { status, failures };
	} finally {
		rmSync(stage, { recursive: true, force: true });
	}
}

async function shiftPage(dir, spec, tools) {
	const { measure } = require(join(REPO, "skill/scripts/capture-shift.cjs"));
	const result = await measure({ url: join(dir, spec.files[0]), widths: [390, 1280], network: "slow-4g", maxCls: spec.shift.maxCls, maxLcp: null, chrome: tools.chrome, puppeteer: tools.puppeteerModule });
	return { status: { "shift.cls": result.status === "passed" ? "passed" : "failed" }, failures: result.widths.flatMap((w) => w.shifts.map((s) => `shift.cls ${w.width} ${s.cause.code}`)) };
}

export const measureCase = (dir, spec, tools) => (spec.shift ? shiftPage(dir, spec, tools) : auditPage(dir, spec, tools));

/** 改动行数：两份文件逐行比，不在对方里的行数之和（多重集，不求最小编辑距离）。 */
export function changedLines(before, after) {
	const count = (lines) => lines.reduce((map, line) => map.set(line, (map.get(line) ?? 0) + 1), new Map());
	const a = count(before.split("\n")), b = count(after.split("\n"));
	let diff = 0;
	for (const [line, n] of a) diff += Math.max(0, n - (b.get(line) ?? 0));
	for (const [line, n] of b) diff += Math.max(0, n - (a.get(line) ?? 0));
	return diff;
}

/** stream-json 末尾 result 事件里的用量；其他客户端没有就是空。 */
export function tokensUsed(stdout) {
	for (const line of stdout.trim().split("\n").reverse()) {
		try {
			const event = JSON.parse(line);
			const usage = event?.type === "result" ? event.usage : null;
			if (usage) return (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.output_tokens ?? 0);
		} catch {}
	}
	return "";
}

/** 有没有走到命令：跑过 `route --commands`，或读过这个命令的说明。 */
export function routing(stdout, stderr, command) {
	const text = toolText(stdout, stderr);
	return { routed: /route\b[^\n]*--commands/.test(text), commandRead: text.includes(`commands/${command}.md`) || text.includes(`/design-pipeline:${command}`) };
}

/** 一次运行的打分。fixed：每个目标检查都通过；regressions：基线没有、修完多出来的失败项数。 */
export function score(spec, baseline, after, before, edited) {
	const fixed = spec.targets.every((code) => after.status[code] === "passed");
	const known = new Set(baseline.failures);
	return { fixed, targets: spec.targets.map((code) => `${code}=${after.status[code] ?? "missing"}`).join(" "), regressions: after.failures.filter((item) => !known.has(item) && !spec.targets.some((code) => item.startsWith(code))).length, changedLines: changedLines(before, edited) };
}

async function main() {
	const { values } = parseArgs({ options: { client: { type: "string" }, command: { type: "string" }, variants: { type: "string" }, runs: { type: "string", default: "1" }, cases: { type: "string" }, out: { type: "string" }, "work-root": { type: "string" }, timeout: { type: "string", default: "900" }, "keep-workdir": { type: "boolean", default: false }, "allow-global-skill": { type: "boolean", default: false } } });
	const client = CLIENTS[values.client];
	if (!client) throw new Error(`--client 要是 ${Object.keys(CLIENTS).join("、")} 之一`);
	const command = values.command ? JSON.parse(values.command) : client.command;
	const variants = values.variants ? values.variants.split(",") : VARIANTS;
	for (const variant of variants) if (!VARIANTS.includes(variant)) throw new Error(`修复组的变体是 ${VARIANTS.join("、")}`);
	const names = values.cases ? values.cases.split(",") : cases();
	const runs = Number(values.runs);
	if (!Number.isInteger(runs) || runs < 1) throw new Error("--runs 要是正整数");
	const installs = globalInstalls();
	if (installs.length && !values["allow-global-skill"]) throw new Error(`用户级装了 design-pipeline，bare 也会读到：${installs.join("、")}。先挪开，或加 --allow-global-skill`);
	const out = resolve(values.out ?? join(REPO, ".design-pipeline", "repair", new Date().toISOString().replace(/[:.]/g, "-")));
	const workRoot = resolve(values["work-root"] ?? join(tmpdir(), "dp-repair"));
	mkdirSync(out, { recursive: true });
	const trees = Object.fromEntries(buildVariants(variants, join(out, "skills")).map((report) => [report.variant, report.tree]));
	const tsv = join(out, "repair.tsv");
	if (!existsSync(tsv)) writeFileSync(tsv, `${HEADER.join("\t")}\n`);
	else if (readFileSync(tsv, "utf8").split("\n")[0] !== HEADER.join("\t")) throw new Error(`${tsv} 的列和现在的不一样，换一个 --out`);
	const tools = browserTools();
	const baselines = {};
	for (const name of names) {
		const spec = loadCase(name);
		const stage = mkdtempSync(join(tmpdir(), "repair-baseline-"));
		cpSync(join(spec.dir, "repo"), stage, { recursive: true });
		cpSync(FONT, join(stage, "Inter-var.woff"));
		baselines[name] = await measureCase(stage, spec, tools);
		rmSync(stage, { recursive: true, force: true });
		if (spec.targets.every((code) => baselines[name].status[code] === "passed")) throw new Error(`${name} 的原页面已经通过目标检查，案例无效`);
	}
	for (let run = 1; run <= runs; run += 1) {
		for (const name of names) {
			// 变体交替跑，同一案例的各变体挨着，减少时段差异
			for (const variant of run % 2 ? variants : [...variants].reverse()) {
				const spec = loadCase(name);
				const started = Date.now();
				const { workdir } = prepare({ base: workRoot, scenarioDir: spec.dir, name, agents: AGENTS(name), skillTree: trees[variant], skillDirs: client.skillDirs });
				cpSync(FONT, join(workdir, "Inter-var.woff"));
				const before = readFileSync(join(spec.dir, "repo", spec.files[0]), "utf8");
				let cells;
				try {
					const result = await runAgent(command, workdir, spec.prompt, Number(values.timeout));
					writeFileSync(join(out, `${name}.${variant}.${run}.log`), `${result.stdout}\n--- stderr ---\n${result.stderr}`);
					const edited = existsSync(join(workdir, spec.files[0])) ? readFileSync(join(workdir, spec.files[0]), "utf8") : "";
					const after = edited ? await measureCase(workdir, spec, tools) : { status: {}, failures: [] };
					const graded = score(spec, baselines[name], after, before, edited);
					const seen = routing(result.stdout, result.stderr, spec.command);
					cells = [result.timedOut ? "timeout" : "ok", graded.fixed ? 1 : 0, graded.targets, graded.regressions, graded.changedLines, tokensUsed(result.stdout), seen.routed ? 1 : 0, seen.commandRead ? 1 : 0, result.exit, Math.round((Date.now() - started) / 1000)];
				} catch (error) {
					cells = ["error", 0, String(error.message ?? error).replace(/\s+/g, " "), "", "", "", "", "", "", Math.round((Date.now() - started) / 1000)];
				}
				appendFileSync(tsv, `${[values.client, variant, name, spec.command, run, ...cells, values["keep-workdir"] ? relative(workRoot, workdir) : ""].join("\t")}\n`);
				if (!values["keep-workdir"]) rmSync(workdir, { recursive: true, force: true });
				console.log(`${name} ${variant} #${run}: ${cells[0]} fixed=${cells[1]} ${cells[2]}`);
			}
		}
	}
	console.log(summary(readFileSync(tsv, "utf8")));
}

/** 每个案例×变体：修好率、平均新增失败、改动行数中位数、token 中位数、走到命令的比例。 */
export function summary(text) {
	const [head, ...rows] = text.trim().split("\n").map((line) => line.split("\t"));
	const at = (row, key) => row[head.indexOf(key)];
	const groups = new Map();
	for (const row of rows) {
		const key = `${at(row, "case")}\t${at(row, "variant")}`;
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(row);
	}
	const median = (list) => { const s = list.filter((v) => v !== "" && Number.isFinite(Number(v))).map(Number).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : "-"; };
	const mean = (list) => (list.length ? (list.reduce((sum, v) => sum + Number(v || 0), 0) / list.length).toFixed(2) : "-");
	const lines = ["case\tvariant\tn\tfixRate\tregressions\tchangedLines\ttokens\trouted\tcommandRead"];
	for (const [key, list] of [...groups].sort()) lines.push([key, list.length, mean(list.map((r) => at(r, "fixed"))), mean(list.map((r) => at(r, "regressions"))), median(list.map((r) => at(r, "changedLines"))), median(list.map((r) => at(r, "tokens"))), mean(list.map((r) => at(r, "routed"))), mean(list.map((r) => at(r, "commandRead")))].join("\t"));
	return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
