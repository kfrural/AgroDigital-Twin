from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any

from shapely.geometry import shape


def identify_municipality(
    geometry: Mapping[str, Any],
    municipalities: Mapping[str, Any],
) -> dict[str, str] | None:
    target = shape(dict(geometry))
    for feature in municipalities.get("features", []):
        if not shape(dict(feature["geometry"])).intersects(target):
            continue
        properties = feature["properties"]
        return {
            "name": str(properties["name"]),
            "state": str(properties["state"]),
            "source": str(properties["source"]),
        }
    return None


def resolve_fiscal_module(
    municipality: str,
    records: Sequence[Mapping[str, Any]],
) -> dict[str, Any] | None:
    for record in records:
        if record.get("municipality") == municipality:
            return dict(record)
    return None
