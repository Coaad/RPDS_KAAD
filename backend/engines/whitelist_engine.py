"""
RPDS – Whitelist Engine
Loads known-safe domains at startup. O(1) lookup per request.
"""
from __future__ import annotations
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse

import tldextract

import config
from logging_config import get_logger

logger = get_logger(__name__)


@dataclass
class WhitelistResult:
    hit: bool
    matched_domain: str | None = None


class WhitelistEngine:
    """
    Loads a newline-delimited list of safe hostnames/domains.
    Performs exact registered-domain match (e.g. 'google.com' matches
    'www.google.com' and 'maps.google.com').
    """

    def __init__(self) -> None:
        self._domains: set[str] = set()
        self._loaded = False

    def load(self, path: Path | None = None) -> None:
        path = path or config.WHITELIST_PATH
        if not path.exists():
            logger.warning("whitelist_not_found", path=str(path))
            self._domains = set(_DEFAULT_WHITELIST)
            self._loaded = True
            return

        try:
            raw = path.read_text(encoding="utf-8").splitlines()
            self._domains = {
                line.strip().lower()
                for line in raw
                if line.strip() and not line.startswith("#")
            }
            # Always include defaults
            self._domains.update(_DEFAULT_WHITELIST)
            logger.info("whitelist_loaded", count=len(self._domains))
            self._loaded = True
        except Exception as exc:
            logger.error("whitelist_load_error", error=str(exc))
            self._domains = set(_DEFAULT_WHITELIST)
            self._loaded = True

    def check(self, url: str) -> WhitelistResult:
        """Check if URL's registered domain is whitelisted."""
        if not self._loaded:
            return WhitelistResult(hit=False)
        try:
            ext = tldextract.extract(url)
            registered = f"{ext.domain}.{ext.suffix}".lower() if ext.suffix else ext.domain.lower()
            if registered in self._domains or ext.domain.lower() in self._domains:
                return WhitelistResult(hit=True, matched_domain=registered)
            return WhitelistResult(hit=False)
        except Exception as exc:
            logger.warning("whitelist_check_error", error=str(exc))
            return WhitelistResult(hit=False)


# ── Hardcoded baseline whitelist ──────────────────────────────────────────────
_DEFAULT_WHITELIST: list[str] = [
    "google.com", "youtube.com", "facebook.com", "instagram.com",
    "twitter.com", "x.com", "linkedin.com", "github.com", "microsoft.com",
    "apple.com", "amazon.com", "netflix.com", "wikipedia.org", "reddit.com",
    "stackoverflow.com", "cloudflare.com", "mozilla.org", "python.org",
    "openai.com", "bing.com", "yahoo.com", "zoom.us", "slack.com",
    "dropbox.com", "wordpress.com", "shopify.com", "salesforce.com",
    "adobe.com", "oracle.com", "ibm.com", "samsung.com", "nvidia.com",
]


# Singleton
whitelist_engine = WhitelistEngine()
