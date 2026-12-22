"""Endpoint de previsão de safra por talhão (AGD-075).

Previsão de produtividade por talhão usando Gradient Boosting.
Dados de entrada: histórico de colheita, laudos de solo, clima (INMET/ZARC),
NDVI histórico, manejo. Sem necessidade de sensores caros.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from agrodigital.config import get_settings
from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.services.crop_prediction import (
    MODEL_DISCLAIMER,
    ModelNotTrainedError,
    get_crop_prediction_service,
)

router = APIRouter(prefix="/properties/{property_id}/crop-prediction", tags=["crop-prediction"])


@router.get(
    "/predict",
    response_model=list[dict[str, Any]],
    status_code=status.HTTP_200_OK,
)
async def predict_yield(
    property_id: UUID,
    element_id: UUID | None = Query(default=None, description="ID do talhão específico (opcional)"),
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> list[dict[str, Any]]:
    """Prevê produtividade para um talhão ou todos os talhões da propriedade."""
    get_owned_property(property_id, session, current_user)

    prediction_service = get_crop_prediction_service(settings, session)
    try:
        results = prediction_service.predict_yield(property_id=property_id, element_id=element_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ModelNotTrainedError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"message": str(exc), "disclaimer": MODEL_DISCLAIMER},
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erro na previsão de safra: {exc!s}",
        ) from exc

    payload: list[dict[str, Any]] = []
    for r in results:
        payload.append(
            {
                "element_id": str(r.element_id),
                "predicted_yield_kg_ha": r.predicted_yield_kg_ha,
                "yield_confidence_interval": list(r.yield_confidence_interval),
                "yield_percentile_5": r.yield_percentile_5,
                "yield_percentile_95": r.yield_percentile_95,
                "probability_below_average": r.probability_below_average,
                "feature_importance": r.feature_importance,
                "risk_factors": r.risk_factors,
                "model_version": r.model_version,
                "predicted_at": r.predicted_at.isoformat(),
                "explanation": r.explanation,
                "residual_std": r.residual_std,
                "disclaimer": r.disclaimer,
            }
        )
    return payload


@router.get(
    "/model-info",
    status_code=status.HTTP_200_OK,
)
async def get_model_info(
    session: Session = Depends(get_db),
    settings=Depends(get_settings),
) -> dict[str, Any]:
    """Retorna informações sobre o modelo de previsão e seu estado real."""
    service = get_crop_prediction_service(settings, session)
    metadata = service.model_metadata
    return {
        "available": metadata is not None,
        "model_type": "GradientBoostingRegressor",
        "version": str(metadata.get("version", "1.0")) if metadata else None,
        "trained_at": metadata.get("trained_at") if metadata else None,
        "metrics": metadata.get("metrics") if metadata else None,
        "residual_std": metadata.get("residual_std") if metadata else None,
        "data_origin": metadata.get("data_origin") if metadata else None,
        "features": [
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
        ],
        "target": "yield_kg_ha",
        "features_count": 34,
        "target_unit": "kg/ha",
        "description": (
            "Previsão de produtividade por talhão usando Gradient Boosting com features "
            "agronômicas, climáticas, de solo e NDVI histórico."
        ),
        "limitations": [
            "Sem estimativa enquanto não houver modelo treinado com histórico de colheita validado.",
            "Requer dados históricos de colheita, solo e clima observados.",
            "Não substitui consultoria agronômica.",
            "Intervalos derivados do desvio padrão dos resíduos de validação.",
            MODEL_DISCLAIMER,
        ],
    }