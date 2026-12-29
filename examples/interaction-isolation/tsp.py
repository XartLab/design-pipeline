"""Mount only upstream test routers. No production lifespan, scheduler or workers."""
import json
import os
from pathlib import Path
import re
import runpy
import socket
import sqlite3
import sys
import time

data = Path(os.environ["DATA_DIR"])
mode = sys.argv[1]
if mode in ("hold", "reopen"):
    db = data / "research/engine/jobs.sqlite3"
    con = sqlite3.connect(db.as_uri() + "?mode=rw", uri=True)
    assert con.execute("pragma journal_mode").fetchone() == ("wal",)
    assert con.execute("select count(*) from jobs").fetchone() == (2,)
    con.execute("begin immediate")
    if mode == "hold":
        assert con.execute("delete from jobs").rowcount == 2
        print("DP_READY 0", flush=True)
        time.sleep(60)
        sys.exit(1)
    assert con.execute("pragma integrity_check").fetchall() == [("ok",)]
    con.rollback()
    print(json.dumps(dict(pid=os.getpid(), integrity="ok", committed=2, rolledBackDeletes=2)))
    sys.exit()

import uvicorn
from app.config import settings

if settings.data_dir.resolve() != data.resolve():
    raise RuntimeError("DATA_DIR ignored")
from app.api import engine_jobs, pipeline
from app.services.engine_jobs.manager import EngineJobManager
from fastapi.responses import Response

tests = Path(sys.argv[2]) / "tests"
alerts = runpy.run_path(str(tests / "test_alerts_query_bounds.py"))
app = alerts["_client"](data).app
app.include_router(pipeline.router)
app.include_router(engine_jobs.router)
manager = EngineJobManager(data, autostart=False)
app.state.engine_job_manager = manager
if os.environ["DP_PHASE"] == "seed":
    alerts["_seed"](data)
    job, fresh = pipeline.job_store.create(timeout_s=60)
    assert fresh
    pipeline.job_store.start(job)
    plan = runpy.run_path(str(tests / "test_engine_job_store.py"))["plan"]
    for key in ("manual-1", "manual-2", "manual-2"):
        manager.store.create(plan(key=key))


@app.middleware("http")
async def limited(request, call_next):
    route = request.url.path
    if (request.method == "GET" and re.fullmatch(
        r"/api/(alerts|pipeline/jobs|engine-jobs(/[a-f0-9]{64})?)", route
    )) or (request.method == "DELETE" and re.fullmatch(r"/api/alerts/[0-9]+", route)):
        return await call_next(request)
    return Response(status_code=404)


class Server(uvicorn.Server):
    async def startup(self, sockets=None):
        await super().startup(sockets=sockets)
        if self.started:
            print("DP_READY", sockets[0].getsockname()[1], flush=True)


sock = socket.socket()
sock.bind(("127.0.0.1", 0))
Server(uvicorn.Config(app, lifespan="off", log_level="error")).run(sockets=[sock])
