from __future__ import annotations

from decimal import Decimal
from typing import Any, cast
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from geoalchemy2 import WKBElement
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import mapping
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import TerritoryElement, User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    TerritoryElementCreate,
    TerritoryElementList,
    TerritoryElementRead,
    TerritoryElementUpdate,
)
from agrodigital.services.geometry import as_geometry

router = APIRouter(prefix="/properties/{property_id}/elements", tags=["elements"])


def _geojson(value: Any) -> dict[str, Any]:
    return dict(mapping(to_shape(value)))


def _element_read(value: TerritoryElement) -> TerritoryElementRead:
    return TerritoryElementRead(
        id=value.id,
        property_id=value.property_id,
        source_id=value.source_id,
        category=value.category,
        name=value.name,
        geometry=_geojson(value.geometry),
        attributes=value.attributes,
        confidence=value.confidence,
        detection_method=value.detection_method,
        observed_at=value.observed_at,
        validation_status=value.validation_status,
        created_at=value.created_at,
    )


def _validate_element_geometry(value: dict[str, Any]) -> Any:
    try:
        geometry = as_geometry(value)
        if geometry.is_empty or not geometry.is_valid:
            raise ValueError("Geometry must be valid and non-empty")
        min_x, min_y, max_x, max_y = geometry.bounds
        if not (-180 <= min_x <= max_x <= 180):
            raise ValueError("Longitude values must be within EPSG:4326 bounds")
        if not (-90 <= min_y <= max_y <= 90):
            raise ValueError("Latitude values must be within EPSG:4326 bounds")
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    return geometry


def _get_owned_element(
    property_id: UUID,
    element_id: UUID,
    session: Session,
    current_user: User,
) -> tuple[Any, TerritoryElement]:
    property_ = get_owned_property(property_id, session, current_user)
    element = session.scalar(
        select(TerritoryElement).where(
            TerritoryElement.id == element_id,
            TerritoryElement.property_id == property_.id,
        )
    )
    if element is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Element not found",
        )
    return property_, element


@router.post(
    "",
    response_model=TerritoryElementRead,
    status_code=status.HTTP_201_CREATED,
)
def create_element(
    property_id: UUID,
    payload: TerritoryElementCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementRead:
    property_ = get_owned_property(property_id, session, current_user)
    geometry = _validate_element_geometry(payload.geometry)
    if not to_shape(cast(WKBElement, property_.geometry)).covers(geometry):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Element geometry must be inside the property",
        )
    element = TerritoryElement(
        property_id=property_.id,
        source_id=payload.source_id,
        category=payload.category,
        name=payload.name,
        geometry=from_shape(geometry, srid=4326),
        attributes=payload.attributes,
        confidence=(
            Decimal(str(payload.confidence))
            if payload.confidence is not None
            else None
        ),
        detection_method=payload.detection_method,
        observed_at=payload.observed_at,
        validation_status="validated",
    )
    session.add(element)
    session.commit()
    session.refresh(element)
    return _element_read(element)


@router.get("", response_model=TerritoryElementList)
def list_elements(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementList:
    property_ = get_owned_property(property_id, session, current_user)
    elements = session.scalars(
        select(TerritoryElement)
        .where(TerritoryElement.property_id == property_.id)
        .order_by(TerritoryElement.created_at.desc())
    ).all()
    return TerritoryElementList(root=[_element_read(item) for item in elements])


@router.get("/{element_id}", response_model=TerritoryElementRead)
def get_element(
    property_id: UUID,
    element_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementRead:
    _, element = _get_owned_element(property_id, element_id, session, current_user)
    return _element_read(element)


@router.patch("/{element_id}", response_model=TerritoryElementRead)
def update_element(
    property_id: UUID,
    element_id: UUID,
    payload: TerritoryElementUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementRead:
    property_, element = _get_owned_element(
        property_id, element_id, session, current_user
    )
    updates = payload.model_dump(exclude_unset=True)
    geometry_payload = updates.pop("geometry", None)
    if geometry_payload is not None:
        geometry = _validate_element_geometry(geometry_payload)
        if not to_shape(cast(WKBElement, property_.geometry)).covers(geometry):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Element geometry must be inside the property",
            )
        element.geometry = from_shape(geometry, srid=4326)
    for field, value in updates.items():
        if field == "confidence" and value is not None:
            value = Decimal(str(value))
        setattr(element, field, value)
    session.commit()
    session.refresh(element)
    return _element_read(element)


@router.delete("/{element_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_element(
    property_id: UUID,
    element_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    _, element = _get_owned_element(property_id, element_id, session, current_user)
    session.delete(element)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
