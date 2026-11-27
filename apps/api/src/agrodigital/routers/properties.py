from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import mapping
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import Property, User
from agrodigital.routers.auth import get_current_user
from agrodigital.schemas import PropertyCreate, PropertyList, PropertyRead
from agrodigital.services.classification import classify_fiscal_module
from agrodigital.services.geometry import (
    area_hectares,
    perimeter_meters,
    validate_polygon,
)

router = APIRouter(prefix="/properties", tags=["properties"])


def _geojson(value: Any) -> dict[str, Any]:
    return dict(mapping(to_shape(value)))


def _property_read(value: Property) -> PropertyRead:
    return PropertyRead(
        id=value.id,
        owner_id=value.owner_id,
        name=value.name,
        geometry=_geojson(value.geometry),
        area_ha=value.area_ha,
        perimeter_m=value.perimeter_m,
        municipality=value.municipality,
        state=value.state,
        fiscal_module_ha=value.fiscal_module_ha,
        size_class=value.size_class,
        activities=value.activities,
        geometry_source=value.geometry_source,
        validation_status=value.validation_status,
        created_at=value.created_at,
    )


def get_owned_property(
    property_id: UUID,
    session: Session,
    current_user: User,
) -> Property:
    property_ = session.scalar(
        select(Property).where(
            Property.id == property_id,
            Property.owner_id == current_user.id,
        )
    )
    if property_ is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Property not found",
        )
    return property_


@router.post("", response_model=PropertyRead, status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    polygon = validate_polygon(payload.geometry)
    area = area_hectares(polygon)
    perimeter = perimeter_meters(polygon)
    size_class = None
    if payload.fiscal_module_ha is not None:
        size_class = classify_fiscal_module(area, payload.fiscal_module_ha)
    property_ = Property(
        owner_id=current_user.id,
        name=payload.name,
        geometry=from_shape(polygon, srid=4326),
        area_ha=Decimal(str(area)),
        perimeter_m=Decimal(str(perimeter)),
        municipality=payload.municipality,
        state=payload.state,
        fiscal_module_ha=payload.fiscal_module_ha,
        size_class=size_class,
        activities=payload.activities,
        geometry_source=payload.geometry_source,
        validation_status="validated",
    )
    session.add(property_)
    session.commit()
    session.refresh(property_)
    return _property_read(property_)


@router.get("", response_model=PropertyList)
def list_properties(
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyList:
    properties = session.scalars(
        select(Property)
        .where(Property.owner_id == current_user.id)
        .order_by(Property.created_at.desc())
    ).all()
    return PropertyList(root=[_property_read(item) for item in properties])


@router.get("/{property_id}", response_model=PropertyRead)
def read_property(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    property_ = get_owned_property(property_id, session, current_user)
    return _property_read(property_)
