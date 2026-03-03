"""
RPDS – Decision Threshold Tuning
Finds optimal classification threshold via ROC analysis.
Maximizes Youden's J statistic (sensitivity + specificity - 1).
STANDALONE: never imported at inference time.
Run: python -m training.tune_threshold
"""
from __future__ import annotations
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import roc_curve, classification_report, roc_auc_score

sys.path.insert(0, str(Path(__file__).parent.parent))

import config
import torch
from engines.cnn_engine import CharCNN, tokenize_url, CNNEngine
from engines.tree_engine import TreeEngine
from feature_extractor import extract_features

MODELS_DIR = config.MODELS_DIR
PROCESSED_DIR = config.BASE_DIR / "data" / "processed"


def _ensemble_scores(df: pd.DataFrame) -> np.ndarray:
    """Get final ensemble scores for all URLs in df."""
    device = torch.device("cpu")

    # Load CNN
    cnn_eng = CNNEngine()
    cnn_eng.load()

    # Load tree
    tree_eng = TreeEngine()
    tree_eng.load()

    scores = []
    for url in df["url"]:
        try:
            url = str(url).strip()
            features = extract_features(url)
            cnn_r = cnn_eng.predict(url)
            tree_r = tree_eng.predict(features.to_feature_vector())

            # Simple weighted average (no blacklist during calibration)
            avail_w = (
                (config.WEIGHT_CNN if cnn_r.available else 0)
                + (config.WEIGHT_TREE if tree_r.available else 0)
            )
            if avail_w <= 0:
                scores.append(0.5)
                continue
            s = (
                (config.WEIGHT_CNN / avail_w * cnn_r.score if cnn_r.available else 0)
                + (config.WEIGHT_TREE / avail_w * tree_r.score if tree_r.available else 0)
            )
            scores.append(s)
        except Exception:
            scores.append(0.5)

    return np.array(scores)


def tune() -> None:
    test_path = PROCESSED_DIR / "test.csv"
    if not test_path.exists():
        print(f"ERROR: {test_path} not found. Run dataset_utils.py first.")
        sys.exit(1)

    df = pd.read_csv(test_path)
    print(f"Computing ensemble scores on {len(df)} samples...")
    scores = _ensemble_scores(df)
    labels = df["label"].values

    auc = roc_auc_score(labels, scores)
    print(f"Ensemble ROC-AUC: {auc:.4f}")

    fpr, tpr, thresholds = roc_curve(labels, scores)
    # Youden's J
    j_scores = tpr - fpr
    best_idx = np.argmax(j_scores)
    best_threshold = float(thresholds[best_idx])
    best_j = float(j_scores[best_idx])

    print(f"Optimal threshold (Youden's J={best_j:.4f}): {best_threshold:.4f}")

    # Report at best threshold
    preds = (scores >= best_threshold).astype(int)
    print("\nClassification Report at optimal threshold:")
    print(classification_report(labels, preds, target_names=["Benign", "Phishing"]))

    save_path = MODELS_DIR / "threshold.json"
    save_path.write_text(json.dumps({
        "threshold": round(best_threshold, 4),
        "youden_j": round(best_j, 4),
        "roc_auc": round(auc, 4),
    }, indent=2))
    print(f"Threshold saved → {save_path}")


if __name__ == "__main__":
    tune()
