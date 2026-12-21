from __future__ import annotations

import math
from collections.abc import Mapping
from typing import Any

from pyproj import Transformer
from shapely.geometry import Polygon, shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import transform


def as_geometry(value: BaseGeometry | Mapping[str, Any]) -> BaseGeometry:
    if isinstance(value, Mapping):
        try:
            return shape(dict(value))
        except (KeyError, TypeError, ValueError) as exc:
            raise ValueError("Invalid GeoJSON geometry") from exc
    if not isinstance(value, BaseGeometry):
        raise TypeError("Expected a Shapely geometry or GeoJSON mapping")
    return value


def clip_to_property(
    geometry: BaseGeometry,
    property_geometry: BaseGeometry,
) -> BaseGeometry:
    if property_geometry.covers(geometry):
        return geometry
    clipped = geometry.intersection(property_geometry)
    if clipped.is_empty:
        raise ValueError("Element geometry must be inside the property")
    if clipped.geom_type in {
        "GeometryCollection",
        "MultiPolygon",
        "MultiLineString",
        "MultiPoint",
    }:
        polygons = [
            part
            for part in clipped.geoms
            if part.geom_type in {"Polygon", "MultiPolygon"} and not part.is_empty
        ]
        lines = [
            part
            for part in clipped.geoms
            if part.geom_type in {"LineString", "MultiLineString"}
            and not part.is_empty
        ]
        points = [
            part
            for part in clipped.geoms
            if part.geom_type in {"Point", "MultiPoint"} and not part.is_empty
        ]
        if polygons:
            clipped = max(polygons, key=lambda part: part.area)
        elif lines:
            clipped = max(lines, key=lambda part: part.length)
        elif points:
            clipped = points[0]
    if geometry.geom_type == "Polygon" and clipped.geom_type in {
        "Polygon",
        "MultiPolygon",
    }:
        return clipped
    if geometry.geom_type == "LineString" and clipped.geom_type in {
        "LineString",
        "MultiLineString",
    }:
        return clipped
    if geometry.geom_type == "Point" and clipped.geom_type == "Point":
        return clipped
    raise ValueError("Element geometry must be inside the property")


def validate_polygon(value: BaseGeometry | Mapping[str, Any]) -> Polygon:
    geometry = as_geometry(value)
    if geometry.is_empty:
        raise ValueError("Geometry must not be empty")
    if not isinstance(geometry, Polygon):
        raise ValueError("Geometry must be a Polygon")
    if not geometry.is_valid:
        raise ValueError("Polygon must be topologically valid")
    if geometry.area <= 0:
        raise ValueError("Polygon area must be positive")
    min_x, min_y, max_x, max_y = geometry.bounds
    if not (-180 <= min_x <= max_x <= 180):
        raise ValueError("Longitude values must be within EPSG:4326 bounds")
    if not (-90 <= min_y <= max_y <= 90):
        raise ValueError("Latitude values must be within EPSG:4326 bounds")
    return geometry


def utm_epsg(longitude: float, latitude: float) -> int:
    zone = int(math.floor((longitude + 180.0) / 6.0)) + 1
    zone = min(60, max(1, zone))
    return (32700 if latitude < 0 else 32600) + zone


def to_utm(geometry: BaseGeometry) -> BaseGeometry:
    centroid = geometry.centroid
    if centroid.is_empty:
        raise ValueError("Geometry must have a centroid")
    epsg = utm_epsg(centroid.x, centroid.y)
    transformer = Transformer.from_crs(
        "EPSG:4326",
        f"EPSG:{epsg}",
        always_xy=True,
    )
    return transform(transformer.transform, geometry)


def area_hectares(value: BaseGeometry | Mapping[str, Any]) -> float:
    polygon = validate_polygon(value)
    projected = to_utm(polygon)
    return float(projected.area / 10_000.0)


def perimeter_meters(value: BaseGeometry | Mapping[str, Any]) -> float:
    polygon = validate_polygon(value)
    projected = to_utm(polygon)
    return float(projected.length)
