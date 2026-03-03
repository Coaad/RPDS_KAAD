"""
RPDS – API Routes
"""
from __future__ import annotations
import time
from typing import Any

from fastapi import APIRouter, HTTPException, Request

import config
from api.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    HealthResponse,
)
from connectivity import connectivity
from engines.cnn_engine import cnn_engine
from engines.tree_engine import tree_engine
from engines.blacklist_engine import blacklist_engine
from engines.whitelist_engine import whitelist_engine
from engines.orchestrator import KAADOrchestrator
from feature_extractor import extract_features
from url_validator import validate_and_normalize, ValidationError
from logging_config import get_logger

logger = get_logger(__name__)
router = APIRouter()

# Orchestrator is created once and reused for all requests
_orchestrator = KAADOrchestrator(
    whitelist_engine=whitelist_engine,
    blacklist_engine=blacklist_engine,
    cnn_engine=cnn_engine,
    tree_engine=tree_engine,
)


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_urls(request: AnalyzeRequest) -> AnalyzeResponse:
    """
    Analyze a batch of URLs for phishing/web threats.
    Max 10 URLs per call. Each URL max 2048 chars.
    """
    t_start = time.monotonic()
    results: list[dict] = []

    for raw_url in request.urls:
        try:
            url = validate_and_normalize(raw_url)
        except ValidationError as exc:
            results.append(_error_result(raw_url, str(exc)))
            continue

        try:
            features = extract_features(url)
            result = _orchestrator.analyze(url, features)
            results.append(result)
        except Exception as exc:
            logger.error("analyze_error", url=url[:80], error=str(exc))
            results.append(_error_result(url, "Internal analysis error."))

    total_ms = round((time.monotonic() - t_start) * 1000, 2)
    return AnalyzeResponse(results=results, total=len(results), request_time_ms=total_ms)


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        models_loaded={
            "cnn": cnn_engine._available,
            "tree": tree_engine._available,
            "whitelist": whitelist_engine._loaded,
            "blacklist": blacklist_engine._available,
        },
        online=connectivity.is_online,
        model_version=config.MODEL_VERSION,
        architect=config.ARCHITECT,
    )


@router.get("/status")
async def status() -> dict:
    return {
        "system": config.ENGINE_NAME,
        "architect": config.ARCHITECT,
        "version": config.MODEL_VERSION,
        "mode": "online" if connectivity.is_online else "offline",
        "max_urls_per_request": config.MAX_URLS_PER_REQUEST,
        "max_url_length": config.MAX_URL_LENGTH,
    }


def _error_result(url: str, reason: str) -> dict:
    """Build a minimal error response that still satisfies the schema."""
    return {
        "engine": config.ENGINE_NAME,
        "architect": config.ARCHITECT,
        "mode": "error",
        "url": url,
        "final_verdict": "ERROR",
        "final_score": -1.0,
        "confidence_class": "N/A",
        "engines": {
            "whitelist": {"hit": False, "matched": None},
            "blacklist": {"hit": False, "score": 0.0, "available": False},
            "cnn": {"score": 0.0, "available": False},
            "tree": {"score": 0.0, "available": False},
        },
        "threat_reasoning": [{"factor": "Error", "impact": reason}],
        "structural_analysis": {
            "entropy": 0.0, "numeric_ratio": 0.0, "subdomain_depth": 0,
            "has_suspicious_keyword": False, "tld_risk_score": 0.0,
            "url_length": len(url), "has_ip_host": False, "path_depth": 0,
            "structural_risk_score": 0.0,
        },
        "threat_signature": "",
        "model_version": config.MODEL_VERSION,
        "analysis_time_ms": 0.0,
    }
