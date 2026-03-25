"""
RPDS – API Routes
"""
from __future__ import annotations
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request

import config
from api.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    HealthResponse,
    ExtensionAnalyzeRequest,
    ExtensionAnalyzeResponse,
    FeedbackRequest,
    FeedbackResponse,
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

# Feedback log directory
_FEEDBACK_DIR = config.DATA_DIR / "feedback"


def _ensure_feedback_dir() -> None:
    _FEEDBACK_DIR.mkdir(parents=True, exist_ok=True)


def _score_to_robot_state(final_score: float) -> str:
    """Map a 0-1 final score to the extension robot_state string."""
    if final_score < 0.35:
        return "IDLE"
    elif final_score < 0.70:
        return "SCANNING"
    else:
        return "CRISIS"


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


@router.post("/analyze-extension", response_model=ExtensionAnalyzeResponse)
async def analyze_extension(request: ExtensionAnalyzeRequest) -> ExtensionAnalyzeResponse:
    """
    Low-latency single-URL endpoint optimised for the browser extension.
    Returns robot_state (IDLE/SCANNING/CRISIS), risk_score_pct, and a
    condensed threat summary — all fields the content script needs to
    animate the 3D robot without parsing the full analysis payload.
    """
    t_start = time.monotonic()
    raw_url = request.urls[0]

    try:
        url = validate_and_normalize(raw_url)
    except ValidationError as exc:
        return ExtensionAnalyzeResponse(
            robot_state="IDLE",
            risk_score_pct=0,
            final_verdict="ERROR",
            confidence_class="N/A",
            threat_summary=[str(exc)],
            analysis_time_ms=0.0,
            model_version=config.MODEL_VERSION,
            source="error",
        )

    try:
        features = extract_features(url)
        result = _orchestrator.analyze(url, features)
    except Exception as exc:
        logger.error("ext_analyze_error", url=url[:80], error=str(exc))
        return ExtensionAnalyzeResponse(
            robot_state="IDLE",
            risk_score_pct=0,
            final_verdict="ERROR",
            confidence_class="N/A",
            threat_summary=["Internal analysis error"],
            analysis_time_ms=round((time.monotonic() - t_start) * 1000, 2),
            model_version=config.MODEL_VERSION,
            source="error",
        )

    final_score: float = result.get("final_score", 0.0)
    risk_pct = int(round(min(max(final_score * 100.0, 0.0), 100.0)))
    robot_state = _score_to_robot_state(final_score)

    # Top 3 threat factors (strip emoji prefixes for clean JSON)
    reasoning = result.get("threat_reasoning", [])
    threat_summary = [r.get("factor", "") for r in reasoning[:3]]

    elapsed_ms = round((time.monotonic() - t_start) * 1000, 2)
    logger.info(
        "ext_analyze",
        url=url[:80],
        robot_state=robot_state,
        risk_pct=risk_pct,
        elapsed_ms=elapsed_ms,
    )

    return ExtensionAnalyzeResponse(
        robot_state=robot_state,
        risk_score_pct=risk_pct,
        final_verdict=result.get("final_verdict", "UNKNOWN"),
        confidence_class=result.get("confidence_class", "LOW"),
        threat_summary=threat_summary,
        analysis_time_ms=elapsed_ms,
        model_version=config.MODEL_VERSION,
        source=request.source,
    )


@router.post("/feedback", response_model=FeedbackResponse)
async def submit_feedback(request: FeedbackRequest) -> FeedbackResponse:
    """
    Online-learning bridge: accept user-corrected labels from the extension
    popup and append them to a JSONL feedback log for future retraining.
    """
    _ensure_feedback_dir()
    entry = {
        "ts": datetime.now(timezone.utc).isoformat(),
        "url": request.url,
        "verdict_override": request.verdict_override,
        "user_label": request.user_label,
        "source": request.source,
        "comment": request.comment,
    }
    log_path: Path = _FEEDBACK_DIR / "feedback_log.jsonl"
    try:
        with log_path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry) + "\n")
        logger.info("feedback_logged", url=request.url[:80], label=request.user_label)
        return FeedbackResponse(status="logged", message="Feedback recorded. Thank you.")
    except OSError as exc:
        logger.error("feedback_write_error", error=str(exc))
        return FeedbackResponse(status="error", message="Failed to write feedback log.")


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
