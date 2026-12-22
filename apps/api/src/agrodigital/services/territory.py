from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any

import sqlalchemy as sa
from geoalchemy2.functions import ST_Contains, ST_Intersects
from shapely.geometry import shape
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from agrodigital.models import FiscalModule, Municipality


def _result(
    properties: Mapping[str, Any],
    method: str,
    confidence: float | None,
) -> dict[str, Any]:
    return {
        "name": str(properties["name"]),
        "state": str(properties["state"]),
        "source": str(
            properties.get("source") or properties.get("source_name", "")
        ),
        "source_url": (
            str(properties["source_url"]) if properties.get("source_url") else None
        ),
        "license": str(properties["license"]) if properties.get("license") else None,
        "observed_at": (
            str(properties["observed_at"])
            if properties.get("observed_at") is not None
            else None
        ),
        "method": method,
        "confidence": confidence,
    }


def identify_municipality(
    geometry: Mapping[str, Any],
    municipalities: Mapping[str, Any],
) -> dict[str, Any] | None:
    target = shape(dict(geometry))
    target_area = target.area
    containing: list[tuple[str, Mapping[str, Any]]] = []
    intersecting: list[tuple[float, str, Mapping[str, Any]]] = []
    for feature in municipalities.get("features", []):
        candidate = shape(dict(feature["geometry"]))
        properties = feature["properties"]
        if candidate.contains(target):
            containing.append((str(properties["name"]), properties))
            continue
        if not candidate.intersects(target):
            continue
        overlapping_area = candidate.intersection(target).area
        intersecting.append((overlapping_area, str(properties["name"]), properties))
    if containing:
        _, properties = min(containing, key=lambda item: item[0])
        confidence = 1.0 if target_area > 0 else None
        return _result(properties, "contains", confidence)
    if not intersecting:
        return None
    overlapping_area, _, properties = min(
        intersecting,
        key=lambda item: (-item[0], item[1]),
    )
    confidence = overlapping_area / target_area if target_area > 0 else None
    return _result(properties, "largest_intersection", confidence)


def resolve_fiscal_module(
    municipality: str,
    records: Sequence[Mapping[str, Any]],
    state: str | None = None,
) -> dict[str, Any] | None:
    for record in records:
        if record.get("municipality") != municipality:
            continue
        if state is not None and record.get("state") != state:
            continue
        return dict(record)
    return None


def identify_municipality_by_geometry_db(
    session: Session,
    geometry_wkt: str,
    srid: int = 4326,
) -> dict[str, Any] | None:
    """Identifica o município que contem a geometria usando PostGIS ST_Contains.

    Faz o cruzamento espacial no banco de dados, carregando apenas os
    municípios candidatos, em vez de iterar o GeoJSON inteiro em memoria.
    """
    target = func.ST_GeomFromText(geometry_wkt, srid)
    target_area = func.ST_Area(func.ST_Transform(target, 31983))  # UTM 23S para MG

    containing = (
        select(Municipality)
        .where(ST_Contains(Municipality.geometry, target))
        .order_by(func.ST_Area(Municipality.geometry))
        .limit(1)
    )
    containing_row = session.scalar(containing)
    if containing_row is not None:
        return _municipality_result(containing_row, "contains", 1.0)

    intersecting = (
        select(
            Municipality,
            func.ST_Area(
                func.ST_Intersection(Municipality.geometry, target)
            ).label("overlap_area"),
        )
        .where(ST_Intersects(Municipality.geometry, target))
        .order_by(sa.desc("overlap_area"), Municipality.name)
        .limit(1)
    )
    row = session.execute(intersecting).first()
    if row is None:
        return None
    municipality, overlap_area = row
    confidence = None
    if overlap_area is not None:
        try:
            confidence = float(overlap_area) / float(target_area)
        except (TypeError, ValueError):
            confidence = None
    return _municipality_result(municipality, "largest_intersection", confidence)


def resolve_fiscal_module_db(
    session: Session,
    municipality: str,
    state: str | None = None,
) -> dict[str, Any] | None:
    """Consulta o modulo fiscal pelo município no banco de dados."""
    stmt = select(FiscalModule).where(
        FiscalModule.municipality == municipality
    )
    if state is not None:
        stmt = stmt.where(FiscalModule.state == state)
    record = session.scalar(stmt)
    if record is None:
        return None
    return {
        "municipality": record.municipality,
        "state": record.state,
        "module_ha": float(record.module_ha),
        "source": record.source_name,
        "source_url": record.source_url,
        "license": record.license,
        "observed_at": (
            record.observed_at.isoformat() if record.observed_at else None
        ),
        "validation_status": record.validation_status,
        "simulated": record.simulated,
    }


def _municipality_result(
    municipality: Municipality,
    method: str,
    confidence: float | None,
) -> dict[str, Any]:
    return {
        "name": municipality.name,
        "state": municipality.state,
        "source": municipality.source_name,
        "source_url": municipality.source_url,
        "license": municipality.license,
        "observed_at": (
            municipality.observed_at.isoformat()
            if municipality.observed_at
            else None
        ),
        "method": method,
        "confidence": confidence,
    }
