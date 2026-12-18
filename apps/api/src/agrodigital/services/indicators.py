from __future__ import annotations

from collections.abc import Mapping
from datetime import datetime
from math import isfinite
from typing import Any
from uuid import UUID

from shapely.geometry.base import BaseGeometry

from agrodigital.schemas import IndicatorCreate

ALLOWED_CODES = frozenset({"NDVI", "NDWI"})


class IndicatorRecordError(ValueError):
    pass


def _as_uuid(value: Any, field: str) -> UUID:
    try:
        return UUID(str(value))
    except (TypeError, ValueError) as exc:
        raise IndicatorRecordError(f"Invalid {field}") from exc


def parse_indicator_record(
    property_id: UUID,
    record: Mapping[str, Any],
    *,
    property_geometry: BaseGeometry,
    element_geometries: Mapping[UUID, BaseGeometry],
) -> IndicatorCreate:
    record_property_id = _as_uuid(record.get("property_id"), "property_id")
    if record_property_id != property_id:
        raise IndicatorRecordError("property_id does not match the target property")

    source_id = _as_uuid(record.get("source_id"), "source_id")
    code = record.get("code")
    if code not in ALLOWED_CODES:
        raise IndicatorRecordError("Invalid indicator code")

    value = record.get("value")
    if not isinstance(value, (int, float)) or not isfinite(value):
        raise IndicatorRecordError("Indicator value must be finite")
    if not -1 <= value <= 1:
        raise IndicatorRecordError("Indicator value must be within [-1, 1]")
    if record.get("unit") != "ratio":
        raise IndicatorRecordError("Invalid indicator unit")

    raw_observed_at = record.get("observed_at")
    if not isinstance(raw_observed_at, str) or not raw_observed_at:
        raise IndicatorRecordError("Missing observed_at")
    try:
        observed_at = datetime.fromisoformat(raw_observed_at.replace("Z", "+00:00"))
    except ValueError as exc:
        raise IndicatorRecordError("Invalid observed_at") from exc
    if observed_at.tzinfo is None:
        raise IndicatorRecordError("observed_at must include a timezone")

    raw_element_id = record.get("element_id")
    element_id: UUID | None = None
    if raw_element_id not in (None, ""):
        element_id = _as_uuid(raw_element_id, "element_id")
        element_geometry = element_geometries.get(element_id)
        if element_geometry is None:
            raise IndicatorRecordError("Unknown element_id")
        if not property_geometry.covers(element_geometry):
            raise IndicatorRecordError("Element is outside the property perimeter")

    return IndicatorCreate(
        element_id=element_id,
        source_id=source_id,
        code=str(code),
        value=float(value),
        unit="ratio",
        period_start=observed_at,
        period_end=None,
        method=record.get("method"),
    )


def indicator_natural_key(
    property_id: UUID,
    payload: IndicatorCreate,
) -> tuple[str, str | None, str, str | None, str | None]:
    return (
        str(property_id),
        str(payload.element_id) if payload.element_id is not None else None,
        payload.code,
        payload.period_start.isoformat() if payload.period_start is not None else None,
        str(payload.source_id) if payload.source_id is not None else None,
    )
