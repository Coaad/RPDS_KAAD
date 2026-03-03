"""
RPDS – Homoglyph & Lookalike Normalizer
Detects visual character substitutions used in phishing:
  - Cyrillic ↔ Latin homographs  (а vs a, о vs o, etc.)
  - Leet-speak / numeric swaps   (0→o, 1→l, 3→e, @→a, etc.)
  - Brand impersonation scoring  (paypa1, g00gle, etc.)
Architect: KAAD (King Aksharaditya Deolia)
"""
from __future__ import annotations
import re
import unicodedata

# ── Leet / numeric → ASCII Latin mapping ──────────────────────────────────────
# Only map characters that have a UNIQUE canonical Latin equivalent
LEET_MAP: dict[str, str] = {
    "0": "o",  "1": "l",  "2": "z",  "3": "e",
    "4": "a",  "5": "s",  "6": "b",  "7": "t",
    "8": "b",  "9": "g",  "@": "a",  "$": "s",
    "!": "i",  "|": "l",  "+": "t",
}

# ── Cyrillic → Latin confusable mapping ──────────────────────────────────────
# Derived from Unicode confusables.txt
CYRILLIC_MAP: dict[str, str] = {
    "\u0430": "a",  # а → a
    "\u0435": "e",  # е → e
    "\u043e": "o",  # о → o
    "\u0440": "p",  # р → p
    "\u0441": "c",  # с → c
    "\u0445": "x",  # х → x
    "\u0443": "y",  # у → y
    "\u0432": "b",  # в → b (approx)
    "\u0456": "i",  # і → i (Ukrainian)
    "\u0410": "A",  # А → A
    "\u0412": "B",  # В → B
    "\u0415": "E",  # Е → E
    "\u041a": "K",  # К → K
    "\u041c": "M",  # М → M
    "\u041d": "H",  # Н → H
    "\u041e": "O",  # О → O
    "\u0420": "P",  # Р → P
    "\u0421": "C",  # С → C
    "\u0422": "T",  # Т → T
    "\u0425": "X",  # Х → X
    "\u0443": "y",  # у → y
    "\u0410": "A",  # А → A
    "\u0406": "I",  # І → I
    "\u0407": "I",  # Ї → I (rough)
}

# ── Greek confusables ─────────────────────────────────────────────────────────
GREEK_MAP: dict[str, str] = {
    "\u03b1": "a",  # α → a
    "\u03b5": "e",  # ε → e
    "\u03bf": "o",  # ο → o
    "\u03c1": "p",  # ρ → p
    "\u03bd": "v",  # ν → v
    "\u03c5": "u",  # υ → u
    "\u0391": "A",  # Α → A
    "\u0392": "B",  # Β → B
    "\u0395": "E",  # Ε → E
    "\u0396": "Z",  # Ζ → Z
    "\u0397": "H",  # Η → H
    "\u0399": "I",  # Ι → I
    "\u039a": "K",  # Κ → K
    "\u039c": "M",  # Μ → M
    "\u039d": "N",  # Ν → N
    "\u039f": "O",  # Ο → O
    "\u03a1": "P",  # Ρ → P
    "\u03a4": "T",  # Τ → T
    "\u03a5": "Y",  # Υ → Y
    "\u03a7": "X",  # Χ → X
}

CONFUSABLE_MAP = {**CYRILLIC_MAP, **GREEK_MAP}

# ── Known brands to check impersonation against ───────────────────────────────
BRAND_KEYWORDS: list[str] = [
    "paypal", "google", "facebook", "amazon", "microsoft", "apple",
    "netflix", "instagram", "twitter", "linkedin", "dropbox", "github",
    "yahoo", "outlook", "office365", "onedrive", "icloud", "gmail",
    "wellsfargo", "bankofamerica", "chase", "hsbc", "barclays", "citibank",
    "dhl", "fedex", "ups", "shipping", "usps", "royalmail",
    "coinbase", "binance", "blockchain", "crypto",
    "steam", "discord", "roblox", "epic", "playstation",
    "whatsapp", "telegram", "signal", "zoom", "webex",
    "docusign", "adobe", "dropbox", "box", "cloudflare",
]


def normalize_homoglyphs(text: str) -> str:
    """
    Convert confusable Unicode characters → ASCII Latin equivalent.
    Handles Cyrillic, Greek, and special Unicode letters.
    Does NOT apply leet-speak (use normalize_leet for that).
    """
    result = []
    for ch in text:
        if ch in CONFUSABLE_MAP:
            result.append(CONFUSABLE_MAP[ch])
        else:
            # Unicode NFKD normalization catches many confusables
            normalized = unicodedata.normalize("NFKD", ch)
            ascii_char = normalized.encode("ascii", "ignore").decode("ascii")
            result.append(ascii_char if ascii_char else ch)
    return "".join(result)


def normalize_leet(text: str) -> str:
    """
    Convert leet-speak / numeric substitutions → canonical ASCII.
    e.g. paypa1 → paypal, g00gle → google, @m@zon → amazon
    """
    return "".join(LEET_MAP.get(ch, ch) for ch in text.lower())


def normalize_all(text: str) -> str:
    """Full pipeline: homoglyph → leet → lowercase."""
    return normalize_leet(normalize_homoglyphs(text))


def is_punycode(domain: str) -> bool:
    """Detect IDN/Punycode domains (xn-- prefix in any label)."""
    return any(label.lower().startswith("xn--") for label in domain.split("."))


def contains_confusable_unicode(text: str) -> bool:
    """True if any character is a known confusable non-ASCII Unicode."""
    return any(ch in CONFUSABLE_MAP for ch in text)


def contains_hex_encoding(url: str) -> bool:
    """True if URL contains %XX percent-encoded characters (obfuscation)."""
    return bool(re.search(r"%[0-9a-fA-F]{2}", url))


def contains_at_trick(url: str) -> bool:
    """
    True if @ appears in the URL before the path.
    Browsers ignore everything before @ — classic phishing trick.
    e.g. https://google.com@phish-site.com → goes to phish-site.com
    """
    # Strip scheme
    stripped = re.sub(r"^https?://", "", url, flags=re.IGNORECASE)
    # Check only domain portion (before first /)
    domain_part = stripped.split("/")[0]
    return "@" in domain_part


def is_ip_address(host: str) -> bool:
    """True if host is a raw IPv4 (decimal, hex, or octal) or IPv6 address."""
    # Standard decimal IPv4
    if re.match(r"^\d{1,3}(\.\d{1,3}){3}$", host):
        return True
    # Hex IPv4 like 0xC0A80101
    if re.match(r"^0x[0-9a-fA-F]{8}$", host):
        return True
    # Octal IPv4 like 0300.0250.01.01
    if re.match(r"^0\d+(\\.0\d+){3}$", host):
        return True
    # IPv6
    if ":" in host:
        return True
    return False


def brand_impersonation_score(normalized_domain: str) -> tuple[float, str | None]:
    """
    Score how likely the domain is impersonating a known brand (0.0–1.0).
    Returns (score, matched_brand).
    Uses the fully normalized (homoglyph + leet decoded) domain.
    """
    domain_lower = normalized_domain.lower()
    # Strip TLD for comparison
    domain_no_tld = ".".join(domain_lower.split(".")[:-1]) if "." in domain_lower else domain_lower

    for brand in BRAND_KEYWORDS:
        # Exact brand present in domain labels — but NOT as the apex domain
        # e.g. paypal.secure-login.com → brand in subdomain = suspicious
        # But paypal.com → brand IS the apex = not suspicious
        if brand in domain_no_tld:
            # Check if the brand IS the registered domain
            labels = domain_lower.split(".")
            if len(labels) >= 2:
                apex = labels[-2]  # e.g. 'paypal' in paypal.com
                if apex == brand:
                    return 0.0, None  # Legitimate apex domain
            # Brand found but NOT as apex → impersonation
            return 0.9, brand

    # Check with leet-normalized version
    norm = normalize_leet(normalize_homoglyphs(domain_no_tld))
    for brand in BRAND_KEYWORDS:
        if brand in norm and brand not in domain_no_tld:
            # Leet-decoded match that wasn't visible in raw → homoglyph trick
            return 1.0, brand

    return 0.0, None


def count_dots(url: str) -> int:
    """Count dots in the full URL (excluding scheme)."""
    stripped = re.sub(r"^https?://", "", url, flags=re.IGNORECASE)
    return stripped.count(".")


def count_slashes(url: str) -> int:
    """Count forward slashes after the scheme."""
    stripped = re.sub(r"^https?://", "", url, flags=re.IGNORECASE)
    return stripped.count("/")


def has_double_slash_redirect(url: str) -> bool:
    """Detect // after scheme as obfuscation redirect trick."""
    # Ignore the normal :// in scheme
    after_scheme = re.sub(r"^[a-z]+://", "", url, flags=re.IGNORECASE)
    return "//" in after_scheme


def get_homoglyph_risk_score(url: str, host: str) -> float:
    """
    Composite score (0–1) from all homoglyph/lookalike signals.
    This is the primary new signal added to structural analysis.
    """
    score = 0.0

    # Punycode / IDN
    if is_punycode(host):
        score += 0.4

    # Confusable Unicode chars
    if contains_confusable_unicode(host):
        score += 0.5

    # Hex-encoded chars in URL
    if contains_hex_encoding(url):
        score += 0.2

    # @ trick
    if contains_at_trick(url):
        score += 0.6

    # Raw IP address
    if is_ip_address(host):
        score += 0.5

    # Brand impersonation via leet/homoglyphs
    bscore, _ = brand_impersonation_score(host)
    score += bscore * 0.6

    # Excessive dots (>4)
    if count_dots(url) > 4:
        score += 0.3

    # Excessive slashes (>5)
    if count_slashes(url) > 5:
        score += 0.2

    # Double-slash redirect (outside scheme)
    if has_double_slash_redirect(url):
        score += 0.3

    return min(1.0, score)
