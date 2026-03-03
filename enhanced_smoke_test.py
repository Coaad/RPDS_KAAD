"""
RPDS – Homoglyph & Enhanced Feature Extractor Smoke Test
Tests:
  1. Case insensitivity (HTTPS://GOOGLE.COM == https://google.com)
  2. Leet-speak brand impersonation (paypa1.com, g00gle.com)
  3. @ trick detection (user@evil.com)
  4. Punycode/IDN detection (xn-- domains)
  5. Hex-encoded URL detection (%61%70%70%6c%65)
  6. Cyrillic homoglyph in domain
  7. Dot count excess (>4)
  8. Raw IP host detection
  9. Subdomain deception (login.paypal.com.evil.io)
 10. Normal safe URL produces no false positives
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))
os.chdir(os.path.join(os.path.dirname(__file__), "backend"))

from feature_extractor import extract_features
from homoglyph import (
    normalize_leet, normalize_homoglyphs, normalize_all,
    contains_at_trick, is_punycode, contains_hex_encoding,
    brand_impersonation_score, contains_confusable_unicode,
)

PASS = "[PASS]"
FAIL = "[FAIL]"
results = []

def check(name, condition):
    status = PASS if condition else FAIL
    results.append((status, name))
    print(f"  {status}  {name}")

print("=" * 62)
print("RPDS Enhanced Feature Extractor Smoke Test")
print("=" * 62)

# ── 1. Case normalization ─────────────────────────────────────────────────────
print("\n-- Zone 1: Case Normalization --")
f1 = extract_features("HTTPS://PAYPAL-SECURE-LOGIN.TK/VERIFY")
f2 = extract_features("https://paypal-secure-login.tk/verify")
check("Same features regardless of URL case (entropy)", abs(f1.entropy - f2.entropy) < 0.001)
check("Suspicious keyword detected case-insensitive (VERIFY)", f1.has_suspicious_keyword == 1)

# ── 2. Leet-speak brand impersonation ────────────────────────────────────────
print("\n-- Zone 2: Leet-Speak / Lookalike Brand Impersonation --")
check("normalize_leet: paypa1 → paypal", normalize_leet("paypa1") == "paypal")
check("normalize_leet: g00gle → google", normalize_leet("g00gle") == "google")
check("normalize_leet: @mazon → amazon", normalize_leet("@mazon") == "amazon")
score, brand = brand_impersonation_score("paypa1.secure-login.com")
check(f"paypa1 impersonation detected → brand={brand}", brand == "paypal")
f_leet = extract_features("http://paypa1.secure-login.xyz/account")
check("paypa1 feature: brand_impersonation>0", f_leet.brand_impersonation > 0)
check("paypa1 feature: has_suspicious_keyword", f_leet.has_suspicious_keyword == 1)
check("paypa1 feature: structural_risk>0.4", f_leet.structural_risk_score > 0.4)

# ── 3. @ trick ────────────────────────────────────────────────────────────────
print("\n-- Zone 3: @ Trick Detection --")
check("@ trick detected in http://google.com@evil.io", contains_at_trick("http://google.com@evil.io"))
f_at = extract_features("http://google.com@evil.io/login")
check("@ trick feature flag set", f_at.has_at_trick == 1)
check("@ trick raises structural risk", f_at.structural_risk_score > 0.3)

# ── 4. Punycode / IDN ─────────────────────────────────────────────────────────
print("\n-- Zone 4: Punycode / IDN --")
check("xn--pypal-4ve.com detected as punycode", is_punycode("xn--pypal-4ve.com"))
check("google.com NOT punycode", not is_punycode("google.com"))
f_idn = extract_features("http://xn--pypal-4ve.com/account/login")
check("IDN feature flag set", f_idn.has_punycode == 1)

# ── 5. Hex encoding ───────────────────────────────────────────────────────────
print("\n-- Zone 5: Hex-Encoded URL Obfuscation --")
check("%61%70%70%6c%65 detected as hex", contains_hex_encoding("http://%61%70%70%6c%65.com"))
f_hex = extract_features("http://example.com/%70%61%79%70%61%6c/login")
check("Hex encoding feature flag set", f_hex.has_hex_encoding == 1)

# ── 6. Cyrillic homoglyph ─────────────────────────────────────────────────────
print("\n-- Zone 6: Cyrillic Homoglyph Detection --")
cyrillic_domain = "p\u0430yp\u0430l.com"  # 'а' = Cyrillic
check("Cyrillic 'а' detected as confusable", contains_confusable_unicode(cyrillic_domain))
norm = normalize_homoglyphs(cyrillic_domain)
check(f"Cyrillic normalized: '{cyrillic_domain}' → '{norm}'", norm == "paypal.com")

# ── 7. Dot count excess ───────────────────────────────────────────────────────
print("\n-- Zone 7: Dot Count Excess --")
f_dots = extract_features("http://login.secure.paypal.com.update.evil.io/verify")
check(f"Dot count >4 (got {f_dots.dot_count})", f_dots.dot_count > 4)

# ── 8. Raw IP host ────────────────────────────────────────────────────────────
print("\n-- Zone 8: Raw IP as Hostname --")
f_ip = extract_features("http://192.168.1.100/admin/login.php")
check("Raw IP detected", f_ip.has_ip_host == 1)

# ── 9. Subdomain deception ────────────────────────────────────────────────────
print("\n-- Zone 9: Subdomain Deception --")
f_sd = extract_features("http://login.microsoft.com.secure-update.io/password/reset")
check("Subdomain deception: structural_risk>0.4", f_sd.structural_risk_score > 0.4)
check("Deep subdomain detected", f_sd.subdomain_depth >= 3)

# ── 10. Safe URL produces minimal false positives ──────────────────────────────
print("\n-- Zone 10: Safe URL (No False Positives) --")
f_safe = extract_features("https://www.google.com")
check("google.com: structural_risk < 0.3", f_safe.structural_risk_score < 0.3)
check("google.com: no brand impersonation", f_safe.brand_impersonation == 0.0)
check("google.com: no @ trick", f_safe.has_at_trick == 0)
check("google.com: no punycode", f_safe.has_punycode == 0)

# ── Summary ───────────────────────────────────────────────────────────────────
print("\n" + "=" * 62)
passed = sum(1 for s, _ in results if s == PASS)
failed = sum(1 for s, _ in results if s == FAIL)
print(f"RESULT: {passed}/{len(results)} PASSED  |  {failed} FAILED")
print("=" * 62)

if failed:
    print("\nFailed tests:")
    for s, n in results:
        if s == FAIL:
            print(f"  {n}")
    sys.exit(1)
else:
    print("All checks passed. Enhanced multi-layer detection is live.")
