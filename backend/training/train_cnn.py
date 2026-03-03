"""
RPDS – CNN Training Script
Trains CharCNN model on phishing URL dataset.
STANDALONE: never imported at inference time.
Run: python -m training.train_cnn
"""
from __future__ import annotations
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.metrics import roc_auc_score, classification_report

# Add parent to path so sibling imports work
sys.path.insert(0, str(Path(__file__).parent.parent))

import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset

import config
from engines.cnn_engine import CharCNN, tokenize_url
from training.dataset_utils import stratified_kfold_split

MODELS_DIR = config.MODELS_DIR
MODELS_DIR.mkdir(parents=True, exist_ok=True)
PROCESSED_DIR = config.BASE_DIR / "data" / "processed"


# ── Focal Loss ────────────────────────────────────────────────────────────────
class FocalLoss(nn.Module):
    def __init__(self, alpha: float = 0.25, gamma: float = 2.0) -> None:
        super().__init__()
        self.alpha = alpha
        self.gamma = gamma

    def forward(self, preds: torch.Tensor, targets: torch.Tensor) -> torch.Tensor:
        bce = nn.functional.binary_cross_entropy(preds, targets, reduction="none")
        pt = torch.exp(-bce)
        focal = self.alpha * (1 - pt) ** self.gamma * bce
        return focal.mean()


# ── Dataset ───────────────────────────────────────────────────────────────────
class URLDataset(Dataset):
    def __init__(self, urls: list[str], labels: list[int]) -> None:
        self.tokens = [tokenize_url(u) for u in urls]
        self.labels = labels

    def __len__(self) -> int:
        return len(self.labels)

    def __getitem__(self, idx: int):
        return (
            torch.tensor(self.tokens[idx], dtype=torch.long),
            torch.tensor(self.labels[idx], dtype=torch.float32),
        )


# ── Training Loop ─────────────────────────────────────────────────────────────
def train_one_epoch(model, loader, optimizer, criterion, device) -> float:
    model.train()
    total_loss = 0.0
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        optimizer.zero_grad()
        pred = model(x)
        loss = criterion(pred, y)
        loss.backward()
        optimizer.step()
        total_loss += loss.item()
    return total_loss / len(loader)


def evaluate(model, loader, device) -> tuple[float, np.ndarray, np.ndarray]:
    model.eval()
    all_preds, all_labels = [], []
    with torch.no_grad():
        for x, y in loader:
            x = x.to(device)
            pred = model(x).cpu().numpy()
            all_preds.extend(pred)
            all_labels.extend(y.numpy())
    return (
        roc_auc_score(all_labels, all_preds),
        np.array(all_preds),
        np.array(all_labels),
    )


def train(
    epochs: int = 30,
    batch_size: int = 256,
    lr: float = 1e-3,
    patience: int = 5,
    n_folds: int = 5,
    weight_decay: float = 1e-4,
) -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on: {device}")

    train_path = PROCESSED_DIR / "train.csv"
    test_path = PROCESSED_DIR / "test.csv"
    if not train_path.exists():
        print(f"ERROR: {train_path} not found. Run dataset_utils.py first.")
        sys.exit(1)

    df_train = pd.read_csv(train_path)
    df_test = pd.read_csv(test_path)

    best_global_auc = 0.0
    best_model_state = None

    for fold, (fold_train, fold_val) in enumerate(
        stratified_kfold_split(df_train, n_splits=n_folds)
    ):
        print(f"\n── Fold {fold + 1}/{n_folds} ──")
        train_ds = URLDataset(fold_train["url"].tolist(), fold_train["label"].tolist())
        val_ds = URLDataset(fold_val["url"].tolist(), fold_val["label"].tolist())
        train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True, num_workers=0)
        val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False, num_workers=0)

        model = CharCNN().to(device)
        optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=weight_decay)
        scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
            optimizer, mode="max", patience=2, factor=0.5, verbose=True
        )
        criterion = FocalLoss()

        best_val_auc = 0.0
        no_improve = 0

        for epoch in range(1, epochs + 1):
            train_loss = train_one_epoch(model, train_loader, optimizer, criterion, device)
            val_auc, _, _ = evaluate(model, val_loader, device)
            scheduler.step(val_auc)
            print(f"  Epoch {epoch:3d} | loss={train_loss:.4f} | val_auc={val_auc:.4f}")

            if val_auc > best_val_auc:
                best_val_auc = val_auc
                no_improve = 0
                if val_auc > best_global_auc:
                    best_global_auc = val_auc
                    best_model_state = {k: v.clone() for k, v in model.state_dict().items()}
            else:
                no_improve += 1
                if no_improve >= patience:
                    print(f"  Early stopping at epoch {epoch}.")
                    break

        print(f"  Best val AUC (fold {fold + 1}): {best_val_auc:.4f}")

    # Save best model
    if best_model_state is not None:
        save_path = MODELS_DIR / "cnn_model.pt"
        torch.save(best_model_state, save_path)
        print(f"\nBest model saved → {save_path} (global val AUC={best_global_auc:.4f})")

    # Final test evaluation
    if best_model_state is not None:
        final_model = CharCNN().to(device)
        final_model.load_state_dict(best_model_state)
        test_ds = URLDataset(df_test["url"].tolist(), df_test["label"].tolist())
        test_loader = DataLoader(test_ds, batch_size=batch_size, shuffle=False)
        test_auc, preds, labels = evaluate(final_model, test_loader, device)
        print(f"\nTest AUC: {test_auc:.4f}")
        binary_preds = (preds >= 0.5).astype(int)
        print(classification_report(labels, binary_preds, target_names=["Benign", "Phishing"]))


if __name__ == "__main__":
    train()
