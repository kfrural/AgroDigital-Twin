from __future__ import annotations

import json
import re
import unicodedata
from datetime import date
from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from geoalchemy2.shape import to_shape
from shapely.geometry import mapping
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from agrodigital.db import get_db
from agrodigital.models import DataSource, Property, TerritoryElement, User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property

router = APIRouter(prefix="/properties", tags=["export"])


def _geojson(value: Any) -> dict[str, Any]:
    return dict(mapping(to_shape(value)))


def _slugify(name: str) -> str:
    normalized = (
        unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    )
    slug = re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-")
    return slug or "propriedade"


def _iso(value: Any) -> str | None:
    return value.isoformat() if value is not None else None


def _float_or_none(value: Decimal | float | None) -> float | None:
    if value is None:
        return None
    return float(value)


def _source_payload(source: DataSource | None) -> dict[str, Any] | None:
    if source is None:
        return None
    return {
        "id": str(source.id),
        "name": source.name,
        "type": source.source_type,
        "license": source.license,
        "validation_status": source.validation_status,
    }


def _property_feature(property_: Property) -> dict[str, Any]:
    return {
        "type": "Feature",
        "id": str(property_.id),
        "geometry": _geojson(property_.geometry),
        "properties": {
            "id": str(property_.id),
            "kind": "property",
            "name": property_.name,
            "municipality": property_.municipality,
            "state": property_.state,
            "activities": property_.activities,
            "area_ha": float(property_.area_ha),
            "perimeter_m": float(property_.perimeter_m),
            "fiscal_module_ha": _float_or_none(property_.fiscal_module_ha),
            "size_class": property_.size_class,
            "geometry_source": property_.geometry_source,
            "validation_status": property_.validation_status,
            "created_at": _iso(property_.created_at),
        },
    }


def _element_feature(element: TerritoryElement) -> dict[str, Any]:
    return {
        "type": "Feature",
        "id": str(element.id),
        "geometry": _geojson(element.geometry),
        "properties": {
            "id": str(element.id),
            "kind": "element",
            "property_id": str(element.property_id),
            "category": element.category,
            "name": element.name,
            "source": _source_payload(element.source),
            "observed_at": _iso(element.observed_at),
            "detection_method": element.detection_method,
            "confidence": (
                float(element.confidence)
                if isinstance(element.confidence, Decimal)
                else element.confidence
            ),
            "validation_status": element.validation_status,
            "attributes": element.attributes,
            "created_at": _iso(element.created_at),
        },
    }


@router.get("/{property_id}/geojson")
def export_property_geojson(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    property_ = get_owned_property(property_id, session, current_user)
    elements = session.scalars(
        select(TerritoryElement)
        .options(selectinload(TerritoryElement.source))
        .where(TerritoryElement.property_id == property_.id)
        .order_by(TerritoryElement.created_at.asc())
    ).all()
    collection = {
        "type": "FeatureCollection",
        "features": [
            _property_feature(property_),
            *(_element_feature(element) for element in elements),
        ],
    }
    slug = _slugify(property_.name)
    filename = f"propriedade-{slug}-{date.today().isoformat()}.geojson"
    return Response(
        content=json.dumps(collection, ensure_ascii=False),
        media_type="application/geo+json",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
        status_code=status.HTTP_200_OK,
    )
