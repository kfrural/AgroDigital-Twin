from __future__ import annotations

import statistics
from datetime import datetime, timedelta, timezone
from typing import Any, cast

import httpx
from geoalchemy2 import WKBElement
from geoalchemy2.shape import to_shape
from shapely.geometry import mapping
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.config import Settings
from agrodigital.models import Property, TerrainSnapshot

BBox = tuple[float, float, float, float]

VEGETATION_TAGS = ("natural=wood", "natural=scrub", "landuse=forest")
WATER_TAGS = ("natural=water", "waterway")


def _coordinates_from_geometry(geometry: dict[str, Any]) -> list[list[float]]:
    if geometry.get("type") != "Polygon":
        return []
    rings = geometry.get("coordinates")
    if not isinstance(rings, (list, tuple)) or not rings:
        return []
    exterior = rings[0]
    if not isinstance(exterior, (list, tuple)):
        return []
    return [
        [float(point[0]), float(point[1])]
        for point in exterior
        if isinstance(point, (list, tuple)) and len(point) >= 2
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


def _empty_collection() -> dict[str, Any]:
    return {"type": "FeatureCollection", "features": []}


def _geometry_geojson(property_: Property) -> dict[str, Any]:
    return dict(mapping(to_shape(cast(WKBElement, property_.geometry))))


def _sample_points(geometry: dict[str, Any]) -> list[dict[str, float]]:
    points = _coordinates_from_geometry(geometry)
    if points and points[0] == points[-1]:
        points = points[:-1]
    if not points:
        return []
    if len(points) > 8:
        step = (len(points) - 1) / 7
        points = [points[round(index * step)] for index in range(8)]
    centroid = [
        statistics.fmean(point[0] for point in points),
        statistics.fmean(point[1] for point in points),
    ]
    samples = [
        {"longitude": point[0], "latitude": point[1]}
        for point in [*points, centroid]
    ]
    return samples


def _source(
    name: str,
    url: str,
    license_: str,
    method: str,
    now: datetime,
) -> dict[str, Any]:
    return {
        "name": name,
        "url": url,
        "license": license_,
        "fetched_at": now.isoformat(),
        "method": method,
    }


def fetch_elevation(
    geometry: dict[str, Any],
    settings: Settings,
    client: httpx.Client,
) -> dict[str, Any] | None:
    points = _sample_points(geometry)
    if not points:
        return None
    params = {
        "latitude": ",".join(str(point["latitude"]) for point in points),
        "longitude": ",".join(str(point["longitude"]) for point in points),
    }
    try:
        response = client.get(
            settings.terrain_elevation_url,
            params=params,
            timeout=settings.terrain_http_timeout_seconds,
        )
        response.raise_for_status()
        elevations = response.json().get("elevation")
    except (httpx.HTTPError, ValueError):
        return None
    if not isinstance(elevations, list) or len(elevations) != len(points):
        return None
    samples = [
        {**point, "elevation_m": float(elevation)}
        for point, elevation in zip(points, elevations, strict=False)
        if isinstance(elevation, (int, float))
    ]
    return summarize_elevation(samples)


def _is_vegetation(element: dict[str, Any]) -> bool:
    tags = element.get("tags") or {}
    return tags.get("natural") in {"wood", "scrub"} or tags.get("landuse") == "forest"


def _is_water(element: dict[str, Any]) -> bool:
    tags = element.get("tags") or {}
    return tags.get("natural") == "water" or "waterway" in tags


def fetch_osm_layers(
    geometry: dict[str, Any],
    settings: Settings,
    client: httpx.Client,
) -> tuple[dict[str, Any], dict[str, Any], list[str]]:
    bbox = bbox_from_geometry(geometry)
    if bbox is None:
        return (
            _empty_collection(),
            _empty_collection(),
            ["Perímetro indisponível para consulta ao OpenStreetMap."],
        )
    query = build_overpass_query(bbox)
    try:
        response = client.post(
            settings.terrain_overpass_url,
            data={"data": query},
            headers={"User-Agent": "AgroDigitalTwin/1.0"},
            timeout=settings.terrain_http_timeout_seconds,
        )
        response.raise_for_status()
        elements = response.json().get("elements", [])
    except (httpx.HTTPError, ValueError):
        return (
            _empty_collection(),
            _empty_collection(),
            ["OpenStreetMap indisponível para a área consultada."],
        )
    if not isinstance(elements, list):
        return (
            _empty_collection(),
            _empty_collection(),
            ["OpenStreetMap indisponível para a área consultada."],
        )
    vegetation = osm_to_geojson(
        [
            element
            for element in elements
            if isinstance(element, dict) and _is_vegetation(element)
        ]
    )
    water = osm_to_geojson(
        [
            element
            for element in elements
            if isinstance(element, dict) and _is_water(element)
        ]
    )
    limitations = [
        "OpenStreetMap pode não cobrir toda a propriedade; "
        "ausência de feição não indica ausência real."
    ]
    return vegetation, water, limitations


def _osm_unavailable(limitations: list[str]) -> bool:
    return any("OpenStreetMap indisponível" in item for item in limitations)


def load_or_refresh_terrain(
    property_: Property,
    session: Session,
    settings: Settings,
    client: httpx.Client,
) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    snapshot = session.scalar(
        select(TerrainSnapshot).where(TerrainSnapshot.property_id == property_.id)
    )
    if snapshot is not None and snapshot.expires_at > now:
        return {**snapshot.payload, "stale": False}

    geometry = _geometry_geojson(property_)
    topography = fetch_elevation(geometry, settings, client)
    vegetation, water, limitations = fetch_osm_layers(geometry, settings, client)
    osm_unavailable = _osm_unavailable(limitations)
    limitations = [item for item in limitations if not _osm_unavailable([item])]
    if topography is None:
        limitations.append("Open-Meteo indisponível para elevação.")
    if osm_unavailable:
        limitations.append("OpenStreetMap indisponível para a área consultada.")

    if topography is not None and not osm_unavailable:
        status = "ok"
    elif topography is None and osm_unavailable:
        status = "unavailable"
    else:
        status = "partial"

    sources: list[dict[str, Any]] = []
    if topography is not None:
        sources.append(
            _source(
                "Open-Meteo Elevation",
                settings.terrain_elevation_url,
                "Open-Meteo terms",
                "api",
                now,
            )
        )
    if not osm_unavailable:
        sources.append(
            _source(
                "OpenStreetMap",
                settings.terrain_overpass_url,
                "ODbL",
                "overpass",
                now,
            )
        )

    payload = {
        "property_id": str(property_.id),
        "status": status,
        "stale": False,
        "generated_at": now.isoformat(),
        "sources": sources,
        "topography": topography,
        "vegetation": vegetation,
        "water": water,
        "limitations": limitations,
    }

    if status == "unavailable":
        if snapshot is not None:
            return {**snapshot.payload, "stale": True}
        return payload

    if snapshot is None:
        snapshot = TerrainSnapshot(
            property_id=property_.id,
            payload=payload,
            fetched_at=now,
            expires_at=now + timedelta(hours=settings.terrain_cache_hours),
        )
        session.add(snapshot)
    else:
        snapshot.payload = payload
        snapshot.fetched_at = now
        snapshot.expires_at = now + timedelta(hours=settings.terrain_cache_hours)
    session.commit()
    return payload
