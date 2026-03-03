"""
RPDS – Blacklist Engine
Fetches OpenPhish feed at startup + periodic async refresh.
Per-request: O(1) in-memory set lookup.
Wrapped by circuit breaker. Degrades gracefully when offline.
"""
from __future__ import annotations
import asyncio
from dataclasses import dataclass, field

import aiohttp

import config
from circuit_breaker import CircuitBreaker
from connectivity import connectivity
from logging_config import get_logger

logger = get_logger(__name__)


@dataclass
class BlacklistResult:
    hit: bool = False
    score: float = 0.0       # 1.0 if hit, else 0.0
    available: bool = True   # False if engine is down/offline


class BlacklistEngine:
    """
    Maintains an in-memory set of phishing URLs sourced from OpenPhish.
    Refresh loop runs as a background asyncio task.
    Falls back to stale cache on any network error.
    """

    def __init__(self) -> None:
        self._feed: set[str] = set()
        self._available: bool = False
        self._breaker = CircuitBreaker(
            name="blacklist",
            failure_threshold=config.CIRCUIT_FAILURE_THRESHOLD,
            reset_timeout_sec=config.CIRCUIT_RESET_TIMEOUT_SEC,
        )
        self._refresh_task: asyncio.Task | None = None
        self._session: aiohttp.ClientSession | None = None

    async def initialize(self) -> None:
        """Called once at FastAPI startup."""
        self._session = aiohttp.ClientSession(
            timeout=aiohttp.ClientTimeout(total=config.BLACKLIST_REQUEST_TIMEOUT_SEC)
        )
        if connectivity.is_online:
            await self._fetch_feed()
        else:
            logger.info("blacklist_offline_start")
            self._available = False
        self._refresh_task = asyncio.create_task(self._refresh_loop())

    async def _fetch_feed_raw(self) -> None:
        async with self._session.get(config.BLACKLIST_FEED_URL) as resp:
            resp.raise_for_status()
            text = await resp.text()
        urls = {
            line.strip().lower()
            for line in text.splitlines()
            if line.strip() and not line.startswith("#")
        }
        # Enforce max cache size
        if len(urls) > config.BLACKLIST_CACHE_MAX_SIZE:
            urls = set(list(urls)[: config.BLACKLIST_CACHE_MAX_SIZE])
        self._feed = urls
        self._available = True
        logger.info("blacklist_updated", count=len(self._feed))

    async def _fetch_feed(self) -> None:
        result = await self._breaker.call(self._fetch_feed_raw)
        if result is None and not self._breaker.is_available:
            self._available = False

    async def _refresh_loop(self) -> None:
        while True:
            await asyncio.sleep(config.BLACKLIST_REFRESH_INTERVAL_SEC)
            if connectivity.is_online:
                try:
                    await self._fetch_feed()
                except Exception as exc:
                    logger.warning("blacklist_refresh_error", error=str(exc))

    def check(self, url: str) -> BlacklistResult:
        """O(1) in-memory lookup. Never raises."""
        try:
            normalized = url.lower().rstrip("/")
            hit = normalized in self._feed
            return BlacklistResult(
                hit=hit,
                score=1.0 if hit else 0.0,
                available=self._available,
            )
        except Exception as exc:
            logger.warning("blacklist_check_error", error=str(exc))
            return BlacklistResult(hit=False, score=0.0, available=False)

    async def shutdown(self) -> None:
        if self._refresh_task:
            self._refresh_task.cancel()
        if self._session:
            await self._session.close()


# Singleton
blacklist_engine = BlacklistEngine()
