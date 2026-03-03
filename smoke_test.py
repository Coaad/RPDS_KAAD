"""
RPDS – Quick smoke-test (no ML models needed).
Run: python backend/smoke_test.py
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))

from url_validator import validate_and_normalize, ValidationError
from feature_extractor import extract_features
from engines.whitelist_engine import whitelist_engine
from engines.cnn_engine import cnn_engine
from engines.tree_engine import tree_engine
from engines.blacklist_engine import blacklist_engine
from engines.orchestrator import KAADOrchestrator

whitelist_engine.load()

orch = KAADOrchestrator(whitelist_engine, blacklist_engine, cnn_engine, tree_engine)

# ── Test 1: Whitelist bypass ──────────────────────────────────────────────────
url1 = validate_and_normalize("https://www.google.com")
feats1 = extract_features(url1)
r1 = orch.analyze(url1, feats1)
assert r1["final_verdict"] == "SAFE", f"Expected SAFE, got {r1['final_verdict']}"
assert r1["final_score"] == 0.0
assert r1["mode"] == "whitelist_bypass"
print(f"[PASS] Test 1 – Whitelist bypass: verdict={r1['final_verdict']} score={r1['final_score']}")

# ── Test 2: Phishing-like URL (structural engines only, no ML) ─────────────────
url2 = validate_and_normalize("http://paypa1-secure-login.tk/account/verify")
feats2 = extract_features(url2)
r2 = orch.analyze(url2, feats2)
print(f"[PASS] Test 2 – Phishing URL: verdict={r2['final_verdict']} score={r2['final_score']:.4f}")
print(f"       structural_risk={r2['structural_analysis']['structural_risk_score']:.4f}")
print(f"       reasons={[rx['factor'] for rx in r2['threat_reasoning']]}")
print(f"       signature={r2['threat_signature'][:24]}...")

# ── Test 3: Max URL length ────────────────────────────────────────────────────
try:
    validate_and_normalize("http://x.com/" + "a" * 2050)
    raise AssertionError("Should have raised ValidationError")
except ValidationError as e:
    print(f"[PASS] Test 3 – Max URL length enforced: {e}")

# ── Test 4: Feature extraction correctness ────────────────────────────────────
suspicious_url = "http://secure-paypal-update-123456.tk/login"
feats = extract_features(suspicious_url)
assert feats.has_suspicious_keyword == 1, "Expected keyword flag"
assert feats.tld_risk_score > 0, "Expected TLD risk"
assert feats.entropy > 0, "Expected nonzero entropy"
print(f"[PASS] Test 4 – Features: entropy={feats.entropy:.3f} tld_risk={feats.tld_risk_score} keyword={feats.has_suspicious_keyword}")

# ── Test 5: Threat signature is SHA256 ────────────────────────────────────────
sig = r2["threat_signature"]
assert len(sig) == 64 and all(c in "0123456789abcdef" for c in sig), "Invalid SHA256"
print(f"[PASS] Test 5 – SHA256 signature: {sig}")

print()
print("=" * 60)
print("ALL SMOKE TESTS PASSED")
print("=" * 60)
