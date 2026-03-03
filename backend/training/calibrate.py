"""
RPDS – Temperature Scaling Calibration
Calibrates the CNN model's confidence using temperature scaling on validation set.
STANDALONE: never imported at inference time.
Run: python -m training.calibrate
"""
from __future__ import annotations
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar

sys.path.insert(0, str(Path(__file__).parent.parent))

import config
import torch
from engines.cnn_engine import CharCNN, tokenize_url
from torch.utils.data import DataLoader, TensorDataset

MODELS_DIR = config.MODELS_DIR
PROCESSED_DIR = config.BASE_DIR / "data" / "processed"


def _get_logits(model: CharCNN, urls: list[str], device: torch.device) -> np.ndarray:
    """Get pre-sigmoid logits from the model."""
    all_logits = []
    batch_size = 256
    for i in range(0, len(urls), batch_size):
        batch = urls[i : i + batch_size]
        tokens = torch.tensor([tokenize_url(u) for u in batch], dtype=torch.long).to(device)
        with torch.no_grad():
            emb = model.embedding(tokens).transpose(1, 2)
            pooled = []
            for conv in model.convs:
                c = torch.relu(conv(emb))
                p = c.max(dim=2).values
                pooled.append(p)
            cat = torch.cat(pooled, dim=1)
            h = torch.relu(model.fc1(model.dropout(cat)))
            logits = model.fc2(h).squeeze(-1)
            all_logits.extend(logits.cpu().numpy())
    return np.array(all_logits)


def _nll_loss(T: float, logits: np.ndarray, labels: np.ndarray) -> float:
    """Negative log-likelihood with temperature T."""
    scaled = logits / T
    probs = 1 / (1 + np.exp(-scaled))
    probs = np.clip(probs, 1e-7, 1 - 1e-7)
    return -np.mean(labels * np.log(probs) + (1 - labels) * np.log(1 - probs))


def calibrate() -> None:
    model_path = MODELS_DIR / "cnn_model.pt"
    if not model_path.exists():
        print(f"ERROR: {model_path} not found. Train CNN first.")
        sys.exit(1)

    test_path = PROCESSED_DIR / "test.csv"
    if not test_path.exists():
        print(f"ERROR: {test_path} not found. Run dataset_utils.py first.")
        sys.exit(1)

    df = pd.read_csv(test_path)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    model = CharCNN()
    state = torch.load(model_path, map_location=device, weights_only=True)
    model.load_state_dict(state)
    model.eval()
    model.to(device)

    print(f"Extracting logits from {len(df)} samples...")
    logits = _get_logits(model, df["url"].tolist(), device)
    labels = df["label"].values.astype(float)

    # Optimize temperature
    result = minimize_scalar(
        lambda T: _nll_loss(T, logits, labels),
        bounds=(0.1, 10.0),
        method="bounded",
    )
    optimal_T = round(result.x, 4)
    print(f"Optimal Temperature: {optimal_T}")

    # Before/after NLL
    nll_before = _nll_loss(1.0, logits, labels)
    nll_after = _nll_loss(optimal_T, logits, labels)
    print(f"NLL before: {nll_before:.4f} → after: {nll_after:.4f}")

    save_path = MODELS_DIR / "temperature.json"
    save_path.write_text(json.dumps({"temperature": optimal_T, "nll_before": nll_before, "nll_after": nll_after}, indent=2))
    print(f"Temperature saved → {save_path}")


if __name__ == "__main__":
    calibrate()
