"""Endpoint de dados meteorológicos - INMET e NASA POWER.

Dados de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from geoalchemy2.shape import to_shape
from sqlalchemy.orm import Session

from agrodigital.config import get_settings
from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    ClimateFetchRequest,
    ClimateObservationList,
    WeatherForecastResponse,
)
from agrodigital.services.climate import get_climate_service

router = APIRouter(prefix="/properties/{property_id}/climate", tags=["climate"])


@router.post(
    "",
    response_model=ClimateObservationList,
    status_code=status.HTTP_200_OK,
)
async def fetch_climate(
    property_id: UUID,
    payload: ClimateFetchRequest,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> ClimateObservationList:
    """Busca dados meteorológicos para uma propriedade.

    Combina fontes disponíveis: INMET (estações reais) e NASA POWER (modelo global).
    Retorna observações com fonte, data, coordenadas e variáveis meteorológicas.
    """
    property_ = get_owned_property(property_id, session, current_user)

    # Validação de datas
    start = payload.start_date
    end = payload.end_date
    if end < start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date deve ser posterior a start_date",
        )
    if end > datetime.now(timezone.utc) + timedelta(days=1):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date não pode ser no futuro",
        )

    # Coordenadas do centroide da propriedade
    from geoalchemy2.shape import to_shape
    geom = to_shape(property_.geometry)  # type: ignore[arg-type]
    centroid = geom.centroid
    lat, lon = centroid.y, centroid.x

    # Busca dados climáticos
    climate_service = get_climate_service(settings)
    observations = await climate_service.fetch_climate_for_property(
        property_id=property_.id,
        latitude=lat,
        longitude=lon,
        start=payload.start_date,
        end=payload.end_date,
    )

    # Filtra por fontes se especificado
    if payload.sources:
        observations = [o for o in observations if o.source in payload.sources]

    return ClimateObservationList(root=observations)


@router.get(
    "/stations",
    response_model=list[dict],
    status_code=status.HTTP_200_OK,
)
async def list_nearby_stations(
    property_id: UUID,
    radius_km: float = Query(default=100, ge=1, le=500),
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> list[dict]:
    """Lista estações INMET próximas à propriedade."""
    property_ = get_owned_property(property_id, session, current_user)

    from geoalchemy2.shape import to_shape
    geom = to_shape(property_.geometry)  # type: ignore[arg-type]
    centroid = geom.centroid
    lat, lon = centroid.y, centroid.x

    climate_service = get_climate_service(settings)
    stations = await climate_service.fetch_inmet_stations_near(lat, lon, radius_km)

    # Simplifica resposta
    result = []
    for s in stations:
        result.append({
            "code": str(s.get("CD_ESTACAO", "")),
            "name": str(s.get("DC_NOME", "")),
            "latitude": float(s.get("VL_LATITUDE", 0)),
            "longitude": float(s.get("VL_LONGITUDE", 0)),
            "distance_km": s.get("distance_km"),
            "state": str(s.get("SG_ESTADO", "")),
            "status": str(s.get("TP_ESTACAO", "")),
        })

    return result


@router.get(
    "/forecast",
    response_model=WeatherForecastResponse,
    status_code=status.HTTP_200_OK,
)
async def get_weather_forecast(
    property_id: UUID,
    days: int = Query(default=7, ge=1, le=16),
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> WeatherForecastResponse:
    """Previsão diária de apoio ao acompanhamento climático da propriedade."""
    property_ = get_owned_property(property_id, session, current_user)
    geom = to_shape(property_.geometry)  # type: ignore[arg-type]
    centroid = geom.centroid
    result = await get_climate_service(settings).fetch_forecast(
        centroid.y, centroid.x, days=days
    )
    return WeatherForecastResponse(**result)