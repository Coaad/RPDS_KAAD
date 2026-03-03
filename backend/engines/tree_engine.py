"""
RPDS – Tree Engine (LightGBM / RandomForest fallback)
Loads serialized ensemble model at startup.
Input: 9-dim structural feature vector from feature_extractor.py
"""
from __future__ import annotations
from dataclasses import dataclass
from pathlib import Path

import numpy as np

import config
from logging_config import get_logger

logger = get_logger(__name__)

# ── Lazy imports ──────────────────────────────────────────────────────────────
try:
    import joblib
    _JOBLIB_AVAILABLE = True
except ImportError:
    _JOBLIB_AVAILABLE = False


@dataclass
class TreeResult:
    score: float = 0.5
    available: bool = False
    model_type: str = "none"


class TreeEngine:
    """
    Loads a trained LightGBM Booster or sklearn RandomForest.
    Both expose the same predict_proba interface via joblib.
    Falls back gracefully if model file is not found.
    """

    def __init__(self) -> None:
        self._model = None
        self._available: bool = False
        self._model_type: str = "none"

    def load(self, model_path: Path | None = None) -> None:
        if not _JOBLIB_AVAILABLE:
            logger.warning("tree_unavailable", reason="joblib not installed")
            return

        model_path = model_path or config.TREE_MODEL_PATH

        if not model_path.exists():
            logger.warning(
                "tree_model_not_found",
                path=str(model_path),
                hint="Run backend/training/train_tree.py to generate model.",
            )
            self._available = False
            return

        try:
            self._model = joblib.load(model_path)
            # Detect model type
            type_name = type(self._model).__name__
            self._model_type = (
                "lightgbm" if "Booster" in type_name
                else "lightgbm_sklearn" if "LGBMClassifier" in type_name
                else "randomforest" if "RandomForest" in type_name
                else "sklearn_ensemble"
            )
            self._available = True
            logger.info("tree_model_loaded", type=self._model_type, path=str(model_path))
        except Exception as exc:
            logger.error("tree_model_load_error", error=str(exc))
            self._available = False

    def predict(self, feature_vector: list[float]) -> TreeResult:
        """
        Predict phishing probability from structural feature vector.
        Returns TreeResult. Never raises.
        """
        if not self._available or self._model is None:
            return TreeResult(score=0.5, available=False, model_type=self._model_type)

        try:
            x = np.array([feature_vector], dtype=np.float32)

            # LightGBM native Booster uses predict() directly
            if self._model_type == "lightgbm":
                raw = self._model.predict(x)
                score = float(raw[0])
            else:
                # sklearn-compatible (LGBMClassifier, RandomForest, etc.)
                proba = self._model.predict_proba(x)
                # proba shape: (1, 2) → column 1 = phishing probability
                score = float(proba[0, 1])

            return TreeResult(
                score=round(score, 6),
                available=True,
                model_type=self._model_type,
            )
        except Exception as exc:
            logger.error("tree_predict_error", error=str(exc))
            return TreeResult(score=0.5, available=False, model_type=self._model_type)


# Singleton
tree_engine = TreeEngine()
