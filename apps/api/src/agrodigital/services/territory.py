from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any

from shapely.geometry import shape


def _result(
    properties: Mapping[str, Any],
    method: str,
    confidence: float | None,
) -> dict[str, Any]:
    return {
        "name": str(properties["name"]),
        "state": str(properties["state"]),
        "source": str(properties["source"]),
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
