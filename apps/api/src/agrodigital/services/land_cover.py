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
from rasterio.features import shapes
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


# Classes simplificadas para uso no pipeline Sentinel-2 (6 classes agregadas)
SIMPLIFIED_CLASSES: dict[str, tuple[str, str, str]] = {
    "dense_vegetation": ("Vegetação Densa", "#1B7A3D", "Florestas, matas nativas"),
    "grassland": ("Pastagem/Campo", "#7CB342", "Pastagens naturais/plantadas"),
    "cropland": ("Agricultura", "#F9A825", "Lavouras anuais/perenes"),
    "bare_soil": ("Solo Exposto", "#D4A843", "Áreas sem vegetação"),
    "water": ("Corpos d'Água", "#1565C0", "Lagos, rios, açudes"),
    "built_up": ("Área Construída", "#757575", "Edificações, estradas, silos"),
}

# Mapeamento MapBiomas -> classes simplificadas
MAPBIOMAS_TO_SIMPLIFIED: dict[int, str] = {
    1: "dense_vegetation",    # Floresta
    3: "dense_vegetation",    # Formação Savânica
    4: "dense_vegetation",    # Mangue
    5: "grassland",           # Formação Campestre
    9: "dense_vegetation",    # Silvicultura
    12: "grassland",          # Pastagem
    14: "cropland",           # Agricultura
    15: "cropland",           # Agricultura Perene
    18: "cropland",           # Mosaico de Usos
    19: "bare_soil",          # Área não vegetada
    20: "water",              # Corpo d'água
    25: "water",              # Não observado -> trata como água/desconhecido
    33: "water",              # Rio/Oceano
    36: "bare_soil",          # Praia/Duna
    48: "built_up",           # Infraestrutura Urbana
}


class LandCoverClassifier:
    """Classificador de cobertura do solo usando Random Forest com treino inline."""

    SIMPLIFIED_CLASSES = SIMPLIFIED_CLASSES
    MAPBIOMAS_TO_SIMPLIFIED = MAPBIOMAS_TO_SIMPLIFIED

    def __init__(self, settings: Settings, model_path: str | None = None):
        self.settings = settings
        self.model_path = Path(model_path or settings.model_dir) / "land_cover_rf.joblib"
        self._model: RandomForestClassifier | None = None
        self._load_or_train_model()

    def _load_or_train_model(self) -> None:
        """Carrega modelo treinado ou treina inline com dados sintéticos."""
        if self.model_path.exists():
            try:
                loaded = joblib.load(self.model_path)
                if isinstance(loaded, RandomForestClassifier):
                    self._model = loaded
                    return
            except Exception:
                pass
        # Treino inline com dados sintéticos balanceados
        X, y = self._generate_synthetic_training_data()
        self._model = RandomForestClassifier(
            n_estimators=100,
            max_depth=15,
            random_state=42,
            n_jobs=-1,
            class_weight="balanced",
        )
        self._model.fit(X, y)
        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self._model, self.model_path)

    def _generate_synthetic_training_data(self) -> tuple[np.ndarray, np.ndarray]:
        """Gera dados de treino sintéticos com perfis espectrais característicos por classe.
        
        Features: B02, B03, B04, B08, B11, B12, NDVI, NDWI (8 features)
        Classes: 6 classes simplificadas
        """
        np.random.seed(42)
        n_samples_per_class = 500
        n_features = 8
        n_classes = len(SIMPLIFIED_CLASSES)
        
        X = np.zeros((n_samples_per_class * n_classes, n_features), dtype=np.float32)
        y = np.zeros(n_samples_per_class * n_classes, dtype=int)
        
        class_names = list(SIMPLIFIED_CLASSES.keys())
        
        # Perfis espectrais médios característicos (refletância 0-1)
        # Ordem: B02(blue), B03(green), B04(red), B08(nir), B11(swir1), B12(swir2)
        spectral_profiles = {
            "dense_vegetation":  {"B02": 0.05, "B03": 0.07, "B04": 0.05, "B08": 0.45, "B11": 0.15, "B12": 0.10},
            "grassland":         {"B02": 0.08, "B03": 0.12, "B04": 0.10, "B08": 0.35, "B11": 0.20, "B12": 0.15},
            "cropland":          {"B02": 0.10, "B03": 0.14, "B04": 0.12, "B08": 0.30, "B11": 0.25, "B12": 0.20},
            "bare_soil":         {"B02": 0.15, "B03": 0.18, "B04": 0.20, "B08": 0.22, "B11": 0.30, "B12": 0.25},
            "water":             {"B02": 0.02, "B03": 0.02, "B04": 0.01, "B08": 0.01, "B11": 0.01, "B12": 0.01},
            "built_up":          {"B02": 0.12, "B03": 0.13, "B04": 0.14, "B08": 0.18, "B11": 0.22, "B12": 0.20},
        }
        
        # Variabilidade (desvio padrão) para cada banda por classe
        spectral_std = {
            "dense_vegetation":  {"B02": 0.02, "B03": 0.02, "B04": 0.02, "B08": 0.08, "B11": 0.05, "B12": 0.04},
            "grassland":         {"B02": 0.03, "B03": 0.03, "B04": 0.03, "B08": 0.07, "B11": 0.06, "B12": 0.05},
            "cropland":          {"B02": 0.04, "B03": 0.04, "B04": 0.04, "B08": 0.08, "B11": 0.07, "B12": 0.06},
            "bare_soil":         {"B02": 0.04, "B03": 0.04, "B04": 0.04, "B08": 0.05, "B11": 0.06, "B12": 0.05},
            "water":             {"B02": 0.01, "B03": 0.01, "B04": 0.01, "B08": 0.01, "B11": 0.01, "B12": 0.01},
            "built_up":          {"B02": 0.03, "B03": 0.03, "B04": 0.03, "B08": 0.04, "B11": 0.05, "B12": 0.04},
        }
        
        for i, cls_name in enumerate(class_names):
            start = i * n_samples_per_class
            end = (i + 1) * n_samples_per_class
            y[start:end] = i
            
            profile = spectral_profiles[cls_name]
            std = spectral_std[cls_name]
            
            # Gera bandas com ruído gaussiano
            for j, band in enumerate(["B02", "B03", "B04", "B08", "B11", "B12"]):
                X[start:end, j] = np.random.normal(profile[band], std[band], n_samples_per_class)
                X[start:end, j] = np.clip(X[start:end, j], 0, 1)
            
            # Calcula NDVI e NDWI
            red = X[start:end, 2]   # B04
            nir = X[start:end, 3]   # B08
            green = X[start:end, 1] # B03
            
            ndvi = (nir - red) / (nir + red + 1e-10)
            ndwi = (green - nir) / (green + nir + 1e-10)
            
            X[start:end, 6] = np.clip(ndvi, -1, 1)
            X[start:end, 7] = np.clip(ndwi, -1, 1)
        
        return X, y

    def predict_from_sentinel(
        self,
        sentinel_data: dict[str, np.ndarray],
        geometry: dict[str, Any],
    ) -> dict[str, Any]:
        """Classifica cobertura do solo a partir de bandas Sentinel-2 recortadas.
        
        Returns:
            dict com 'classes': lista de dicts com code, name, polygon (GeoJSON), confidence, area_ha
        """
        if self._model is None:
            self._load_or_train_model()
        assert self._model is not None
        
        # Extrai bandas necessárias
        required_bands = ["B02", "B03", "B04", "B08", "B11", "B12"]
        for band in required_bands:
            if band not in sentinel_data:
                raise ValueError(f"Banda {band} não encontrada nos dados Sentinel")
        
        blue = sentinel_data["B02"]
        green = sentinel_data["B03"]
        red = sentinel_data["B04"]
        nir = sentinel_data["B08"]
        swir1 = sentinel_data["B11"]
        swir2 = sentinel_data["B12"]
        
        # Calcula índices
        ndvi = np.divide(nir - red, nir + red, out=np.zeros_like(blue), where=(nir + red) != 0)
        ndwi = np.divide(green - nir, green + nir, out=np.zeros_like(blue), where=(green + nir) != 0)
        
        # Stack features: (H, W, 8)
        features = np.stack([blue, green, red, nir, swir1, swir2, ndvi, ndwi], axis=-1)
        h, w, c = features.shape
        
        # Flatten para predição
        features_flat = features.reshape(-1, c)
        valid_mask = ~np.isnan(features_flat).any(axis=1)
        
        if np.sum(valid_mask) == 0:
            return {"classes": [], "model_path": str(self.model_path)}
        
        # Predição + probabilidades
        predictions = self._model.predict(features_flat[valid_mask])
        probabilities = self._model.predict_proba(features_flat[valid_mask])
        max_probs = np.max(probabilities, axis=1)
        
        # Reconstrói mapa de classificação
        classification = np.full(h * w, -1, dtype=int)
        confidence_map = np.full(h * w, 0.0, dtype=np.float32)
        classification[valid_mask] = predictions
        confidence_map[valid_mask] = max_probs
        classification_map = classification.reshape(h, w)
        confidence_map = confidence_map.reshape(h, w)
        
        # Para cada classe presente: vetoriza polígonos via rasterio.features.shapes
        from affine import Affine
        from shapely.geometry import shape
        from shapely.ops import unary_union
        
        # Transform aproximada baseada na geometria (centroid)
        coords = geometry.get("coordinates", [[]])[0]
        if coords:
            lon = sum(c[0] for c in coords) / len(coords)
            lat = sum(c[1] for c in coords) / len(coords)
            # Resolução aproximada Sentinel-2 10m em graus
            pixel_size = 0.0001
            transform = Affine.translation(lon, lat) * Affine.scale(pixel_size, -pixel_size)
        else:
            transform = Affine.identity()
        
        classes_output = []
        class_names = list(SIMPLIFIED_CLASSES.keys())
        
        for cls_idx, cls_name in enumerate(class_names):
            # Máscara binária para esta classe
            class_mask = (classification_map == cls_idx)
            if not np.any(class_mask):
                continue
            
            # Vetoriza
            class_polys = []
            for geom_dict, value in shapes(class_mask.astype(np.uint8), mask=class_mask, transform=transform):
                if value == 1:
                    poly = shape(geom_dict)
                    if poly.is_valid and not poly.is_empty:
                        class_polys.append(poly)
            
            if not class_polys:
                continue
            
            # Filtro área mínima (0.01 ha ≈ 100m²)
            min_area_ha = 0.01
            # Conversão aproximada ha -> graus²
            deg2_per_ha = 0.0001 / max(0.1, abs(np.cos(np.radians(lat))))
            min_area_deg2 = min_area_ha * deg2_per_ha
            
            filtered = [p for p in class_polys if p.area >= min_area_deg2]
            if not filtered:
                continue
            
            # Union + simplify
            merged = unary_union(filtered)
            if merged.geom_type == "Polygon":
                merged = [merged]
            elif merged.geom_type == "MultiPolygon":
                merged = list(merged.geoms)
            else:
                continue
            
            simplified = [p.simplify(0.00001, preserve_topology=True) for p in merged]
            valid_polys = [p for p in simplified if p.is_valid and p.area >= min_area_deg2]
            
            if not valid_polys:
                continue
            
            # Confiança média para esta classe
            class_confidence_mask = (classification_map == cls_idx) & valid_mask.reshape(h, w)
            class_confidences = confidence_map[class_confidence_mask]
            mean_confidence = float(np.mean(class_confidences)) if len(class_confidences) > 0 else 0.5
            
            # Área total em hectares (aproximado via UTM no centroid)
            from shapely.ops import transform as shapely_transform
            from pyproj import Transformer
            utm_epsg = 32700 + int((lon + 180) / 6) + 1 if lat < 0 else 32600 + int((lon + 180) / 6) + 1
            transformer = Transformer.from_crs("EPSG:4326", f"EPSG:{utm_epsg}", always_xy=True)
            
            total_area_ha = 0.0
            for poly in valid_polys:
                projected = shapely_transform(transformer.transform, poly)
                total_area_ha += projected.area / 10000.0
            
            # GeoJSON do primeiro polígono (representativo) ou union
            if len(valid_polys) == 1:
                poly_geojson = valid_polys[0].__geo_interface__
            else:
                poly_geojson = unary_union(valid_polys).__geo_interface__
            
            classes_output.append({
                "code": cls_name,
                "name": SIMPLIFIED_CLASSES[cls_name][0],
                "polygon": poly_geojson,
                "confidence": round(mean_confidence, 3),
                "area_ha": round(total_area_ha, 3),
            })
        
        return {
            "classes": classes_output,
            "model_path": str(self.model_path),
        }

    def save_model(self, path: str | None = None) -> None:
        """Salva modelo treinado."""
        path = path or str(self.model_path)
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        if self._model is not None:
            joblib.dump(self._model, path)

    def train(
        self,
        X_train: np.ndarray,
        y_train: np.ndarray,
        X_val: np.ndarray | None = None,
        y_val: np.ndarray | None = None,
    ) -> dict[str, float]:
        """Treina modelo Random Forest com dados fornecidos."""
        from sklearn.ensemble import RandomForestClassifier
        from sklearn.metrics import accuracy_score, classification_report
        
        self._model = RandomForestClassifier(
            n_estimators=200,
            max_depth=20,
            min_samples_split=5,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
            class_weight="balanced",
        )
        
        self._model.fit(X_train, y_train)
        
        metrics = {}
        if X_val is not None and y_val is not None:
            y_pred = self._model.predict(X_val)
            metrics["accuracy"] = accuracy_score(y_val, y_pred)
            metrics["classification_report"] = classification_report(y_val, y_pred, output_dict=True)
        
        return metrics


def get_land_cover_classifier(settings: Settings) -> LandCoverClassifier:
    return LandCoverClassifier(settings)