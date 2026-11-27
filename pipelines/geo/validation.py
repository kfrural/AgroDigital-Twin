from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.geometry.base import BaseGeometry


def _normalize_crs(value: object) -> str | None:
    if value is None:
        return None
    to_epsg = getattr(value, "to_epsg", None)
    if callable(to_epsg):
        try:
            code = to_epsg()
        except (TypeError, ValueError):
            code = None
        if isinstance(code, int) and code > 0:
            return f"EPSG:{code}"
    text = str(value).strip().upper()
    if not text:
        return None
    if text in {"WGS84", "WGS_1984", "WGS 84"}:
        return "EPSG:4326"
    text = text.removeprefix("EPSG:")
    if text.isdigit():
        return f"EPSG:{int(text)}"
    return "".join(text.split())


def same_crs(left: object, right: object) -> bool:
    normalized_left = _normalize_crs(left)
    normalized_right = _normalize_crs(right)
    return normalized_left is not None and normalized_left == normalized_right


def is_valid_polygon(value: BaseGeometry | Mapping[str, Any]) -> bool:
    try:
        geometry = shape(dict(value)) if isinstance(value, Mapping) else value
    except (KeyError, TypeError, ValueError):
        return False
    if not isinstance(geometry, (Polygon, MultiPolygon)):
        return False
    if geometry.is_empty or not geometry.is_valid:
        return False
    if geometry.area <= 0:
        return False
    min_x, min_y, max_x, max_y = geometry.bounds
    return -180 <= min_x <= max_x <= 180 and -90 <= min_y <= max_y <= 90


def validate_raster_metadata(
    metadata: Mapping[str, Any],
    *,
    expected_crs: object | None = None,
) -> dict[str, Any]:
    result = dict(metadata)
    for key in ("width", "height", "count"):
        value = result.get(key)
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise ValueError(f"Raster metadata requires positive integer {key}")
    if result.get("transform") is None:
        raise ValueError("Raster metadata requires a transform")
    if result.get("crs") is None:
        raise ValueError("Raster metadata requires a CRS")
    if expected_crs is not None and not same_crs(result["crs"], expected_crs):
        raise ValueError("Raster CRS does not match the expected CRS")
    return result
