"""RPDS – Final engine verification with trained models"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))
os.chdir(os.path.join(os.path.dirname(__file__), "backend"))

from engines.cnn_engine import cnn_engine
from engines.tree_engine import tree_engine
from engines.whitelist_engine import whitelist_engine
from engines.blacklist_engine import blacklist_engine
from engines.orchestrator import KAADOrchestrator
from url_validator import validate_and_normalize
from feature_extractor import extract_features

whitelist_engine.load()
cnn_engine.load()
tree_engine.load()

cnn_ok  = getattr(cnn_engine, "_model", None) is not None
tree_ok = getattr(tree_engine, "_model", None) is not None

print("Engine status:")
print(f"  CNN   loaded={cnn_ok}   temp={getattr(cnn_engine, '_temperature', 'N/A')}")
print(f"  Tree  loaded={tree_ok}  type={getattr(tree_engine, 'model_type', '?')}")
print(f"  Whitelist domains={len(whitelist_engine._domains):,}")

orch = KAADOrchestrator(whitelist_engine, blacklist_engine, cnn_engine, tree_engine)

tests = [
    "https://www.google.com",
    "http://paypa1-secure-login.tk/account/verify",
    "http://secure-paypal-update-account.xyz/login",
    "https://github.com/torvalds/linux",
    "http://192.168.1.1/admin/login.php",
]

print("\nLIVE ENGINE TESTS:")
print("-" * 65)
for url_raw in tests:
    url   = validate_and_normalize(url_raw)
    feats = extract_features(url)
    r     = orch.analyze(url, feats)
    cnn_s  = r["engines"]["cnn"].get("score", "N/A")
    tree_s = r["engines"]["tree"].get("score", "N/A")
    print(f"[{r['final_verdict']:10s}] score={r['final_score']:.3f}  "
          f"cnn={str(cnn_s)[:5]}  tree={str(tree_s)[:5]}  "
          f"mode={r['mode']}")
    print(f"  {url_raw[:70]}")

print("\nALL ENGINE TESTS COMPLETE")
