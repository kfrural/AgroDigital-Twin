from __future__ import annotations

import math
from collections.abc import Mapping
from typing import Any

import numpy as np
from affine import Affine
from pyproj import Transformer
from rasterio.features import shapes
from shapely.geometry import Polygon, shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import transform, unary_union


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


def vectorize_water_from_ndwi(
    ndwi_array: np.ndarray,
    transform: Affine,
    crs: str,
    threshold: float = 0.1,
    min_area_ha: float = 0.001,
) -> list[Polygon]:
    """Vetoriza corpos d'água a partir de array NDWI recortado.
    Retorna lista de Polygons (shapely) no CRS informado.
    """
    # 1. Máscara binária: NDWI > threshold + finitos
    mask = np.isfinite(ndwi_array) & (ndwi_array > threshold)
    if not np.any(mask):
        return []

    # 2. rasterio.features.shapes() → polígonos
    # shapes() retorna (geometry, value) para cada região conectada com value=True
    polygons: list[Polygon] = []
    for geom_dict, value in shapes(mask.astype(np.uint8), mask=mask, transform=transform):
        if value == 1:  # apenas regiões onde mask=True
            poly = shape(geom_dict)
            if poly.is_valid and not poly.is_empty:
                polygons.append(poly)

    if not polygons:
        return []

    # 3. Filtro área mínima (converte ha → graus² aproximado no centroid)
    # 1 ha ≈ 0.0001 graus² no equador; ajustado pela latitude
    centroid_y = sum(p.centroid.y for p in polygons) / len(polygons)
    deg2_per_ha = 0.0001 / max(0.1, abs(np.cos(np.radians(centroid_y))))
    min_area_deg2 = min_area_ha * deg2_per_ha

    filtered = [p for p in polygons if p.area >= min_area_deg2]
    if not filtered:
        return []

    # 4. union_all + simplify(0.00001) para reduzir fragmentação
    merged = unary_union(filtered)
    if merged.geom_type == "Polygon":
        merged = [merged]
    elif merged.geom_type == "MultiPolygon":
        merged = list(merged.geoms)
    else:
        return []

    simplified = [p.simplify(0.00001, preserve_topology=True) for p in merged]
    valid = [p for p in simplified if p.is_valid and p.area >= min_area_deg2]

    return valid
