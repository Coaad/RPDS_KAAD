"""
RPDS – API Middleware
CORS + Request/Response logging.
"""
from __future__ import annotations
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
import time

from logging_config import get_logger

logger = get_logger(__name__)


# Chrome extension origins are scheme+id, e.g. chrome-extension://abc123…
# We also allow all origins in dev via "*"; tighten in production.
_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    # Chrome extension popup and content scripts
    "chrome-extension://*",
]


def register_middleware(app: FastAPI) -> None:
    # CORS – allow frontend dev server, extension origin, and production origin
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],          # tighten to _ALLOWED_ORIGINS in prod
        allow_origin_regex=r"chrome-extension://.*",
        allow_credentials=False,      # credentials don't mix with wildcard
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-RDPS-Source", "X-Request-ID"],
    )
    app.add_middleware(RequestLogMiddleware)


class RequestLogMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        t = time.monotonic()
        response = await call_next(request)
        elapsed = round((time.monotonic() - t) * 1000, 2)
        logger.info(
            "http_request",
            method=request.method,
            path=request.url.path,
            status=response.status_code,
            elapsed_ms=elapsed,
        )
        return response
