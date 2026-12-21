from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, cast
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends
from geoalchemy2 import WKBElement
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import mapping, shape
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.config import Settings, get_settings
from agrodigital.db import get_db
from agrodigital.models import TerritoryElement, User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.routers.terrain import get_terrain_client
from agrodigital.schemas import ProcessResult, TerritoryElementRead
from agrodigital.services.data_sources import get_or_create_data_source
from agrodigital.services.suggestions import PROCESSING_VERSION, build_suggestions
from agrodigital.services.terrain import load_or_refresh_terrain

router = APIRouter(prefix="/properties", tags=["processing"])


def _element_read(value: TerritoryElement) -> TerritoryElementRead:
    return TerritoryElementRead(
        id=value.id,
        property_id=value.property_id,
        source_id=value.source_id,
        category=value.category,
        name=value.name,
        geometry=dict(mapping(to_shape(cast(WKBElement, value.geometry)))),
        attributes=value.attributes,
        confidence=value.confidence,
        detection_method=value.detection_method,
        observed_at=value.observed_at,
        validation_status=value.validation_status,
        created_at=value.created_at,
        validated_by=value.validated_by,
        validated_at=value.validated_at,
    )


def _source_metadata(snapshot: dict[str, Any]) -> dict[str, Any]:
    sources = snapshot.get("sources")
    if isinstance(sources, list):
        for source in sources:
            if isinstance(source, dict) and source.get("name") == "OpenStreetMap":
                return source
        for source in sources:
            if isinstance(source, dict):
                return source
    return {}


@router.post("/{property_id}/process", response_model=ProcessResult)
def process_property(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    client: httpx.Client = Depends(get_terrain_client),
) -> ProcessResult:
    property_ = get_owned_property(property_id, session, current_user)
    snapshot = load_or_refresh_terrain(property_, session, settings, client)
    processed_at = datetime.now(timezone.utc)
    property_geometry = to_shape(cast(WKBElement, property_.geometry))
    suggestions = build_suggestions(
        snapshot, property_geometry, processed_at=processed_at
    )

    existing = session.scalars(
        select(TerritoryElement).where(
            TerritoryElement.property_id == property_.id,
        )
    ).all()
    by_key = {
        item.attributes.get("suggestion_key"): item
        for item in existing
        if isinstance(item.attributes, dict)
    }
    source_info = _source_metadata(snapshot)
    source = get_or_create_data_source(
        session,
        name=str(source_info.get("name") or "OpenStreetMap"),
        source_type=str(source_info.get("method") or "overpass"),
        license_=str(source_info.get("license") or "ODbL"),
        acquired_at=processed_at,
        version=PROCESSING_VERSION,
        metadata_={
            "url": str(source_info.get("url") or "simulado"),
            "processing_version": PROCESSING_VERSION,
        },
    )

    created = 0
    updated = 0
    skipped = 0
    affected: list[TerritoryElement] = []
    for suggestion in suggestions:
        element = by_key.get(suggestion.attributes["suggestion_key"])
        if element is not None and element.validation_status != "pending_confirmation":
            skipped += 1
            continue
        if element is None:
            element = TerritoryElement(
                property_id=property_.id,
                created_by=current_user.id,
            )
            created += 1
            session.add(element)
        else:
            updated += 1
        element.category = suggestion.category
        element.name = suggestion.name
        element.geometry = from_shape(shape(suggestion.geometry), srid=4326)
        element.attributes = suggestion.attributes
        element.source_id = source.id
        element.confidence = suggestion.confidence
        element.detection_method = suggestion.method
        element.observed_at = suggestion.observed_at
        element.validation_status = "pending_confirmation"
        element.updated_by = current_user.id
        affected.append(element)

    session.commit()
    return ProcessResult(
        created=created,
        updated=updated,
        skipped=skipped,
        suggestions=[_element_read(item) for item in affected],
    )
