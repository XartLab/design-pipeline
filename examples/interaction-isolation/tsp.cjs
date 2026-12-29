"use strict";
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

exports.prepare = ({ root }) => {
  const cwd = path.join(root, "backend");
  const PYTHONPATH = execFileSync("uv", ["run", "--offline", "--no-sync", "--with", "pytest", "python",
    "-c", "import os,sys;print(os.pathsep.join(sys.path[1:]))"], { cwd, encoding: "utf8", timeout: 30000 }).trim();
  const command = path.join(cwd, ".venv/bin/python");
  const args = mode => ["-B", path.join(__dirname, "tsp.py"), mode, cwd];
  return {
    server: { command, args: args("serve"), env: { PYTHONPATH } },
    database: {
      hold: { command, args: args("hold") },
      reopen: ({ env }) => JSON.parse(execFileSync(command, args("reopen"), { env, cwd: env.HOME, timeout: 10000 })),
    },
  };
};

exports.check = async ({ request, phase, previous }) => {
  const a = "/api/alerts", j = "/api/engine-jobs";
  const pipeline = await request("/api/pipeline/jobs");
  const items = (await request(j)).items;
  if (phase === "reset") {
    assert.deepEqual(pipeline, { jobs: [], active_id: null });
    assert.deepEqual(items, []);
    assert.equal((await request(a)).total, 0);
    return { empty: true };
  }
  await request(a + "?days=0", 422);
  await request(a + "?limit=0", 422);
  if (phase === "seed") {
    const first = await request(a + "?limit=1");
    assert.equal(first.total, 3);
    assert.equal(first.alerts.length, 1);
    assert.equal(first.alerts[0].rule_id, "r0");
    const route = a + "/" + first.alerts[0].ts;
    await request(route, 200, "DELETE");
    await request(route, 404, "DELETE");
  }
  const alerts = (await request(a)).alerts;
  assert.deepEqual(alerts.map(x => x.rule_id), ["r1", "r2"]);
  assert.equal(pipeline.jobs.length, 1);
  const { id, status } = pipeline.jobs[0];
  assert.equal(status, phase === "seed" ? "running" : "failed");
  assert.equal(pipeline.active_id, phase === "seed" ? id : null);
  await request(j + "?limit=101", 422);
  assert.equal(items.length, 2);
  assert.notEqual(items[0].job_id, items[1].job_id);
  assert.ok(items[0].created_at >= items[1].created_at);
  assert.deepEqual((await request(j + "?limit=1")).items, items.slice(0, 1));
  for (const item of items) assert.deepEqual(await request(j + "/" + item.job_id), item);
  const state = { id, status, items, alerts };
  if (previous) assert.deepEqual(state, { ...previous, status: "failed" });
  return state;
};
