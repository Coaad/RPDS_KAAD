"""
RPDS – KAAD Core Orchestrator v2
Adaptive Threat Vector Fusion Engine
Architect: KAAD (King Aksharaditya Deolia)

Fuses CNN, Tree, Blacklist, Entropy, and Structural signals into a single
calibrated verdict with full explainability.

v2 additions: homoglyph/lookalike zone, brand impersonation, @ trick,
punycode/IDN, hex encoding, subdomain deception, dot/slash excess.
"""
from __future__ import annotations
import hashlib
import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import config
from connectivity import connectivity
from feature_extractor import StructuralFeatures
from logging_config import get_logger

logger = get_logger(__name__)


# ── Verdict Mapping ───────────────────────────────────────────────────────────

def _score_to_verdict(score: float) -> str:
    if score < config.VERDICT_SAFE_MAX:
        return "SAFE"
    elif score < config.VERDICT_SUSPICIOUS_MAX:
        return "SUSPICIOUS"
    elif score < config.VERDICT_HIGH_RISK_MAX:
        return "HIGH RISK"
    else:
        return "CRITICAL"


def _score_to_confidence(score: float, verdict: str) -> str:
    distance = abs(score - _verdict_center(verdict))
    if distance > 0.12:
        return "HIGH"
    elif distance > 0.06:
        return "MEDIUM"
    else:
        return "LOW"


def _verdict_center(verdict: str) -> float:
    centers = {
        "SAFE": 0.15,
        "SUSPICIOUS": 0.455,
        "HIGH RISK": 0.725,
        "CRITICAL": 0.925,
    }
    return centers.get(verdict, 0.5)


# ── Threat Reasoning ──────────────────────────────────────────────────────────

def _build_threat_reasoning(
    features: StructuralFeatures,
    cnn_score: float,
    tree_score: float,
    blacklist_hit: bool,
    final_score: float,
) -> list[dict[str, str]]:
    reasons: list[dict[str, str]] = []

    # ── Zone 0: Definitive signals ────────────────────────────────────────────
    if blacklist_hit:
        reasons.append({
            "factor": "🚨 Blacklist match",
            "impact": "URL found in active phishing feed — high confidence threat",
        })

    # ── Zone 1a: Lookalike / Homoglyph signals (NEW) ─────────────────────────
    if getattr(features, "has_at_trick", 0):
        reasons.append({
            "factor": "🎭 @ symbol URL trick detected",
            "impact": "Browser ignores everything before @; attacker redirects to phishing domain",
        })

    if getattr(features, "impersonated_brand", None):
        brand = features.impersonated_brand
        reasons.append({
            "factor": f"👥 Brand impersonation: '{brand}'",
            "impact": f"Domain visually mimics '{brand}' using lookalike chars or leet-speak (e.g. paypa1, g00gle)",
        })

    if getattr(features, "has_confusable_unicode", 0):
        reasons.append({
            "factor": "🔤 Cyrillic/Greek homoglyph characters in domain",
            "impact": "Non-ASCII lookalike chars (e.g. Cyrillic 'а' vs Latin 'a') used to spoof trusted domain",
        })

    if getattr(features, "has_punycode", 0):
        reasons.append({
            "factor": "🌐 IDN/Punycode domain detected (xn--)",
            "impact": "Internationalized domain hides visual lookalike attack (homograph phishing)",
        })

    if getattr(features, "has_hex_encoding", 0):
        reasons.append({
            "factor": "🔏 Hex-encoded characters in URL (%XX)",
            "impact": "Percent-encoding used to obfuscate phishing keywords and bypass URL filters",
        })

    if getattr(features, "dot_count", 0) > 4:
        reasons.append({
            "factor": f"🔴 Excessive dots ({features.dot_count} dots in URL)",
            "impact": "Deep subdomain nesting (>4 dots) — classic brand-in-subdomain deception pattern",
        })

    if getattr(features, "slash_count", 0) > 5:
        reasons.append({
            "factor": f"🔴 Excessive path depth ({features.slash_count} slashes)",
            "impact": "Deeply nested URL paths used to bury phishing kit landing pages",
        })

    if getattr(features, "has_double_slash", 0):
        reasons.append({
            "factor": "↩ Double-slash redirect in path (//.../)",
            "impact": "// outside scheme is a known browser redirect obfuscation technique",
        })

    # ── Zone 1b: Classic structural signals ──────────────────────────────────
    if features.entropy > 4.5:
        reasons.append({
            "factor": f"🧠 High Shannon entropy ({features.entropy:.2f} bits)",
            "impact": "Indicates DGA-generated domain or obfuscated URL (high character randomness)",
        })

    if features.has_suspicious_keyword:
        reasons.append({
            "factor": "🔑 Suspicious keyword detected",
            "impact": "Common phishing trigger words: login, verify, secure, update, account, etc.",
        })

    if features.tld_risk_score >= 0.8:
        reasons.append({
            "factor": f"⚠️ High-risk TLD (risk={features.tld_risk_score:.1f})",
            "impact": "TLD commonly abused for phishing campaigns (.tk, .ml, .xyz, .top, .biz)",
        })

    if features.has_ip_host:
        reasons.append({
            "factor": "💻 Raw IP address as hostname",
            "impact": "Legitimate sites never use raw IPs — immediate phishing red flag",
        })

    if features.subdomain_depth >= 3:
        reasons.append({
            "factor": f"📊 Deep subdomain nesting (depth={features.subdomain_depth})",
            "impact": "Attacker places trusted brand name in subdomain to deceive users",
        })

    if features.numeric_ratio > 0.20:
        reasons.append({
            "factor": f"🔢 High numeric character ratio ({features.numeric_ratio:.1%})",
            "impact": "Excessive numbers typical of auto-generated phishing URLs",
        })

    # ── Zone 3: ML engine signals ─────────────────────────────────────────────
    if cnn_score > 0.70:
        reasons.append({
            "factor": f"🤖 CNN model: high confidence ({cnn_score:.2f})",
            "impact": "Deep char-level patterns match phishing URL structures in training set",
        })

    if tree_score > 0.70:
        reasons.append({
            "factor": f"🌳 Lexical ensemble: high confidence ({tree_score:.2f})",
            "impact": "Structural feature vector strongly aligns with phishing patterns",
        })

    if final_score < 0.10 and not reasons:
        reasons.append({
            "factor": "✅ No threat indicators detected",
            "impact": "URL passed all engines including lookalike/homoglyph analysis",
        })

    return reasons


# ── Normalised Entropy Risk ────────────────────────────────────────────────────


def _entropy_risk(entropy: float) -> float:
    """Normalize Shannon entropy (0–8 bits) → risk score (0–1)."""
    # Benign domains typically have entropy 2–3.5
    # DGA/phishing domains typically 4.5–7
    if entropy <= 3.0:
        return 0.0
    elif entropy >= 7.0:
        return 1.0
    else:
        return (entropy - 3.0) / 4.0


# ── Adaptive Weight Fusion ─────────────────────────────────────────────────────

def _fuse(
    cnn_score: float,
    cnn_avail: bool,
    tree_score: float,
    tree_avail: bool,
    blacklist_score: float,
    blacklist_avail: bool,
    entropy_risk_score: float,
    structural_risk_score: float,
    is_online: bool,
) -> float:
    """
    Adaptively weighted fusion.
    - If an engine is unavailable, its weight is redistributed proportionally.
    - Online/offline state gates blacklist participation.
    """
    blacklist_really_avail = blacklist_avail and is_online

    # Desired weights
    w_cnn = config.WEIGHT_CNN if cnn_avail else 0.0
    w_tree = config.WEIGHT_TREE if tree_avail else 0.0
    w_bl = config.WEIGHT_BLACKLIST if blacklist_really_avail else 0.0
    w_ent = config.WEIGHT_ENTROPY
    w_str = config.WEIGHT_STRUCTURAL

    total = w_cnn + w_tree + w_bl + w_ent + w_str
    if total <= 0.0:
        return 0.5  # complete fallback

    # Normalize weights
    nw_cnn  = w_cnn / total
    nw_tree = w_tree / total
    nw_bl   = w_bl / total
    nw_ent  = w_ent / total
    nw_str  = w_str / total

    score = (
        nw_cnn  * cnn_score
        + nw_tree * tree_score
        + nw_bl   * blacklist_score
        + nw_ent  * entropy_risk_score
        + nw_str  * structural_risk_score
    )
    return round(min(max(score, 0.0), 1.0), 6)


# ── Threshold Loader ──────────────────────────────────────────────────────────

def _load_threshold() -> float:
    try:
        if config.THRESHOLD_PATH.exists():
            data = json.loads(config.THRESHOLD_PATH.read_text())
            return float(data.get("threshold", config.DEFAULT_THRESHOLD))
    except Exception:
        pass
    return config.DEFAULT_THRESHOLD


_DECISION_THRESHOLD: float = _load_threshold()


# ── Main Orchestrator ─────────────────────────────────────────────────────────

class KAADOrchestrator:
    """
    KAAD Core Orchestrator: Adaptive Threat Vector Fusion.
    All engines are injected at construction time (dependency injection,
    not global singletons) to make testing easier.
    """

    def __init__(
        self,
        whitelist_engine,
        blacklist_engine,
        cnn_engine,
        tree_engine,
    ) -> None:
        self._whitelist = whitelist_engine
        self._blacklist = blacklist_engine
        self._cnn = cnn_engine
        self._tree = tree_engine

    def analyze(self, url: str, features: StructuralFeatures) -> dict[str, Any]:
        t_start = time.monotonic()

        # ── 1. Whitelist short-circuit ────────────────────────────────────────
        wl_result = self._whitelist.check(url)
        if wl_result.hit:
            elapsed_ms = round((time.monotonic() - t_start) * 1000, 2)
            return _build_response(
                url=url,
                final_score=0.0,
                verdict="SAFE",
                mode="whitelist_bypass",
                features=features,
                engine_details={
                    "whitelist": {"hit": True, "matched": wl_result.matched_domain},
                    "blacklist": {"hit": False, "score": 0.0, "available": False},
                    "cnn": {"score": 0.0, "available": False},
                    "tree": {"score": 0.0, "available": False},
                },
                reasoning=[{"factor": "Whitelist match",
                             "impact": f"Domain '{wl_result.matched_domain}' is a trusted domain"}],
                elapsed_ms=elapsed_ms,
            )

        # ── 2. Run all engines ────────────────────────────────────────────────
        is_online = connectivity.is_online

        bl_result = self._blacklist.check(url)
        cnn_result = self._cnn.predict(url)
        tree_result = self._tree.predict(features.to_feature_vector())

        ent_risk = round(_entropy_risk(features.entropy), 6)
        struct_risk = round(features.structural_risk_score, 6)

        # ── 3. Adaptive fusion ────────────────────────────────────────────────
        final_score = _fuse(
            cnn_score=cnn_result.score,
            cnn_avail=cnn_result.available,
            tree_score=tree_result.score,
            tree_avail=tree_result.available,
            blacklist_score=bl_result.score,
            blacklist_avail=bl_result.available,
            entropy_risk_score=ent_risk,
            structural_risk_score=struct_risk,
            is_online=is_online,
        )

        # ── 4. Verdict + confidence ───────────────────────────────────────────
        verdict = _score_to_verdict(final_score)
        confidence = _score_to_confidence(final_score, verdict)

        # ── 5. Reasoning ──────────────────────────────────────────────────────
        reasoning = _build_threat_reasoning(
            features=features,
            cnn_score=cnn_result.score,
            tree_score=tree_result.score,
            blacklist_hit=bl_result.hit,
            final_score=final_score,
        )

        elapsed_ms = round((time.monotonic() - t_start) * 1000, 2)

        return _build_response(
            url=url,
            final_score=final_score,
            verdict=verdict,
            mode="online" if is_online else "offline",
            features=features,
            engine_details={
                "whitelist": {"hit": False, "matched": None},
                "blacklist": {
                    "hit": bl_result.hit,
                    "score": bl_result.score,
                    "available": bl_result.available,
                },
                "cnn": {
                    "score": cnn_result.score,
                    "available": cnn_result.available,
                    "calibrated": cnn_result.calibrated,
                },
                "tree": {
                    "score": tree_result.score,
                    "available": tree_result.available,
                    "model_type": tree_result.model_type,
                },
            },
            reasoning=reasoning,
            elapsed_ms=elapsed_ms,
        )


# ── Response Builder ──────────────────────────────────────────────────────────

def _build_response(
    *,
    url: str,
    final_score: float,
    verdict: str,
    mode: str,
    features: StructuralFeatures,
    engine_details: dict,
    reasoning: list[dict],
    elapsed_ms: float,
) -> dict[str, Any]:
    # Threat signature
    timestamp_str = str(int(time.time()))
    sig_input = f"{url}{final_score:.6f}{timestamp_str}".encode()
    threat_sig = hashlib.sha256(sig_input).hexdigest()

    return {
        "engine": config.ENGINE_NAME,
        "architect": config.ARCHITECT,
        "mode": mode,
        "url": url,
        "final_verdict": verdict,
        "final_score": final_score,
        "confidence_class": _score_to_confidence(final_score, verdict)
            if mode != "whitelist_bypass" else "HIGH",
        "engines": engine_details,
        "threat_reasoning": reasoning,
        "structural_analysis": features.to_dict() if hasattr(features, "to_dict") else {
            "entropy": features.entropy,
            "numeric_ratio": round(features.numeric_ratio, 4),
            "subdomain_depth": features.subdomain_depth,
            "has_suspicious_keyword": bool(features.has_suspicious_keyword),
            "tld_risk_score": features.tld_risk_score,
            "url_length": features.url_length,
            "has_ip_host": bool(features.has_ip_host),
            "path_depth": features.path_depth,
            "structural_risk_score": round(features.structural_risk_score, 4),
        },
        "threat_signature": threat_sig,
        "model_version": config.MODEL_VERSION,
        "analysis_time_ms": elapsed_ms,
    }
