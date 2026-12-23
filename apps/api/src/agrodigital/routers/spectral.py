"""Endpoint de indices espectrais (NDVI, NDWI) por propriedade.

Indices espectrais sao indicadores de observacao: nunca afirmam
diagnostico, produtividade ou regularizacao ambiental.
"""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import Indicator, User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    SpectralIndexOutput,
    SpectralIndicesInput,
    SpectralIndicesOutput,
)
from agrodigital.services.data_sources import get_or_create_data_source
from agrodigital.services.spectral import (
    compute_spectral_indices,
    spectral_index_to_dict,
)

router = APIRouter(
    prefix="/properties/{property_id}/spectral-indices",
    tags=["spectral-indices"],
)


def _index_to_output(result_dict: dict) -> SpectralIndexOutput:
    return SpectralIndexOutput(
        code=result_dict["code"],
        value=result_dict["value"],
        unit=result_dict["unit"],
        method=result_dict["method"],
        pixel_count=result_dict["pixel_count"],
        valid_pixel_count=result_dict["valid_pixel_count"],
    )


@router.post(
    "",
    response_model=SpectralIndicesOutput,
    status_code=status.HTTP_201_CREATED,
)
def compute_spectral_indices_endpoint(
    property_id: UUID,
    payload: SpectralIndicesInput,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SpectralIndicesOutput:
    """Calcula NDVI e NDWI a partir de bandas espectrais e salva como indicadores.

    Os indices sao calculados como media zonal dos pixels validos.
    Não há requisito de geometria: as bandas sao listas de refletancia
    já extraidas da area de interesse.
    """
    property_ = get_owned_property(property_id, session, current_user)

    red = [v for v in payload.red.values]
    nir = [v for v in payload.nir.values]
    green = [v for v in payload.green.values] if payload.green else None
    cloud_mask = payload.cloud_mask

    results = compute_spectral_indices(red, nir, green, cloud_mask=cloud_mask)

    detected_at = datetime.now(timezone.utc)
    source = get_or_create_data_source(
        session,
        name="Sentinel-2 spectral indices",
        source_type="satellite",
        license_="Copernicus Sentinel data",
        acquired_at=detected_at,
        version="2026.12",
        metadata_={
            "bands": {
                "red": payload.red.name,
                "nir": payload.nir.name,
                "green": payload.green.name if payload.green else None,
            },
            "processing_version": "2026.12.21-indices-v1",
        },
    )

    saved: list[SpectralIndexOutput] = []
    for code, result in results.items():
        if result.value is None:
            continue
        indicator = Indicator(
            property_id=property_.id,
            element_id=None,
            source_id=source.id,
            code=code,
            value=result.value,
            unit=result.unit,
            period_start=detected_at,
            period_end=None,
            method=result.method,
            validation_status="pending",
            created_by=current_user.id,
        )
        session.add(indicator)
        saved.append(_index_to_output(spectral_index_to_dict(result)))

    session.commit()
    return SpectralIndicesOutput(
        indices=saved,
        computed_at=detected_at.isoformat(),
    )


@router.get("", response_model=list[SpectralIndexOutput])
def list_spectral_indices(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SpectralIndexOutput]:
    """Lista os ultimos indices espectrais calculados para a propriedade."""
    property_ = get_owned_property(property_id, session, current_user)
    indicators = session.scalars(
        select(Indicator)
        .where(Indicator.property_id == property_.id)
        .where(Indicator.code.in_(["NDVI", "NDWI"]))
        .order_by(Indicator.computed_at.desc())
        .limit(50)
    ).all()
    return [
        SpectralIndexOutput(
            code=item.code,
            value=item.value,
            unit=item.unit,
            method=item.method or "",
            pixel_count=0,
            valid_pixel_count=0,
        )
        for item in indicators
    ]
