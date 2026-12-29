"""Endpoint de série temporal NDVI.

Dados de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from agrodigital.config import get_settings
from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    NdviTimeSeriesRequest,
    NdviTimeSeriesResponse,
)
from agrodigital.services.ndvi_timeseries import get_ndvi_timeseries_service

router = APIRouter(prefix="/properties/{property_id}/ndvi", tags=["ndvi"])


@router.post(
    "/timeseries",
    response_model=NdviTimeSeriesResponse,
    status_code=status.HTTP_200_OK,
)
async def get_ndvi_timeseries(
    property_id: UUID,
    payload: NdviTimeSeriesRequest,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> NdviTimeSeriesResponse:
    """Obtém série temporal NDVI para uma propriedade ou elemento.

    Retorna série temporal de valores NDVI com metadados de qualidade.
    Suporta interpolação de valores nulos e filtro por cobertura de nuvem.
    """
    property_ = get_owned_property(property_id, session, current_user)

    # Validação de datas
    if payload.end_date < payload.start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date deve ser posterior a start_date",
        )
    if payload.end_date > datetime.now(timezone.utc) + timedelta(days=1):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date não pode ser no futuro",
        )

    # Valida elemento se informado
    if payload.element_id:
        from agrodigital.models import TerritoryElement
        element = session.get(TerritoryElement, payload.element_id)
        if not element or element.property_id != property_.id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Elemento não pertence a esta propriedade",
            )

    # Gera série temporal
    ndvi_service = get_ndvi_timeseries_service(session)
    result = ndvi_service.get_ndvi_timeseries(
        property_id=property_.id,
        element_id=payload.element_id,
        start_date=payload.start_date,
        end_date=payload.end_date,
        interpolate=payload.interpolation,
        max_cloud_cover=payload.max_cloud_cover,
        include_ndwi=payload.include_ndwi,
    )

    return NdviTimeSeriesResponse(**result)