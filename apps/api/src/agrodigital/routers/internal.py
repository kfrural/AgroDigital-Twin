from __future__ import annotations

from secrets import compare_digest
from typing import cast
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from geoalchemy2 import WKBElement
from geoalchemy2.shape import to_shape
from shapely.geometry.base import BaseGeometry
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.config import Settings, get_settings
from agrodigital.db import get_db
from agrodigital.models import DataSource, Indicator, Property, TerritoryElement
from agrodigital.schemas import (
    InternalIndicatorBatch,
    InternalIndicatorResult,
)
from agrodigital.services.indicators import IndicatorRecordError, parse_indicator_record

router = APIRouter(prefix="/internal", tags=["internal"])


def require_service_token(
    x_service_token: str | None = Header(default=None, alias="X-Service-Token"),
    settings: Settings = Depends(get_settings),
) -> None:
    configured = settings.indicator_service_token
    if (
        not configured
        or x_service_token is None
        or not compare_digest(x_service_token, configured)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid service token",
        )


@router.post("/indicators", response_model=InternalIndicatorResult)
def ingest_indicators(
    payload: InternalIndicatorBatch,
    session: Session = Depends(get_db),
    _: None = Depends(require_service_token),
) -> InternalIndicatorResult:
    created = 0
    updated = 0
    properties: dict[UUID, Property] = {}
    elements: dict[UUID, dict[UUID, BaseGeometry]] = {}
    sources: set[UUID] = set()

    for record in payload.records:
        property_ = properties.get(record.property_id)
        if property_ is None:
            property_ = session.get(Property, record.property_id)
            if property_ is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Unknown property_id",
                )
            properties[record.property_id] = property_

        if record.source_id not in sources:
            if session.get(DataSource, record.source_id) is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Unknown source_id",
                )
            sources.add(record.source_id)

        if record.property_id not in elements:
            rows = session.scalars(
                select(TerritoryElement).where(
                    TerritoryElement.property_id == record.property_id
                )
            ).all()
            elements[record.property_id] = {
                row.id: to_shape(cast(WKBElement, row.geometry)) for row in rows
            }

        raw = {
            "property_id": str(record.property_id),
            "element_id": str(record.element_id) if record.element_id else None,
            "source_id": str(record.source_id),
            "code": record.code,
            "value": record.value,
            "unit": record.unit,
            "observed_at": record.observed_at.isoformat(),
            "method": record.method,
        }
        try:
            parsed = parse_indicator_record(
                record.property_id,
                raw,
                property_geometry=to_shape(cast(WKBElement, property_.geometry)),
                element_geometries=elements[record.property_id],
            )
        except IndicatorRecordError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(exc),
            ) from exc

        existing = session.scalar(
            select(Indicator).where(
                Indicator.property_id == record.property_id,
                Indicator.element_id == parsed.element_id,
                Indicator.code == parsed.code,
                Indicator.period_start == parsed.period_start,
                Indicator.source_id == parsed.source_id,
            )
        )
        if existing is None:
            session.add(
                Indicator(
                    property_id=record.property_id,
                    validation_status="pending",
                    **parsed.model_dump(),
                )
            )
            session.flush()
            created += 1
        else:
            existing.value = parsed.value
            existing.method = parsed.method
            existing.validation_status = "pending"
            updated += 1

    session.commit()
    return InternalIndicatorResult(created=created, updated=updated)
