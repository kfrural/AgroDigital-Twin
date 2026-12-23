"""Serviço de previsão de safra por talhão usando Gradient Boosting.

Usa dados que o produtor já tem: histórico de colheita, laudos de solo,
indicadores climáticos e NDVI. Não requer sensores caros.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from json import dumps, loads
from pathlib import Path
from typing import Any
from uuid import UUID

import joblib
import numpy as np
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.config import Settings
from agrodigital.models import Indicator, TerritoryElement


class ModelNotTrainedError(RuntimeError):
    pass


@dataclass
class CropPredictionFeatures:
    historical_yield_mean: float = 0.0
    historical_yield_std: float = 0.0
    historical_yield_trend: float = 0.0
    years_of_data: int = 0
    soil_ph: float | None = None
    soil_phosphorus: float | None = None
    soil_potassium: float | None = None
    soil_organic_matter: float | None = None
    soil_ctc: float | None = None
    soil_base_saturation: float | None = None
    zarc_risk_level: int | None = None
    accumulated_rainfall_mm: float | None = None
    avg_temperature_c: float | None = None
    water_deficit_mm: float | None = None
    frost_risk_days: int | None = None
    heat_stress_days: int | None = None
    ndvi_mean: float | None = None
    ndvi_std: float | None = None
    ndvi_trend: float | None = None
    ndvi_min: float | None = None
    fertilizer_n_kg_ha: float | None = None
    fertilizer_p2o5_kg_ha: float | None = None
    fertilizer_k2o_kg_ha: float | None = None
    lime_t_ha: float | None = None
    irrigation_mm: float | None = None
    planting_date_day_of_year: int | None = None
    cultivar_cycle_days: int | None = None
    plant_population: int | None = None
    area_ha: float = 0.0
    soil_type: str | None = None
    topography: str | None = None
    pest_incidence_score: float | None = None
    disease_incidence_score: float | None = None


@dataclass
class CropPredictionResult:
    element_id: UUID
    predicted_yield_kg_ha: float
    yield_confidence_interval: tuple[float, float]
    yield_percentile_5: float
    yield_percentile_95: float
    probability_below_average: float
    feature_importance: dict[str, float]
    risk_factors: list[dict[str, Any]]
    model_version: str
    predicted_at: datetime
    explanation: str
    residual_std: float
    disclaimer: str


MODEL_DISCLAIMER = (
    "Estimativa estatística de apoio ao acompanhamento da safra, calculada com "
    "dados históricos observados e validados. Não é laudo, garantia de "
    "produtividade nem substitui vistoria e consultoria agronômica."
)


class CropPredictionService:
    def __init__(self, settings: Settings, session: Session):
        self.settings = settings
        self.session = session
        self.model: GradientBoostingRegressor | None = None
        self.model_metadata: dict[str, Any] | None = None
        self.model_path = Path(getattr(settings, "model_dir", "data/models")) / "crop_prediction_gbr.joblib"
        self.metadata_path = self.model_path.with_suffix(".json")
        self.feature_names = [
            "historical_yield_mean",
            "historical_yield_std",
            "historical_yield_trend",
            "years_of_data",
            "soil_ph",
            "soil_phosphorus",
            "soil_potassium",
            "soil_organic_matter",
            "soil_ctc",
            "soil_base_saturation",
            "zarc_risk_level",
            "accumulated_rainfall_mm",
            "avg_temperature_c",
            "water_deficit_mm",
            "frost_risk_days",
            "heat_stress_days",
            "ndvi_mean",
            "ndvi_std",
            "ndvi_trend",
            "ndvi_min",
            "fertilizer_n_kg_ha",
            "fertilizer_p2o5_kg_ha",
            "fertilizer_k2o_kg_ha",
            "lime_t_ha",
            "irrigation_mm",
            "planting_date_day_of_year",
            "cultivar_cycle_days",
            "plant_population",
            "area_ha",
            "soil_type_hash",
            "topography_hash",
            "pest_incidence_score",
            "disease_incidence_score",
        ]
        self._load_model()

    def _load_model(self) -> None:
        if not (self.model_path.exists() and self.metadata_path.exists()):
            return
        try:
            loaded = joblib.load(self.model_path)
            metadata = loads(self.metadata_path.read_text(encoding="utf-8"))
            if isinstance(loaded, GradientBoostingRegressor) and isinstance(metadata, dict):
                if metadata.get("feature_names") == self.feature_names and float(
                    metadata.get("residual_std", 0)
                ) > 0:
                    self.model = loaded
                    self.model_metadata = metadata
        except Exception:
            self.model = None
            self.model_metadata = None

    def _extract_features(self, element: TerritoryElement) -> CropPredictionFeatures:
        now = datetime.now(timezone.utc)
        yield_indicators = self.session.scalars(
            select(Indicator)
            .where(
                Indicator.property_id == element.property_id,
                Indicator.element_id == element.id,
                Indicator.code == "YIELD",
                Indicator.computed_at >= now.replace(year=now.year - 5),
            )
            .order_by(Indicator.computed_at)
        ).all()
        yield_values = [float(i.value) for i in yield_indicators if i.value is not None]

        if yield_values:
            yield_mean = float(np.mean(yield_values))
            yield_std = float(np.std(yield_values)) if len(yield_values) > 1 else 0.0
            if len(yield_values) > 1:
                x = np.arange(len(yield_values), dtype=float)
                yield_trend = float(np.polyfit(x, np.array(yield_values, dtype=float), 1)[0])
            else:
                yield_trend = 0.0
        else:
            yield_mean = 0.0
            yield_std = 0.0
            yield_trend = 0.0

        soil_indicators = self.session.scalars(
            select(Indicator)
            .where(
                Indicator.property_id == element.property_id,
                Indicator.element_id == element.id,
                Indicator.code.in_(["SOIL_PH", "SOIL_P", "SOIL_K", "SOIL_OM", "SOIL_CTC", "SOIL_V"]),
            )
            .order_by(Indicator.computed_at.desc())
        ).all()
        soil_data: dict[str, float] = {}
        for ind in soil_indicators:
            if ind.code not in soil_data and ind.value is not None:
                soil_data[ind.code] = float(ind.value)

        climate_indicators = self.session.scalars(
            select(Indicator)
            .where(
                Indicator.property_id == element.property_id,
                Indicator.code.in_(["RAINFALL", "TEMPERATURE", "ET0", "DEFICIT"]),
                Indicator.computed_at >= now - timedelta(days=365),
            )
            .order_by(Indicator.computed_at.desc())
        ).all()
        rain_values = [float(i.value) for i in climate_indicators if i.code == "RAINFALL" and i.value is not None]
        temp_values = [float(i.value) for i in climate_indicators if i.code == "TEMPERATURE" and i.value is not None]
        deficit_values = [float(i.value) for i in climate_indicators if i.code == "DEFICIT" and i.value is not None]

        ndvi_indicators = self.session.scalars(
            select(Indicator)
            .where(
                Indicator.property_id == element.property_id,
                Indicator.element_id == element.id,
                Indicator.code == "NDVI",
                Indicator.computed_at >= now - timedelta(days=730),
            )
            .order_by(Indicator.computed_at)
        ).all()
        ndvi_values = [float(i.value) for i in ndvi_indicators if i.value is not None]
        ndvi_mean = float(np.mean(ndvi_values)) if ndvi_values else None
        ndvi_std = float(np.std(ndvi_values)) if len(ndvi_values) > 1 else None
        ndvi_trend = None
        ndvi_min = float(np.min(ndvi_values)) if ndvi_values else None
        if len(ndvi_values) > 1:
            x = np.arange(len(ndvi_values), dtype=float)
            ndvi_trend = float(np.polyfit(x, np.array(ndvi_values, dtype=float), 1)[0])

        area_ha = 0.0
        try:
            from geoalchemy2 import WKBElement
            from geoalchemy2.shape import to_shape

            geometry = element.geometry
            if isinstance(geometry, WKBElement):
                geom = to_shape(geometry)
                # Aproximação grosseira em hectares para evitar dependência de projeção aqui.
                # O valor real deve vir de cálculo métrico no pipeline de geometria.
                area_ha = float(abs(geom.area) * 11132.0 * 11132.0 / 10000.0)
        except Exception:
            area_ha = 0.0

        raw_metadata = getattr(element, "metadata_", None)
        metadata = raw_metadata if isinstance(raw_metadata, dict) else {}
        return CropPredictionFeatures(
            historical_yield_mean=yield_mean,
            historical_yield_std=yield_std,
            historical_yield_trend=yield_trend,
            years_of_data=len(yield_values),
            soil_ph=soil_data.get("SOIL_PH"),
            soil_phosphorus=soil_data.get("SOIL_P"),
            soil_potassium=soil_data.get("SOIL_K"),
            soil_organic_matter=soil_data.get("SOIL_OM"),
            soil_ctc=soil_data.get("SOIL_CTC"),
            soil_base_saturation=soil_data.get("SOIL_V"),
            accumulated_rainfall_mm=float(sum(rain_values)) if rain_values else None,
            avg_temperature_c=float(np.mean(temp_values)) if temp_values else None,
            water_deficit_mm=float(sum(deficit_values)) if deficit_values else None,
            ndvi_mean=ndvi_mean,
            ndvi_std=ndvi_std,
            ndvi_trend=ndvi_trend,
            ndvi_min=ndvi_min,
            area_ha=area_ha,
            soil_type=str(metadata.get("soil_type")) if metadata.get("soil_type") is not None else None,
            topography=str(metadata.get("topography")) if metadata.get("topography") is not None else None,
        )

    def _feature_vector(self, features: CropPredictionFeatures) -> np.ndarray:
        values = [
            features.historical_yield_mean,
            features.historical_yield_std,
            features.historical_yield_trend,
            float(features.years_of_data),
            features.soil_ph or 0.0,
            features.soil_phosphorus or 0.0,
            features.soil_potassium or 0.0,
            features.soil_organic_matter or 0.0,
            features.soil_ctc or 0.0,
            features.soil_base_saturation or 0.0,
            float(features.zarc_risk_level or 0),
            features.accumulated_rainfall_mm or 0.0,
            features.avg_temperature_c or 0.0,
            features.water_deficit_mm or 0.0,
            float(features.frost_risk_days or 0),
            float(features.heat_stress_days or 0),
            features.ndvi_mean or 0.0,
            features.ndvi_std or 0.0,
            features.ndvi_trend or 0.0,
            features.ndvi_min or 0.0,
            features.fertilizer_n_kg_ha or 0.0,
            features.fertilizer_p2o5_kg_ha or 0.0,
            features.fertilizer_k2o_kg_ha or 0.0,
            features.lime_t_ha or 0.0,
            features.irrigation_mm or 0.0,
            float(features.planting_date_day_of_year or 0),
            float(features.cultivar_cycle_days or 0),
            float(features.plant_population or 0),
            features.area_ha,
            float(hash(features.soil_type or "") % 1000),
            float(hash(features.topography or "") % 1000),
            features.pest_incidence_score or 0.0,
            features.disease_incidence_score or 0.0,
        ]
        return np.array(values, dtype=float).reshape(1, -1)

    def predict_yield(self, property_id: UUID, element_id: UUID | None = None) -> list[CropPredictionResult]:
        if self.model is None or self.model_metadata is None:
            raise ModelNotTrainedError(
                "Modelo de estimativa de safra ainda não treinado com histórico observado. "
                "Cadastre histórico de colheita via indicadores YIELD e treine o modelo "
                "com dados validados antes de gerar estimativas."
            )
        residual_std = float(self.model_metadata["residual_std"])
        model_version = str(self.model_metadata.get("version", "1.0"))
        stmt = select(TerritoryElement).where(
            TerritoryElement.property_id == property_id,
            TerritoryElement.category.in_(["crop", "pasture", "crop_field", "talhao"]),
        )
        if element_id:
            stmt = stmt.where(TerritoryElement.id == element_id)
        elements = self.session.scalars(stmt).all()
        if not elements:
            if element_id:
                raise ValueError("Talhão não encontrado para a propriedade.")
            return []

        results: list[CropPredictionResult] = []
        now = datetime.now(timezone.utc)
        for element in elements:
            features = self._extract_features(element)
            vector = self._feature_vector(features)
            predicted = float(self.model.predict(vector)[0])
            predicted = max(0.0, predicted)

            ci_lower = max(0.0, predicted - 1.96 * residual_std)
            ci_upper = predicted + 1.96 * residual_std
            p5 = max(0.0, predicted - 1.645 * residual_std)
            p95 = predicted + 1.645 * residual_std

            baseline = features.historical_yield_mean or predicted
            probability_below_average = 0.5
            if baseline > 0:
                z = (baseline - predicted) / residual_std
                probability_below_average = float(1 / (1 + np.exp(-z)))

            importances = getattr(self.model, "feature_importances_", None)
            feature_importance: dict[str, float] = {}
            if importances is not None:
                pairs = list(zip(self.feature_names, [float(v) for v in importances], strict=False))
                pairs.sort(key=lambda item: item[1], reverse=True)
                feature_importance = {name: round(value, 6) for name, value in pairs[:10]}

            risk_factors: list[dict[str, Any]] = []
            if features.soil_ph is not None and features.soil_ph < 5.5:
                risk_factors.append(
                    {"factor": "low_ph", "severity": "high", "description": "pH do solo abaixo do ideal."}
                )
            if features.soil_phosphorus is not None and features.soil_phosphorus < 15:
                risk_factors.append(
                    {"factor": "low_phosphorus", "severity": "medium", "description": "Fósforo baixo no solo."}
                )
            if features.accumulated_rainfall_mm is not None and features.accumulated_rainfall_mm < 800:
                risk_factors.append(
                    {
                        "factor": "water_deficit",
                        "severity": "high",
                        "description": "Chuva acumulada baixa no período observado.",
                    }
                )
            if features.water_deficit_mm is not None and features.water_deficit_mm > 200:
                risk_factors.append(
                    {
                        "factor": "water_deficit_high",
                        "severity": "high",
                        "description": "Déficit hídrico elevado no período observado.",
                    }
                )

            explanation = self._generate_explanation(predicted, features.historical_yield_mean, risk_factors)
            results.append(
                CropPredictionResult(
                    element_id=element.id,
                    predicted_yield_kg_ha=round(predicted, 2),
                    yield_confidence_interval=(round(ci_lower, 2), round(ci_upper, 2)),
                    yield_percentile_5=round(p5, 2),
                    yield_percentile_95=round(p95, 2),
                    probability_below_average=round(probability_below_average, 4),
                    feature_importance=feature_importance,
                    risk_factors=risk_factors,
                    model_version=model_version,
                    predicted_at=now,
                    explanation=explanation,
                    residual_std=round(residual_std, 2),
                    disclaimer=MODEL_DISCLAIMER,
                )
            )
        return results

    def _generate_explanation(
        self,
        predicted_yield: float,
        historical_mean: float,
        risk_factors: list[dict[str, Any]],
    ) -> str:
        if historical_mean > 0:
            diff_pct = ((predicted_yield - historical_mean) / historical_mean) * 100
            direction = "acima" if diff_pct >= 0 else "abaixo"
            base = (
                f"Produtividade prevista de {predicted_yield:.0f} kg/ha, {direction} da média histórica "
                f"({historical_mean:.0f} kg/ha) em {abs(diff_pct):.1f}%."
            )
        else:
            base = (
                f"Produtividade prevista de {predicted_yield:.0f} kg/ha com base em dados disponíveis "
                f"(sem histórico suficiente de colheita)."
            )
        if risk_factors:
            high = [r["description"] for r in risk_factors if r.get("severity") == "high"][:2]
            if high:
                base += f" Atenção: {'; '.join(high)}."
        base += " Estimativa de apoio à decisão; validar em campo antes de ações operacionais ou comerciais."
        return base

    def train(
        self,
        x_train: np.ndarray,
        y_train: np.ndarray,
        x_val: np.ndarray,
        y_val: np.ndarray,
        version: str = "1.0",
    ) -> dict[str, float]:
        if x_train.shape[1] != len(self.feature_names):
            raise ValueError("Número de features incompatível com o modelo.")
        if len(y_val) < 2:
            raise ValueError("Conjunto de validação precisa de ao menos 2 observações.")
        model = GradientBoostingRegressor(
            n_estimators=300,
            learning_rate=0.05,
            max_depth=5,
            random_state=42,
        )
        model.fit(x_train, y_train)
        pred = model.predict(x_val)
        residuals = np.asarray(y_val, dtype=float) - pred
        metrics = {
            "mae": float(mean_absolute_error(y_val, pred)),
            "rmse": float(np.sqrt(mean_squared_error(y_val, pred))),
            "r2": float(r2_score(y_val, pred)),
            "residual_std": float(np.std(residuals, ddof=1)),
        }
        metadata = {
            "version": version,
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "feature_names": self.feature_names,
            "train_samples": int(len(y_train)),
            "validation_samples": int(len(y_val)),
            "data_origin": "historico_de_colheita_validado",
            "metrics": {k: round(v, 4) for k, v in metrics.items()},
            "residual_std": metrics["residual_std"],
            "disclaimer": MODEL_DISCLAIMER,
        }
        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(model, self.model_path)
        self.metadata_path.write_text(dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
        self.model = model
        self.model_metadata = metadata
        return metrics


def get_crop_prediction_service(settings: Settings, session: Session) -> CropPredictionService:
    return CropPredictionService(settings, session)
