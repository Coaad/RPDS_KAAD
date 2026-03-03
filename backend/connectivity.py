"""
RPDS – Connectivity Checker
Cached, background-refreshed. Never runs per-request.
"""
from __future__ import annotations
import asyncio
import time
from dataclasses import dataclass, field

import requests

import config
from logging_config import get_logger

logger = get_logger(__name__)


@dataclass
class ConnectivityStatus:
    online: bool = False
    checked_at: float = field(default_factory=time.time)


class ConnectivityChecker:
    """
    Singleton connectivity checker.
    Performs one check at startup, then refreshes in background every
    CONNECTIVITY_CACHE_TTL_SEC seconds. Never blocks request path.
    """

    def __init__(self) -> None:
        self._status = ConnectivityStatus(online=False)
        self._lock = asyncio.Lock()
        self._task: asyncio.Task | None = None

    @property
    def is_online(self) -> bool:
        return self._status.online

    def _check_sync(self) -> bool:
        try:
            resp = requests.get(
                config.CONNECTIVITY_CHECK_URL,
                timeout=config.CONNECTIVITY_CHECK_TIMEOUT_SEC,
                allow_redirects=True,
            )
            return resp.status_code < 500
        except Exception:
            return False

    async def initialize(self) -> None:
        """Called once at FastAPI startup."""
        online = await asyncio.get_event_loop().run_in_executor(None, self._check_sync)
        self._status = ConnectivityStatus(online=online)
        logger.info("connectivity_check", online=online)
        self._task = asyncio.create_task(self._refresh_loop())

    async def _refresh_loop(self) -> None:
        while True:
            await asyncio.sleep(config.CONNECTIVITY_CACHE_TTL_SEC)
            try:
                online = await asyncio.get_event_loop().run_in_executor(
                    None, self._check_sync
                )
                prev = self._status.online
                self._status = ConnectivityStatus(online=online)
                if prev != online:
                    logger.info("connectivity_changed", online=online)
            except Exception as exc:
                logger.warning("connectivity_refresh_error", error=str(exc))

    def shutdown(self) -> None:
        if self._task:
            self._task.cancel()


# Global singleton
connectivity = ConnectivityChecker()
