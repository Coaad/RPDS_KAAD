"""
RPDS – URL Validator
Validates, sanitizes, and normalizes input URLs.
"""
from __future__ import annotations
import re
from urllib.parse import urlparse, urlunparse

import config
from logging_config import get_logger

logger = get_logger(__name__)

_SCHEME_RE = re.compile(r"^(https?|ftp)://", re.IGNORECASE)


class ValidationError(ValueError):
    pass


def validate_and_normalize(url: str) -> str:
    """
    Validates a URL string.
    - Strips whitespace
    - Enforces max length (2048)
    - Requires http/https/ftp scheme
    - Normalizes to lowercase scheme + netloc

    Returns normalized URL string.
    Raises ValidationError on failure.
    """
    if not isinstance(url, str):
        raise ValidationError("URL must be a string.")

    url = url.strip()

    if not url:
        raise ValidationError("URL cannot be empty.")

    # Auto-add scheme for bare domains
    if not _SCHEME_RE.match(url):
        url = "http://" + url

    if len(url) > config.MAX_URL_LENGTH:
        raise ValidationError(
            f"URL exceeds maximum length of {config.MAX_URL_LENGTH} characters."
        )

    try:
        parsed = urlparse(url)
    except Exception as exc:
        raise ValidationError(f"URL parse error: {exc}") from exc

    if not parsed.netloc:
        raise ValidationError("URL has no valid hostname.")

    if parsed.scheme.lower() not in ("http", "https", "ftp"):
        raise ValidationError(f"Unsupported scheme: '{parsed.scheme}'.")

    # Normalize: lowercase scheme and netloc
    normalized = urlunparse(
        (
            parsed.scheme.lower(),
            parsed.netloc.lower(),
            parsed.path,
            parsed.params,
            parsed.query,
            parsed.fragment,
        )
    )

    return normalized
