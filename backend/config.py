"""
RPDS – KAAD Cyber Intelligence Core
Central Configuration
Architect: KAAD (King Aksharaditya Deolia)
"""
from __future__ import annotations
import os
from pathlib import Path
from dataclasses import dataclass, field

# ── Paths ────────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).parent
MODELS_DIR = BASE_DIR / "models"
DATA_DIR = BASE_DIR / "data"
LOGS_DIR = BASE_DIR / "logs"
WHITELIST_PATH = DATA_DIR / "whitelists" / "whitelist.txt"

# ── Model Artifacts ──────────────────────────────────────────────────────────
CNN_MODEL_PATH = MODELS_DIR / "cnn_model.pt"
CNN_TOKENIZER_PATH = MODELS_DIR / "char_tokenizer.json"
TREE_MODEL_PATH = MODELS_DIR / "tree_model.pkl"
TEMPERATURE_PATH = MODELS_DIR / "temperature.json"
THRESHOLD_PATH = MODELS_DIR / "threshold.json"

# ── CNN Architecture ─────────────────────────────────────────────────────────
CNN_MAX_LEN: int = 256
CNN_VOCAB_SIZE: int = 128
CNN_EMBED_DIM: int = 64
CNN_FILTERS: int = 128
CNN_KERNELS: list[int] = [3, 5, 7]
CNN_DROPOUT: float = 0.3

# ── Decision Thresholds ──────────────────────────────────────────────────────
# Default threshold (overridden by threshold.json if present)
DEFAULT_THRESHOLD: float = 0.45
# Verdict boundaries (on final_score 0-1)
VERDICT_SAFE_MAX: float = 0.30
VERDICT_SUSPICIOUS_MAX: float = 0.60
VERDICT_HIGH_RISK_MAX: float = 0.85
# CRITICAL: > 0.85

# ── Engine Weights (must sum to ~1.0 when all available) ────────────────────
WEIGHT_CNN: float = 0.45
WEIGHT_TREE: float = 0.30
WEIGHT_BLACKLIST: float = 0.15
WEIGHT_ENTROPY: float = 0.05
WEIGHT_STRUCTURAL: float = 0.05

# Offline fallback weights (blacklist unavailable)
OFFLINE_WEIGHT_CNN: float = 0.55
OFFLINE_WEIGHT_TREE: float = 0.35
OFFLINE_WEIGHT_ENTROPY: float = 0.05
OFFLINE_WEIGHT_STRUCTURAL: float = 0.05

# ── Blacklist API ────────────────────────────────────────────────────────────
BLACKLIST_FEED_URL: str = "https://openphish.com/feed.txt"
BLACKLIST_REFRESH_INTERVAL_SEC: int = 3600   # 1 hour
BLACKLIST_REQUEST_TIMEOUT_SEC: int = 10
BLACKLIST_CACHE_MAX_SIZE: int = 200_000

# ── Circuit Breaker ──────────────────────────────────────────────────────────
CIRCUIT_FAILURE_THRESHOLD: int = 5
CIRCUIT_RESET_TIMEOUT_SEC: int = 120

# ── Connectivity Check ───────────────────────────────────────────────────────
CONNECTIVITY_CHECK_URL: str = "https://www.google.com"
CONNECTIVITY_CHECK_TIMEOUT_SEC: int = 5
CONNECTIVITY_CACHE_TTL_SEC: int = 60

# ── API Limits ───────────────────────────────────────────────────────────────
MAX_URLS_PER_REQUEST: int = 10
MAX_URL_LENGTH: int = 2048

# ── Suspicious Keywords ──────────────────────────────────────────────────────
SUSPICIOUS_KEYWORDS: list[str] = [
    "login", "signin", "secure", "account", "update", "verify",
    "banking", "paypal", "paymentt", "password", "credential",
    "wallet", "confirm", "suspend", "unlock", "reset", "webscr",
    "ebayisapi", "clickbank", "free", "prize", "winner", "lucky",
    "support", "helpdesk", "service-", "-service", "auth",
]

# ── High-Risk TLDs ────────────────────────────────────────────────────────────
HIGH_RISK_TLDS: dict[str, float] = {
    ".tk": 1.0, ".ml": 0.9, ".ga": 0.9, ".cf": 0.9, ".gq": 0.9,
    ".xyz": 0.8, ".pw": 0.85, ".cc": 0.7, ".top": 0.7, ".click": 0.75,
    ".link": 0.65, ".work": 0.65, ".loan": 0.8, ".date": 0.75,
    ".download": 0.8, ".review": 0.7, ".stream": 0.7, ".gdn": 0.65,
    ".racing": 0.75, ".win": 0.7, ".bid": 0.75, ".trade": 0.7,
}

# ── Model Version ─────────────────────────────────────────────────────────────
MODEL_VERSION: str = "KAAD-1.1.0"
ARCHITECT: str = "KAAD (King Aksharaditya Deolia)"
ENGINE_NAME: str = "RPDS – KAAD CORE"
