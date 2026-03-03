"""
RPDS – Structural Feature Extractor (v2 – Enhanced)
Extracts 9 core features (backward-compatible with tree model) +
15 advanced features using homoglyph/lookalike analysis.

Key additions vs v1:
  - Case-insensitive throughout (URL always lowercased before analysis)
  - Homoglyph / Cyrillic / leet-speak normalization
  - Brand impersonation scoring
  - @ trick, punycode/IDN, hex-encoded chars
  - Dot count >4, slash count >5 heuristics
  - Subdomain deception detection
  - High-risk registrar / free-cert TLD expansion
  - Double-slash redirect heuristic
  - IP in hex/octal format

Architect: KAAD (King Aksharaditya Deolia)
"""
from __future__ import annotations
import math
import re
from dataclasses import dataclass, field
from collections import Counter
from urllib.parse import urlparse, unquote

import tldextract

import config
from logging_config import get_logger
from homoglyph import (
    normalize_homoglyphs, normalize_leet, normalize_all,
    is_punycode, contains_confusable_unicode, contains_hex_encoding,
    contains_at_trick, is_ip_address, brand_impersonation_score,
    count_dots, count_slashes, has_double_slash_redirect,
    get_homoglyph_risk_score,
)

logger = get_logger(__name__)

_DIGIT_RE   = re.compile(r"\d")
_SPECIAL_RE = re.compile(r"[-_@!%]")
_HEX_IP_RE  = re.compile(r"^0x[0-9a-fA-F]{8}$")
_OCT_IP_RE  = re.compile(r"^0\d+(\\.0\d+){3}$")
_DEC_IP_RE  = re.compile(r"^(\d{1,3}\.){3}\d{1,3}$")

# Extended suspicious keyword list (case-folded)
_EXTRA_KEYWORDS = frozenset([
    "verify", "validation", "update", "confirm", "secure", "account",
    "signin", "login", "password", "credential", "wallet", "payment",
    "invoice", "support", "suspend", "alert", "urgent", "unusual",
    "activity", "click", "free", "prize", "winner", "congratulation",
    "limited", "offer", "reward", "bonus", "refund", "claim",
])


@dataclass
class StructuralFeatures:
    # ── Core 9 (tree-model compatible) ──────────────────────────────────────
    entropy: float              # Shannon entropy of full URL
    numeric_ratio: float        # digit count / total length
    subdomain_depth: int        # labels in hostname (excl. TLD+1)
    has_suspicious_keyword: int # 0 or 1
    tld_risk_score: float       # from HIGH_RISK_TLDS table (0-1)
    url_length: int             # raw character length
    special_char_count: int     # count of -, _, @, !, %, etc.
    path_depth: int             # number of path segments
    has_ip_host: int            # 1 if hostname is a raw IP address

    # ── Extended (orchestrator structural risk only) ─────────────────────────
    # Zone 1 – URL / Domain
    has_at_trick: int           = 0    # @ before domain (browser redirect trick)
    has_punycode: int           = 0    # IDN / xn-- domain
    has_hex_encoding: int       = 0    # %XX chars in URL
    has_confusable_unicode: int = 0    # Cyrillic / Greek chars in domain
    brand_impersonation: float  = 0.0  # 0-1 impersonation likelihood
    impersonated_brand: str | None = None  # detected brand name
    dot_count: int              = 0    # total dots in URL (>4 = suspicious)
    slash_count: int            = 0    # total slashes in URL (>5 = suspicious)
    has_double_slash: int       = 0    # // outside scheme = redirect obfuscation
    normalized_domain: str      = ""   # leet+homoglyph decoded canonical domain
    # Zone 1 – computed composite
    homoglyph_risk: float       = 0.0  # combined score from all lookalike signals

    def to_feature_vector(self) -> list[float]:
        """
        Returns the 9-feature normalized list for the tree model.
        Backward-compatible — tree model ignores extended features.
        """
        return [
            self.entropy / 8.0,
            self.numeric_ratio,
            min(self.subdomain_depth / 5.0, 1.0),
            float(self.has_suspicious_keyword),
            self.tld_risk_score,
            min(self.url_length / 2048.0, 1.0),
            min(self.special_char_count / 20.0, 1.0),
            min(self.path_depth / 10.0, 1.0),
            float(self.has_ip_host),
        ]

    @property
    def structural_risk_score(self) -> float:
        """
        Aggregate structural risk (0-1) incorporating all zones.
        Backward weights for tree features + new homoglyph zone.
        """
        core = (
            0.15 * (self.entropy / 6.0)
            + 0.10 * self.numeric_ratio
            + 0.10 * min(self.subdomain_depth / 4.0, 1.0)
            + 0.15 * float(self.has_suspicious_keyword)
            + 0.15 * self.tld_risk_score
            + 0.05 * float(self.has_ip_host)
        )
        # Extended signals (new in v2)
        extended = (
            0.10 * float(self.has_at_trick)
            + 0.05 * float(self.has_punycode)
            + 0.05 * float(self.has_hex_encoding)
            + 0.05 * float(self.has_confusable_unicode)
            + 0.15 * self.brand_impersonation
            + 0.05 * min(max(self.dot_count - 3, 0) / 3.0, 1.0)
            + 0.03 * min(max(self.slash_count - 4, 0) / 4.0, 1.0)
            + 0.03 * float(self.has_double_slash)
        )
        return min(max(core + extended, 0.0), 1.0)

    def to_dict(self) -> dict:
        """Human-readable dict for explainability output."""
        return {
            "url_length": self.url_length,
            "entropy": self.entropy,
            "numeric_ratio": round(self.numeric_ratio, 4),
            "subdomain_depth": self.subdomain_depth,
            "path_depth": self.path_depth,
            "has_suspicious_keyword": bool(self.has_suspicious_keyword),
            "tld_risk_score": self.tld_risk_score,
            "has_ip_host": bool(self.has_ip_host),
            # Extended
            "has_at_trick": bool(self.has_at_trick),
            "has_punycode": bool(self.has_punycode),
            "has_hex_encoding": bool(self.has_hex_encoding),
            "has_confusable_unicode": bool(self.has_confusable_unicode),
            "brand_impersonation": round(self.brand_impersonation, 3),
            "impersonated_brand": self.impersonated_brand,
            "dot_count": self.dot_count,
            "slash_count": self.slash_count,
            "has_double_slash_redirect": bool(self.has_double_slash),
            "normalized_domain": self.normalized_domain,
            "homoglyph_risk": round(self.homoglyph_risk, 3),
            "structural_risk_score": round(self.structural_risk_score, 3),
        }


def _shannon_entropy(text: str) -> float:
    if not text:
        return 0.0
    counts = Counter(text)
    length = len(text)
    return round(-sum((c / length) * math.log2(c / length) for c in counts.values() if c > 0), 4)


def _subdomain_depth(extracted) -> int:
    subdomain = extracted.subdomain
    if not subdomain:
        return 0
    return len(subdomain.split("."))


def _path_depth(parsed_url) -> int:
    path = parsed_url.path.strip("/")
    if not path:
        return 0
    return len(path.split("/"))


def _is_raw_ip(hostname: str) -> bool:
    """Detect IPv4 in decimal, hex (0x...), or octal formats."""
    return bool(
        _DEC_IP_RE.match(hostname)
        or _HEX_IP_RE.match(hostname)
        or _OCT_IP_RE.match(hostname)
        or (":" in hostname)          # IPv6
    )


def _check_subdomain_deception(extracted) -> float:
    """
    Detect brand-in-subdomain trick: login.paypal.com.evil.io
    where real apex = evil.io and brand is buried in subdomain.
    Returns 0-1 deception score.
    """
    subdomain = extracted.subdomain or ""
    domain = extracted.domain or ""
    if not subdomain:
        return 0.0
    # Normalize subdomain
    norm_sub = normalize_all(subdomain)
    bscore, brand = brand_impersonation_score(norm_sub + "." + domain)
    if brand and domain and brand not in normalize_all(domain):
        # Brand found in subdomain but NOT in apex domain → deception
        return 1.0
    return 0.0


def extract_features(url: str) -> StructuralFeatures:
    """
    Extract structural features from a (validated, normalized) URL.
    ALWAYS case-insensitive — URL is lowercased internally.
    Safe: never raises, returns zero-feature object on error.
    """
    try:
        # ── Case normalization (ALWAYS lowercase for analysis) ──────────────
        url_lower = url.lower()

        parsed   = urlparse(url_lower)
        extracted = tldextract.extract(url_lower)

        hostname = parsed.netloc.split(":")[0]  # strip port

        # Decode percent-encoding for keyword analysis
        url_decoded = unquote(url_lower)

        # ── Core features (backward-compatible) ──────────────────────────────
        entropy      = _shannon_entropy(url_lower)
        digit_count  = len(_DIGIT_RE.findall(url_lower))
        num_ratio    = digit_count / max(len(url_lower), 1)
        sub_depth    = _subdomain_depth(extracted)
        path_d       = _path_depth(parsed)

        # Suspicious keyword check (both raw and leet-decoded URL)
        norm_url_decoded = normalize_all(url_decoded)
        config_kws = {kw.lower() for kw in config.SUSPICIOUS_KEYWORDS}
        all_kws = config_kws | _EXTRA_KEYWORDS
        has_kw = int(any(kw in norm_url_decoded for kw in all_kws))

        # TLD risk
        suffix   = (extracted.suffix or "").lower()
        tld_risk = config.HIGH_RISK_TLDS.get(f".{suffix}", 0.0) if suffix else 0.0

        url_len      = len(url)
        special_cnt  = len(_SPECIAL_RE.findall(url_lower))
        has_ip       = int(_is_raw_ip(hostname))

        # ── Extended features (Zone 1: URL/Domain) ────────────────────────────
        at_trick  = int(contains_at_trick(url_lower))
        punycode  = int(is_punycode(hostname))
        hex_enc   = int(contains_hex_encoding(url_lower))
        confusable = int(contains_confusable_unicode(hostname))

        # Normalize hostname for brand check (homoglyph + leet decode)
        norm_domain = normalize_all(hostname)
        b_score, b_brand = brand_impersonation_score(norm_domain)

        # Also check subdomain deception
        sub_deception = _check_subdomain_deception(extracted)
        b_score = min(1.0, max(b_score, sub_deception))

        dot_cnt   = count_dots(url_lower)
        slash_cnt = count_slashes(url_lower)
        dbl_slash = int(has_double_slash_redirect(url_lower))

        # Composite homoglyph risk score
        hg_risk = get_homoglyph_risk_score(url_lower, hostname)

        return StructuralFeatures(
            # Core 9
            entropy=entropy,
            numeric_ratio=num_ratio,
            subdomain_depth=sub_depth,
            has_suspicious_keyword=has_kw,
            tld_risk_score=tld_risk,
            url_length=url_len,
            special_char_count=special_cnt,
            path_depth=path_d,
            has_ip_host=has_ip,
            # Extended
            has_at_trick=at_trick,
            has_punycode=punycode,
            has_hex_encoding=hex_enc,
            has_confusable_unicode=confusable,
            brand_impersonation=b_score,
            impersonated_brand=b_brand,
            dot_count=dot_cnt,
            slash_count=slash_cnt,
            has_double_slash=dbl_slash,
            normalized_domain=norm_domain,
            homoglyph_risk=hg_risk,
        )

    except Exception as exc:
        logger.error("feature_extraction_error", url=url[:80] if url else "", error=str(exc))
        return StructuralFeatures(
            entropy=0.0, numeric_ratio=0.0, subdomain_depth=0,
            has_suspicious_keyword=0, tld_risk_score=0.0,
            url_length=len(url) if url else 0, special_char_count=0,
            path_depth=0, has_ip_host=0,
        )
