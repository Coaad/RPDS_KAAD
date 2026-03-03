"""
RPDS – API Schemas
Pydantic v2 request/response models.
"""
from __future__ import annotations
from typing import Any

from pydantic import BaseModel, Field, field_validator

import config


class AnalyzeRequest(BaseModel):
    urls: list[str] = Field(
        ...,
        min_length=1,
        max_length=config.MAX_URLS_PER_REQUEST,
        description=f"List of URLs to analyze. Max {config.MAX_URLS_PER_REQUEST} per request.",
    )

    @field_validator("urls")
    @classmethod
    def validate_urls(cls, v: list[str]) -> list[str]:
        for url in v:
            if len(url) > config.MAX_URL_LENGTH:
                raise ValueError(
                    f"URL exceeds maximum length of {config.MAX_URL_LENGTH} characters."
                )
        return v


class StructuralAnalysis(BaseModel):
    entropy: float
    numeric_ratio: float
    subdomain_depth: int
    has_suspicious_keyword: bool
    tld_risk_score: float
    url_length: int
    has_ip_host: bool
    path_depth: int
    structural_risk_score: float


class EngineResult(BaseModel):
    whitelist: dict[str, Any]
    blacklist: dict[str, Any]
    cnn: dict[str, Any]
    tree: dict[str, Any]


class ThreatReason(BaseModel):
    factor: str
    impact: str


class AnalysisResult(BaseModel):
    engine: str
    architect: str
    mode: str
    url: str
    final_verdict: str
    final_score: float
    confidence_class: str
    engines: EngineResult
    threat_reasoning: list[ThreatReason]
    structural_analysis: StructuralAnalysis
    threat_signature: str
    model_version: str
    analysis_time_ms: float


class AnalyzeResponse(BaseModel):
    results: list[AnalysisResult]
    total: int
    request_time_ms: float


class HealthResponse(BaseModel):
    status: str
    models_loaded: dict[str, bool]
    online: bool
    model_version: str
    architect: str
