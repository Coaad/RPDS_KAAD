"""
RPDS – Tree Model Training Script
Trains LightGBM (or RandomForest fallback) on structural URL features.
STANDALONE: never imported at inference time.
Run: python -m training.train_tree
"""
from __future__ import annotations
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score, classification_report
from sklearn.model_selection import cross_val_score

sys.path.insert(0, str(Path(__file__).parent.parent))

import config
import joblib
from feature_extractor import extract_features

MODELS_DIR = config.MODELS_DIR
MODELS_DIR.mkdir(parents=True, exist_ok=True)
PROCESSED_DIR = config.BASE_DIR / "data" / "processed"


def _extract_batch(df: pd.DataFrame) -> np.ndarray:
    """Extract structural features for all URLs in the DataFrame."""
    features = []
    for url in df["url"]:
        try:
            f = extract_features(url)
            features.append(f.to_feature_vector())
        except Exception:
            features.append([0.0] * 9)
    return np.array(features, dtype=np.float32)


def train() -> None:
    train_path = PROCESSED_DIR / "train.csv"
    test_path = PROCESSED_DIR / "test.csv"
    if not train_path.exists():
        print(f"ERROR: {train_path} not found. Run dataset_utils.py first.")
        sys.exit(1)

    df_train = pd.read_csv(train_path)
    df_test = pd.read_csv(test_path)

    print(f"Extracting features from {len(df_train)} training samples...")
    X_train = _extract_batch(df_train)
    y_train = df_train["label"].values
    X_test = _extract_batch(df_test)
    y_test = df_test["label"].values

    # Try LightGBM first, fall back to RF
    try:
        import lightgbm as lgb

        model = lgb.LGBMClassifier(
            n_estimators=500,
            learning_rate=0.05,
            num_leaves=63,
            max_depth=8,
            min_child_samples=20,
            subsample=0.8,
            colsample_bytree=0.8,
            reg_alpha=0.1,
            reg_lambda=0.1,
            n_jobs=-1,
            verbose=-1,
            random_state=42,
        )
        model_type = "LightGBM"
    except ImportError:
        from sklearn.ensemble import RandomForestClassifier
        model = RandomForestClassifier(
            n_estimators=300,
            max_depth=12,
            min_samples_leaf=10,
            n_jobs=-1,
            random_state=42,
        )
        model_type = "RandomForest"

    print(f"Training {model_type}...")

    # 5-fold cross-validation AUC
    cv_scores = cross_val_score(model, X_train, y_train, cv=5, scoring="roc_auc", n_jobs=-1)
    print(f"5-Fold CV AUC: {cv_scores.mean():.4f} ± {cv_scores.std():.4f}")

    # Final fit on all training data
    model.fit(X_train, y_train)

    # Test evaluation
    if hasattr(model, "predict_proba"):
        test_proba = model.predict_proba(X_test)[:, 1]
    else:
        test_proba = model.predict(X_test)

    test_auc = roc_auc_score(y_test, test_proba)
    print(f"Test AUC: {test_auc:.4f}")
    test_preds = (test_proba >= 0.5).astype(int)
    print(classification_report(y_test, test_preds, target_names=["Benign", "Phishing"]))

    save_path = MODELS_DIR / "tree_model.pkl"
    joblib.dump(model, save_path)
    print(f"\nTree model saved → {save_path}")

    meta = {
        "model_type": model_type,
        "cv_auc_mean": round(cv_scores.mean(), 4),
        "cv_auc_std": round(cv_scores.std(), 4),
        "test_auc": round(test_auc, 4),
    }
    (MODELS_DIR / "tree_meta.json").write_text(json.dumps(meta, indent=2))


if __name__ == "__main__":
    train()
