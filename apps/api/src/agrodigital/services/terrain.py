from __future__ import annotations

import statistics
from typing import Any

BBox = tuple[float, float, float, float]

VEGETATION_TAGS = ("natural=wood", "natural=scrub", "landuse=forest")
WATER_TAGS = ("natural=water", "waterway")


def _coordinates_from_geometry(geometry: dict[str, Any]) -> list[list[float]]:
    if geometry.get("type") != "Polygon":
        return []
    rings = geometry.get("coordinates")
    if not isinstance(rings, list) or not rings:
        return []
    exterior = rings[0]
    if not isinstance(exterior, list):
        return []
    return [
        [float(point[0]), float(point[1])]
        for point in exterior
        if isinstance(point, list) and len(point) >= 2
    ]


def bbox_from_geometry(geometry: dict[str, Any]) -> BBox | None:
    points = _coordinates_from_geometry(geometry)
    if not points:
        return None
    longitudes = [point[0] for point in points]
    latitudes = [point[1] for point in points]
    return (
        min(longitudes),
        min(latitudes),
        max(longitudes),
        max(latitudes),
    )


def build_overpass_query(bbox: BBox) -> str:
    min_lon, min_lat, max_lon, max_lat = bbox
    bounds = f"{min_lat},{min_lon},{max_lat},{max_lon}"
    clauses = []
    for tag in (*VEGETATION_TAGS, *WATER_TAGS):
        key, _, value = tag.partition("=")
        selector = f'["{key}"="{value}"]' if value else f'["{key}"]'
        clauses.append(f"way{selector} ({bounds});")
    clauses.append(f'node["natural"="water"] ({bounds});')
    return f"[out:json][timeout:25];({''.join(clauses)});out tags geom meta;"


def _feature_properties(element: dict[str, Any]) -> dict[str, Any]:
    return {
        "osm_id": element.get("id"),
        "osm_type": element.get("type"),
        "osm_timestamp": element.get("timestamp"),
        "tags": element.get("tags", {}),
    }


def _way_geometry(geometry: list[dict[str, Any]]) -> dict[str, Any] | None:
    points = [
        [float(point["lon"]), float(point["lat"])]
        for point in geometry
        if "lon" in point and "lat" in point
    ]
    if len(points) < 2:
        return None
    closed = len(points) >= 4 and points[0] == points[-1]
    if closed:
        return {"type": "Polygon", "coordinates": [points]}
    return {"type": "LineString", "coordinates": points}


def osm_to_geojson(elements: list[dict[str, Any]]) -> dict[str, Any]:
    features: list[dict[str, Any]] = []
    for element in elements:
        element_type = element.get("type")
        if element_type == "node" and "lat" in element and "lon" in element:
            geometry: dict[str, Any] | None = {
                "type": "Point",
                "coordinates": [float(element["lon"]), float(element["lat"])],
            }
        elif element_type == "way":
            raw_geometry = element.get("geometry")
            if not isinstance(raw_geometry, list):
                continue
            geometry = _way_geometry(raw_geometry)
        else:
            continue
        if geometry is None:
            continue
        features.append(
            {
                "type": "Feature",
                "id": f"{element_type}/{element.get('id')}",
                "properties": _feature_properties(element),
                "geometry": geometry,
            }
        )
    return {"type": "FeatureCollection", "features": features}


def summarize_elevation(samples: list[dict[str, Any]]) -> dict[str, Any] | None:
    values = [
        float(sample["elevation_m"])
        for sample in samples
        if sample.get("elevation_m") is not None
    ]
    if not values:
        return None
    minimum = min(values)
    maximum = max(values)
    return {
        "samples": samples,
        "min_elevation_m": round(minimum, 2),
        "max_elevation_m": round(maximum, 2),
        "mean_elevation_m": round(statistics.fmean(values), 2),
        "relief_m": round(maximum - minimum, 2),
        "method": "amostragem de vertices e centroide",
        "validation_status": "derived",
    }
