"""
RPDS – Circuit Breaker
Generic async-safe circuit breaker for external engine calls.
States: CLOSED (normal) → OPEN (failing) → HALF-OPEN (testing recovery)
"""
from __future__ import annotations
import asyncio
import time
from enum import Enum, auto
from typing import Callable, TypeVar, Awaitable

from logging_config import get_logger

logger = get_logger(__name__)

T = TypeVar("T")


class CircuitState(Enum):
    CLOSED = auto()
    OPEN = auto()
    HALF_OPEN = auto()


class CircuitBreaker:
    """
    Thread-safe async circuit breaker.
    - CLOSED: calls pass through normally
    - OPEN: calls are rejected immediately (returns None)
    - HALF_OPEN: one probe call allowed; success → CLOSED, failure → OPEN
    """

    def __init__(
        self,
        name: str,
        failure_threshold: int = 5,
        reset_timeout_sec: float = 120.0,
    ) -> None:
        self.name = name
        self._failure_threshold = failure_threshold
        self._reset_timeout = reset_timeout_sec
        self._state = CircuitState.CLOSED
        self._failure_count = 0
        self._opened_at: float | None = None
        self._lock = asyncio.Lock()

    @property
    def state(self) -> CircuitState:
        return self._state

    @property
    def is_available(self) -> bool:
        return self._state != CircuitState.OPEN or self._can_attempt_reset()

    def _can_attempt_reset(self) -> bool:
        if self._opened_at is None:
            return False
        return (time.monotonic() - self._opened_at) >= self._reset_timeout

    async def call(
        self,
        func: Callable[..., Awaitable[T]],
        *args,
        fallback: T | None = None,
        **kwargs,
    ) -> T | None:
        async with self._lock:
            if self._state == CircuitState.OPEN:
                if self._can_attempt_reset():
                    self._state = CircuitState.HALF_OPEN
                    logger.info("circuit_half_open", breaker=self.name)
                else:
                    logger.debug("circuit_open_rejected", breaker=self.name)
                    return fallback

        try:
            result = await func(*args, **kwargs)
            await self._on_success()
            return result
        except Exception as exc:
            await self._on_failure(exc)
            return fallback

    async def _on_success(self) -> None:
        async with self._lock:
            if self._state in (CircuitState.HALF_OPEN, CircuitState.CLOSED):
                self._failure_count = 0
                self._state = CircuitState.CLOSED
                self._opened_at = None

    async def _on_failure(self, exc: Exception) -> None:
        async with self._lock:
            self._failure_count += 1
            logger.warning(
                "circuit_failure",
                breaker=self.name,
                count=self._failure_count,
                error=str(exc),
            )
            if (
                self._state == CircuitState.HALF_OPEN
                or self._failure_count >= self._failure_threshold
            ):
                self._state = CircuitState.OPEN
                self._opened_at = time.monotonic()
                logger.error("circuit_opened", breaker=self.name)
