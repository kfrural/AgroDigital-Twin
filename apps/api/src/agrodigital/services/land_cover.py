"""Serviço de classificação de cobertura e uso do solo.

Usa modelo Random Forest treinado com dados de referência.
Indicadores de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier

from agrodigital.config import Settings


@dataclass
class LandCoverClass:
    """Classe de cobertura do solo."""
    code: int
    name: str
    color: str  # hex color
    description: str


# Classes padrão baseadas na legenda MapBiomas / Coleção 8
LAND_COVER_CLASSES: dict[int, LandCoverClass] = {
    1: LandCoverClass(1, "Floresta", "#129912", "Formação florestal natural"),
    3: LandCoverClass(3, "Formação Savânica", "#32CD32", "Cerrado, savana"),
    4: LandCoverClass(4, "Mangue", "#006400", "Manguezal"),
    5: LandCoverClass(5, "Formação Campestre", "#8FBC8F", "Campos naturais"),
    9: LandCoverClass(9, "Silvicultura", "#4B8A2E", "Plantações florestais"),
    12: LandCoverClass(12, "Pastagem", "#F5E6A0", "Pastagem plantada ou natural"),
    14: LandCoverClass(14, "Agricultura", "#E8D87A", "Lavouras anuais e perenes"),
    15: LandCoverClass(15, "Agricultura Perene", "#D8C85A", "Café, citros, etc."),
    18: LandCoverClass(18, "Mosaico de Usos", "#E8D8B0", "Mosaico agricultura/pastagem"),
    19: LandCoverClass(19, "Área não vegetada", "#C0C0C0", "Solo exposto, rochas"),
    20: LandCoverClass(20, "Corpo d'água", "#0066CC", "Rios, lagos, reservatórios"),
    25: LandCoverClass(25, "Não observado", "#FFFFFF", "Nuvem, sombra, sem dado"),
    33: LandCoverClass(33, "Rio/Oceano", "#0033CC", "Corpos d'água naturais"),
    36: LandCoverClass(36, "Praia/Duna", "#F5DEB3", "Dunas, praias"),
    48: LandCoverClass(48, "Infraestrutura Urbana", "#FF0000", "Área urbanizada"),
    }


class LandCoverClassifier:
    """Classificador de cobertura do solo usando Random Forest."""

    def __init__(self, settings: Settings, model_path: str | None = None):
        self.settings = settings
        self.model: RandomForestClassifier
        self.model_path = model_path or str(
            Path(settings.model_dir) / "land_cover_rf.joblib"
        )
        self.classes = sorted(LAND_COVER_CLASSES.keys())
        self.is_trained_model = False
        self._load_model()

    def _load_model(self) -> None:
        """Carrega modelo treinado; sem modelo, mantém classificador não treinado."""
        model_path = Path(self.model_path)
        if model_path.exists():
            try:
                loaded = joblib.load(model_path)
                if isinstance(loaded, RandomForestClassifier):
                    self.model = loaded
                    self.is_trained_model = True
                    return
            except Exception:
                pass
        self.model = RandomForestClassifier(n_estimators=1, random_state=42)
        self.is_trained_model = False

    def predict_from_sentinel(
        self,
        sentinel_data: dict[str, np.ndarray],
        geometry: dict[str, Any],
    ) -> dict[str, Any]:
        """Classifica cobertura do solo a partir de bandas Sentinel-2 reais."""
        if not self.is_trained_model:
            raise ValueError(
                "Modelo de classificação não treinado. Execute POST /land-cover/train "
                "com amostras rotuladas antes de classificar."
            )
        assert self.model is not None
        base = sentinel_data["B02"]
        red = sentinel_data["B04"]
        nir = sentinel_data["B08"]
        green = sentinel_data["B03"]
        swir1 = sentinel_data["B11"]
        swir2 = sentinel_data["B12"]
        blue = sentinel_data["B02"]

        ndvi = np.divide(nir - red, nir + red, out=np.zeros_like(base), where=(nir + red) != 0)
        ndwi = np.divide(green - nir, green + nir, out=np.zeros_like(base), where=(green + nir) != 0)
        ndbi = np.divide(swir1 - nir, swir1 + nir, out=np.zeros_like(base), where=(swir1 + nir) != 0)
        mndwi = np.divide(green - swir1, green + swir1, out=np.zeros_like(base), where=(green + swir1) != 0)

        features = np.stack(
            [blue, green, red, nir, swir1, swir2, ndvi, ndwi, ndbi, mndwi],
            axis=-1,
        )
        
        # Flatten para predição
        h, w, c = features.shape
        features_flat = features.reshape(-1, c)
        
        # Máscara de pixels válidos (não NaN)
        valid_mask = ~np.isnan(features_flat).any(axis=1)
        
        if np.sum(valid_mask) == 0:
            return self._empty_result()
        
        # Predição
        predictions = self.model.predict(features_flat[valid_mask])
        
        # Reconstrói mapa de classificação
        classification = np.full(h * w, 25, dtype=np.uint8)  # 25 = não observado
        classification[valid_mask] = predictions
        classification_map = classification.reshape(h, w)
        
        # Calcula área por classe
        class_counts = np.bincount(predictions, minlength=max(self.classes)+1)
        total_pixels = np.sum(class_counts)
        class_areas = {}
        for cls_code, count in enumerate(class_counts):
            if count > 0 and cls_code in LAND_COVER_CLASSES:
                cls_info = LAND_COVER_CLASSES[cls_code]
                class_areas[cls_code] = {
                    "name": cls_info.name,
                    "color": cls_info.color,
                    "pixels": int(count),
                    "percentage": round(count / total_pixels * 100, 2),
                }
        
        return {
            "classification_map": classification_map.tolist(),
            "class_areas": class_areas,
            "total_pixels": int(total_pixels),
            "metadata": {
                "model_version": "1.0",
                "classified_at": datetime.now(timezone.utc).isoformat(),
                "classes_used": self.classes,
                "disclaimer": (
                    "Classificação estimada com modelo supervisionado; validar em campo. "
                    "Não afirma diagnóstico ou regularização."
                ),
            },
        }

    def _empty_result(self) -> dict[str, Any]:
        return {
            "classification_map": [],
            "class_areas": {},
            "total_pixels": 0,
            "metadata": {
                "model_version": "1.0",
                "classified_at": datetime.now(timezone.utc).isoformat(),
                "classes_used": self.classes,
                "disclaimer": (
                    "Classificação estimada com modelo supervisionado; validar em campo. "
                    "Não afirma diagnóstico ou regularização."
                ),
            },
        }

    def save_model(self, path: str | None = None) -> None:
        """Salva modelo treinado."""
        path = path or self.model_path
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self.model, path)

    def train(
        self,
        X_train: np.ndarray,
        y_train: np.ndarray,
        X_val: np.ndarray | None = None,
        y_val: np.ndarray | None = None,
    ) -> dict[str, float]:
        """Treina modelo Random Forest."""
        from sklearn.ensemble import RandomForestClassifier
        from sklearn.metrics import accuracy_score, classification_report
        
        self.model = RandomForestClassifier(
            n_estimators=200,
            max_depth=20,
            min_samples_split=5,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
            class_weight="balanced",
        )
        
        self.model.fit(X_train, y_train)
        
        metrics = {}
        if X_val is not None and y_val is not None:
            y_pred = self.model.predict(X_val)
            metrics["accuracy"] = accuracy_score(y_val, y_pred)
            metrics["classification_report"] = classification_report(y_val, y_pred, output_dict=True)
        
        return metrics


def get_land_cover_classifier(settings: Settings) -> LandCoverClassifier:
    return LandCoverClassifier(settings)