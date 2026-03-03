"""
RPDS – Dataset Utilities
Prepares raw phishing URL datasets for training.
Supports PhishTank CSV and UCI Phishing URL formats.
Run: python -m training.dataset_utils
"""
from __future__ import annotations
import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.utils import resample

DATA_DIR = Path(__file__).parent.parent / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)


def _url_hash(url: str) -> str:
    return hashlib.md5(url.lower().strip().encode()).hexdigest()


def load_and_clean(
    csv_path: Path,
    url_col: str = "url",
    label_col: str = "label",
    phishing_value=1,
) -> pd.DataFrame:
    """
    Load CSV dataset, standardize columns, deduplicate, and return clean DataFrame.
    label: 1 = phishing, 0 = benign
    """
    print(f"Loading {csv_path} ...")
    df = pd.read_csv(csv_path)

    # Normalize column names
    df.columns = [c.strip().lower() for c in df.columns]
    if url_col not in df.columns or label_col not in df.columns:
        raise ValueError(
            f"Expected columns '{url_col}' and '{label_col}'. "
            f"Found: {list(df.columns)}"
        )

    df = df.rename(columns={url_col: "url", label_col: "label"})
    df = df[["url", "label"]].copy()

    # Normalize labels to 0/1
    df["label"] = (df["label"] == phishing_value).astype(int)

    # Drop nulls
    df = df.dropna(subset=["url"])
    df["url"] = df["url"].astype(str).str.strip()
    df = df[df["url"].str.len() > 3]

    # Deduplicate by URL hash
    df["_hash"] = df["url"].apply(_url_hash)
    df = df.drop_duplicates(subset=["_hash"]).drop(columns=["_hash"])

    print(
        f"After cleaning: {len(df)} samples "
        f"(phishing={df['label'].sum()}, benign={(df['label']==0).sum()})"
    )
    return df.reset_index(drop=True)


def balance_classes(df: pd.DataFrame, random_state: int = 42) -> pd.DataFrame:
    """Oversample minority class to match majority class count."""
    majority = df[df["label"] == df["label"].value_counts().idxmax()]
    minority = df[df["label"] != df["label"].value_counts().idxmax()]
    minority_upsampled = resample(
        minority,
        replace=True,
        n_samples=len(majority),
        random_state=random_state,
    )
    balanced = pd.concat([majority, minority_upsampled]).sample(
        frac=1, random_state=random_state
    )
    print(f"After balancing: {len(balanced)} samples each class = {len(majority)}")
    return balanced.reset_index(drop=True)


def stratified_kfold_split(
    df: pd.DataFrame,
    n_splits: int = 5,
    random_state: int = 42,
):
    """Yield (train_df, val_df) tuples for k-fold CV."""
    skf = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=random_state)
    for fold, (train_idx, val_idx) in enumerate(skf.split(df, df["label"])):
        print(f"Fold {fold + 1}/{n_splits}: train={len(train_idx)}, val={len(val_idx)}")
        yield df.iloc[train_idx].reset_index(drop=True), df.iloc[val_idx].reset_index(drop=True)


def prepare_and_save(
    csv_path: Path,
    url_col: str = "url",
    label_col: str = "label",
    phishing_value=1,
    test_size: float = 0.15,
    random_state: int = 42,
) -> dict:
    """
    Full pipeline: load → clean → balance → train/test split → save to processed/.
    Returns paths dict.
    """
    df = load_and_clean(csv_path, url_col, label_col, phishing_value)
    df = balance_classes(df, random_state)

    train_df, test_df = train_test_split(
        df, test_size=test_size, stratify=df["label"], random_state=random_state
    )
    train_path = PROCESSED_DIR / "train.csv"
    test_path = PROCESSED_DIR / "test.csv"
    train_df.to_csv(train_path, index=False)
    test_df.to_csv(test_path, index=False)
    print(f"Saved train ({len(train_df)}) → {train_path}")
    print(f"Saved test  ({len(test_df)}) → {test_path}")

    meta = {
        "train_size": len(train_df),
        "test_size": len(test_df),
        "phishing_ratio_train": round(train_df["label"].mean(), 4),
        "train_path": str(train_path),
        "test_path": str(test_path),
    }
    (PROCESSED_DIR / "metadata.json").write_text(json.dumps(meta, indent=2))
    return meta


if __name__ == "__main__":
    import sys
    if len(sys.argv) < 2:
        print("Usage: python -m training.dataset_utils <path_to_raw.csv> [url_col] [label_col] [phishing_value]")
        print("Example: python -m training.dataset_utils data/raw/phishing.csv url label 1")
        sys.exit(1)
    path = Path(sys.argv[1])
    ucol = sys.argv[2] if len(sys.argv) > 2 else "url"
    lcol = sys.argv[3] if len(sys.argv) > 3 else "label"
    pval = int(sys.argv[4]) if len(sys.argv) > 4 else 1
    meta = prepare_and_save(path, ucol, lcol, pval)
    print("Dataset prepared:", meta)
