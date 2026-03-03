"""
RPDS – FastAPI Application Entry Point
Handles startup, shutdown, global exception handlers.
"""
from __future__ import annotations
import traceback

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

import config
from logging_config import setup_logging, get_logger
from connectivity import connectivity
from engines.whitelist_engine import whitelist_engine
from engines.blacklist_engine import blacklist_engine
from engines.cnn_engine import cnn_engine
from engines.tree_engine import tree_engine
from api.routes import router
from api.middleware import register_middleware

# ── Logging must be initialized first ────────────────────────────────────────
setup_logging()
logger = get_logger(__name__)

app = FastAPI(
    title="RPDS – KAAD Cyber Intelligence Core",
    description="Real-Time Phishing & Web Threat Detection System",
    version=config.MODEL_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── Middleware ────────────────────────────────────────────────────────────────
register_middleware(app)

# ── Routes ────────────────────────────────────────────────────────────────────
app.include_router(router, prefix="/api/v1")


# ── Startup ───────────────────────────────────────────────────────────────────
@app.on_event("startup")
async def on_startup() -> None:
    logger.info("rpds_startup", version=config.MODEL_VERSION, architect=config.ARCHITECT)

    # 1. Connectivity (async, caches result)
    await connectivity.initialize()

    # 2. Whitelist (sync, fast)
    whitelist_engine.load()

    # 3. CNN model (sync, loads once)
    cnn_engine.load()

    # 4. Tree model (sync, loads once)
    tree_engine.load()

    # 5. Blacklist (async, starts background refresh)
    await blacklist_engine.initialize()

    logger.info(
        "rpds_ready",
        cnn=cnn_engine._available,
        tree=tree_engine._available,
        blacklist=blacklist_engine._available,
        online=connectivity.is_online,
    )


# ── Shutdown ──────────────────────────────────────────────────────────────────
@app.on_event("shutdown")
async def on_shutdown() -> None:
    connectivity.shutdown()
    await blacklist_engine.shutdown()
    logger.info("rpds_shutdown")


# ── Global Exception Handlers ────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error(
        "unhandled_exception",
        path=request.url.path,
        error=str(exc),
        trace=traceback.format_exc(),
    )
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal server error",
            "detail": "An unexpected error occurred. Please try again.",
        },
    )


@app.exception_handler(404)
async def not_found_handler(request: Request, exc) -> JSONResponse:
    return JSONResponse(
        status_code=404,
        content={"error": "Endpoint not found", "path": request.url.path},
    )


# ── Root ──────────────────────────────────────────────────────────────────────
@app.get("/")
async def root():
    return {
        "system": config.ENGINE_NAME,
        "architect": config.ARCHITECT,
        "version": config.MODEL_VERSION,
        "docs": "/docs",
        "health": "/api/v1/health",
        "analyze": "/api/v1/analyze",
    }
