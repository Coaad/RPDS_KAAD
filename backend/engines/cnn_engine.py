"""
RPDS – Char-CNN Engine
Loads trained PyTorch model once at startup.
Performs char-level URL embedding + multi-kernel convolution for phishing detection.
Model definition is shared between inference (here) and training (train_cnn.py).
"""
from __future__ import annotations
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np

import config
from logging_config import get_logger

logger = get_logger(__name__)

# ── Lazy PyTorch import ────────────────────────────────────────────────────────
try:
    import torch
    import torch.nn as nn
    _TORCH_AVAILABLE = True
except ImportError:
    _TORCH_AVAILABLE = False
    logger.warning("torch_not_installed", detail="CNN engine will be unavailable.")


# ── Model Definition ──────────────────────────────────────────────────────────
if _TORCH_AVAILABLE:

    class CharCNN(nn.Module):
        """
        Char-level CNN for URL phishing detection.
        Multi-kernel 1D convolution + global max pool + dense head.
        """

        def __init__(
            self,
            vocab_size: int = config.CNN_VOCAB_SIZE,
            embed_dim: int = config.CNN_EMBED_DIM,
            num_filters: int = config.CNN_FILTERS,
            kernel_sizes: list[int] = None,
            dropout: float = config.CNN_DROPOUT,
        ) -> None:
            super().__init__()
            kernel_sizes = kernel_sizes or config.CNN_KERNELS
            self.embedding = nn.Embedding(
                vocab_size + 1, embed_dim, padding_idx=0
            )
            self.convs = nn.ModuleList(
                [
                    nn.Conv1d(embed_dim, num_filters, kernel_size=k, padding=k // 2)
                    for k in kernel_sizes
                ]
            )
            self.dropout = nn.Dropout(dropout)
            conv_out = num_filters * len(kernel_sizes)
            self.fc1 = nn.Linear(conv_out, 256)
            self.fc2 = nn.Linear(256, 1)
            self.relu = nn.ReLU()

        def forward(self, x: "torch.Tensor") -> "torch.Tensor":
            # x: (batch, seq_len)
            emb = self.embedding(x)          # (batch, seq_len, embed_dim)
            emb = emb.transpose(1, 2)        # (batch, embed_dim, seq_len)
            pooled = []
            for conv in self.convs:
                c = self.relu(conv(emb))     # (batch, num_filters, L)
                p = c.max(dim=2).values      # (batch, num_filters) – global max pool
                pooled.append(p)
            cat = torch.cat(pooled, dim=1)   # (batch, num_filters * n_kernels)
            out = self.dropout(self.relu(self.fc1(cat)))
            return torch.sigmoid(self.fc2(out)).squeeze(-1)


# ── Tokenizer ─────────────────────────────────────────────────────────────────

def tokenize_url(url: str, max_len: int = config.CNN_MAX_LEN) -> list[int]:
    """
    ASCII char → index (1–127). Pad/truncate to max_len.
    Index 0 = padding.
    """
    indices = [min(ord(c), 127) for c in url[:max_len]]
    if len(indices) < max_len:
        indices += [0] * (max_len - len(indices))
    return indices


# ── Result ─────────────────────────────────────────────────────────────────────

@dataclass
class CNNResult:
    score: float = 0.5
    available: bool = False
    calibrated: bool = False


# ── Engine ─────────────────────────────────────────────────────────────────────

class CNNEngine:
    """
    Loads CharCNN model weights once at startup.
    Applies temperature scaling if calibration data is available.
    Inference is CPU-only, synchronous (fast enough for API latency targets).
    """

    def __init__(self) -> None:
        self._model: "CharCNN | None" = None
        self._temperature: float = 1.0
        self._available: bool = False
        self._device = "cpu"

    def load(
        self,
        model_path: Path | None = None,
        temperature_path: Path | None = None,
    ) -> None:
        if not _TORCH_AVAILABLE:
            logger.warning("cnn_unavailable", reason="torch not installed")
            return

        model_path = model_path or config.CNN_MODEL_PATH
        temperature_path = temperature_path or config.TEMPERATURE_PATH

        # Load temperature scalar
        if temperature_path.exists():
            try:
                data = json.loads(temperature_path.read_text())
                self._temperature = float(data.get("temperature", 1.0))
                logger.info("cnn_temperature_loaded", T=self._temperature)
            except Exception as exc:
                logger.warning("cnn_temperature_load_error", error=str(exc))

        if not model_path.exists():
            logger.warning(
                "cnn_model_not_found",
                path=str(model_path),
                hint="Run backend/training/train_cnn.py to generate model.",
            )
            self._available = False
            return

        try:
            self._model = CharCNN()
            state = torch.load(model_path, map_location=self._device, weights_only=True)
            self._model.load_state_dict(state)
            self._model.eval()
            self._available = True
            logger.info("cnn_model_loaded", path=str(model_path))
        except Exception as exc:
            logger.error("cnn_model_load_error", error=str(exc))
            self._available = False

    def predict(self, url: str) -> CNNResult:
        """Run inference. Never raises."""
        if not self._available or self._model is None:
            return CNNResult(score=0.5, available=False)
        try:
            tokens = tokenize_url(url)
            x = torch.tensor([tokens], dtype=torch.long)
            with torch.no_grad():
                raw_logit = self._model(x).item()

            # Temperature scaling: scale logits before sigmoid
            # raw_logit is already sigmoid output; invert → scale → re-apply
            import math
            eps = 1e-7
            logit = math.log(raw_logit / (1 - raw_logit + eps) + eps)
            scaled = torch.sigmoid(torch.tensor(logit / self._temperature)).item()

            return CNNResult(
                score=round(float(scaled), 6),
                available=True,
                calibrated=self._temperature != 1.0,
            )
        except Exception as exc:
            logger.error("cnn_predict_error", error=str(exc))
            return CNNResult(score=0.5, available=False)


# Singleton
cnn_engine = CNNEngine()
