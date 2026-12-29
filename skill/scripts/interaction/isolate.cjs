"use strict";

// Only reviewed local adapters. Process/data isolation is not a sandbox for untrusted code.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");

async function withChild(spec, env, database, visit) {
  const child = spawn(spec.command, spec.args, {
    cwd: env.HOME, env: { ...spec.env, ...env }, shell: false, stdio: ["ignore", "pipe", "pipe"],
  });
  const closed = new Promise(resolve => child.once("close", resolve));
  let timer, tail = "";
  child.stderr.on("data", chunk => { tail = (tail + chunk).slice(-1500); });
  const lines = createInterface({ input: child.stdout });
  try {
    const port = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("readiness timeout")), 30000);
      child.once("error", reject);
      child.once("close", () => reject(Error("exited before ready: " + tail)));
      lines.on("line", line => {
        const match = /^DP_READY (\d{1,5})$/.exec(line);
        if (match) resolve(Number(match[1]));
      });
    });
    clearTimeout(timer);
    if (port > 65535 || (port === 0) !== database) throw Error("invalid readiness port");
    const result = await visit(child.pid, port);
    if (child.exitCode !== null || child.signalCode !== null) throw Error("unexpected exit: " + tail);
    return result;
  } finally {
    clearTimeout(timer);
    lines.close();
    child.kill("SIGKILL");
    await closed;
  }
}

async function isolate(project, adapter, { trace = false, index } = {}) {
  const root = fs.realpathSync(project);
  const { prepare, check, observe } = require(fs.realpathSync(adapter));
  if (index && !observe) throw Error("adapter has no reviewed observation profile");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "dp-isolate-"));
  const phases = [];
  let phase = "prepare";
  try {
    const base = { HOME: work, TMPDIR: work, TEMP: work, TMP: work, PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot };
    if (index) {
      phase = "observe";
      const { generate } = require("./observe.cjs");
      const replay = require("./replay.cjs");
      const { intervene } = require("./ports.cjs");
      const observed = await observe({ root, work, env: base, index, generate, withChild, replay, intervene });
      const incomplete = observed?.status === "incomplete";
      const rows = incomplete ? observed.isolation : observed;
      if (incomplete) {
        const missing = observed.incompleteSuites;
        const label = v => typeof v === "string" && v.trim() && v.length <= 2000;
        if (Object.keys(observed).length !== 3 || !Array.isArray(rows) ||
            !Array.isArray(missing) || !missing.length || missing.length > 64 ||
            missing.some(m => !label(m?.file) || !label(m.reason) || Object.keys(m).length !== 2 ||
              rows.some(row => row.file === m.file)) ||
            new Set(missing.map(m => m.file)).size !== missing.length)
          throw Error("invalid incomplete suite report");
      }
      // A reviewed profile can stop at discovery. Keep this separate from executed
      // suites and never infer it from an exception, empty array or failed control.
      if (!Array.isArray(rows) && rows?.status === "unsupported" &&
          Object.keys(rows).length === 3 && typeof rows.reason === "string" && rows.reason.trim() &&
          rows.counts && typeof rows.counts === "object" && !Array.isArray(rows.counts) &&
          Object.keys(rows.counts).length && Object.entries(rows.counts).every(([key, value]) =>
            key === "truncated" ? typeof value === "boolean" : Number.isSafeInteger(value) && value >= 0))
        return { status: rows.status, reason: rows.reason, counts: rows.counts };
      if (!Array.isArray(rows) || (!rows.length && !incomplete) ||
          rows.some(row => !row.generator?.negative?.rejected || !row.traces?.length))
        throw Error("missing validated observations");
      return observed;
    }
    const { server, database, native } = await prepare({ root, work, trace });
    // Prefer projects' own test lifecycles where they own the fault injection and assertions.
    if (native) {
      phase = "native";
      const observations = await native({ env: base });
      if (!Array.isArray(observations) || !observations.length) throw Error("missing native observations");
      return observations;
    }
    for (phase of ["seed", "restart", "repeat", "reset"]) {
      const data = path.join(work, phase === "reset" ? "empty" : "data");
      if (phase === "seed" || phase === "reset") fs.mkdirSync(data);
      const env = { ...base, DATA_DIR: data, DP_PHASE: phase };
      await withChild(server, env, false, async (pid, port) => {
        const origin = "http://127.0.0.1:" + port;
        const requests = [];
        async function request(route, expected = 200, method = "GET") {
          const url = new URL(route, origin);
          if (url.origin !== origin) throw Error("external URL");
          const response = await fetch(url, { method, redirect: "error", signal: AbortSignal.timeout(5000) });
          requests.push([method, route, response.status]);
          if (response.status !== expected) throw Error(method + " " + route + " returned " + response.status);
          return response.status === 304 || response.status === 204 ? null : response.json();
        }
        const row = { phase, pid, requests };
        if (phase === "seed" && database) {
          await withChild(database.hold, env, true, dbPid => { row.writerPid = dbPid; });
          row.database = await database.reopen({ env });
          if (!row.database) throw Error("missing database recovery evidence");
        }
        row.state = await check({ phase, data, request, previous: phases.at(-1)?.state });
        if (!requests.length || !row.state || !Object.keys(row.state).length) throw Error("missing observations");
        phases.push(row);
      });
    }
    return phases;
  } catch (error) {
    throw Error(phase + ": " + error.message, { cause: error });
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

module.exports = { isolate };
