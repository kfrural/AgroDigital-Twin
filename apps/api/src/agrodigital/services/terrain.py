from __future__ import annotations

import statistics
from datetime import datetime, timedelta, timezone
from typing import Any, cast

import httpx
from geoalchemy2 import WKBElement
from geoalchemy2.shape import to_shape
from shapely.geometry import Point, mapping, shape
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.config import Settings
from agrodigital.models import Indicator, Property, TerrainSnapshot

BBox = tuple[float, float, float, float]

VEGETATION_TAGS = (
    "natural=wood",
    "natural=scrub",
    "natural=grassland",
    "natural=heath",
    "natural=wetland",
    "landuse=forest",
    "landuse=farmland",
    "landuse=orchard",
    "landuse=vineyard",
    "landuse=meadow",
    "landuse=grass",
)
WATER_TAGS = (
    "natural=water",
    "natural=spring",
    "natural=wetland",
    "waterway=river",
    "waterway=stream",
    "waterway=canal",
    "waterway=ditch",
    "water=pond",
    "water=reservoir",
    "water=lake",
    "landuse=reservoir",
)
BUILDING_TAGS = ("building",)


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
    bounds = f"({min_lat},{min_lon},{max_lat},{max_lon})"
    clauses: list[str] = []
    for tag in (*VEGETATION_TAGS, *WATER_TAGS, *BUILDING_TAGS):
        key, _, value = tag.partition("=")
        selector = f'["{key}"="{value}"]' if value else f'["{key}"]'
        clauses.append(f"way{selector}{bounds};")
        clauses.append(f"relation{selector}{bounds};")
    clauses.append(f'node["natural"="water"]{bounds};')
    clauses.append(f'node["natural"="spring"]{bounds};')
    clauses.append(f'node["waterway"]{bounds};')
    return f"[out:json][timeout:25];({''.join(clauses)});out tags geom center;"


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


def _relation_geometry(element: dict[str, Any]) -> dict[str, Any] | None:
    center = element.get("center")
    if isinstance(center, dict) and "lat" in center and "lon" in center:
        return {
            "type": "Point",
            "coordinates": [float(center["lon"]), float(center["lat"])],
        }
    bounds = element.get("bounds")
    required_keys = {"minlon", "minlat", "maxlon", "maxlat"}
    if isinstance(bounds, dict) and required_keys <= set(bounds):
        minlon = float(bounds["minlon"])
        minlat = float(bounds["minlat"])
        maxlon = float(bounds["maxlon"])
        maxlat = float(bounds["maxlat"])
        return {
            "type": "Polygon",
            "coordinates": [[
                [minlon, minlat],
                [maxlon, minlat],
                [maxlon, maxlat],
                [minlon, maxlat],
                [minlon, minlat],
            ]],
        }
    return None


def _is_vegetation(element: dict[str, Any]) -> bool:
    tags = element.get("tags") or {}
    natural = tags.get("natural")
    landuse = tags.get("landuse")
    return natural in {"wood", "scrub", "grassland", "heath"} or landuse in {
        "forest",
        "farmland",
        "orchard",
        "vineyard",
        "meadow",
        "grass",
    }


def _is_water(element: dict[str, Any]) -> bool:
    tags = element.get("tags") or {}
    natural = tags.get("natural")
    return (
        natural in {"water", "spring", "wetland"}
        or "waterway" in tags
        or "water" in tags
        or tags.get("landuse") == "reservoir"
    )


def _is_building(element: dict[str, Any]) -> bool:
    tags = element.get("tags") or {}
    return "building" in tags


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
        elif element_type == "relation":
            geometry = _relation_geometry(element)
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


def _distance_sq(a: dict[str, Any], b: dict[str, Any]) -> float:
    return (float(a["longitude"]) - float(b["longitude"])) ** 2 + (
        float(a["latitude"]) - float(b["latitude"])
    ) ** 2


def _select_important_points(
    samples: list[dict[str, Any]], limit: int = 10
) -> list[dict[str, Any]]:
    if not samples:
        return []
    if len(samples) <= limit:
        return samples

    by_min = min(samples, key=lambda item: float(item["elevation_m"]))
    by_max = max(samples, key=lambda item: float(item["elevation_m"]))
    selected: list[dict[str, Any]] = []
    seen: set[tuple[float, float, float]] = set()

    def add(sample: dict[str, Any]) -> None:
        key = (
            round(float(sample["longitude"]), 6),
            round(float(sample["latitude"]), 6),
            round(float(sample["elevation_m"]), 2),
        )
        if key in seen:
            return
        seen.add(key)
        selected.append(sample)

    add(by_min)
    add(by_max)

    remaining = [sample for sample in samples if sample not in selected]
    while len(selected) < limit and remaining:
        best = None
        best_score = -1.0
        for candidate in remaining:
            score = min(_distance_sq(candidate, chosen) for chosen in selected)
            if score > best_score:
                best_score = score
                best = candidate
        if best is None:
            break
        add(best)
        remaining = [sample for sample in remaining if sample not in selected]

    # stable order: highest, lowest, then by lat/lon
    def sort_key(item: dict[str, Any]) -> tuple[int, float, float]:
        elev = float(item["elevation_m"])
        if item is by_max:
            return (0, -elev, float(item["latitude"]))
        if item is by_min:
            return (1, elev, float(item["latitude"]))
        return (2, -float(item["latitude"]), float(item["longitude"]))

    return sorted(selected[:limit], key=sort_key)


def _summarize_elevation(samples: list[dict[str, Any]]) -> dict[str, Any] | None:
    if not samples:
        return None
    elevations = [
        float(sample["elevation_m"]) for sample in samples if "elevation_m" in sample
    ]
    if not elevations:
        return None
    minimum = min(elevations)
    maximum = max(elevations)
    return {
        "min_elevation_m": round(minimum, 2),
        "max_elevation_m": round(maximum, 2),
        "mean_elevation_m": round(statistics.fmean(elevations), 2),
        "relief_m": round(maximum - minimum, 2),
    }


def _sample_points(
    geometry: dict[str, Any],
    max_points: int = 24,
) -> list[dict[str, float]]:
    raw_points = _coordinates_from_geometry(geometry)
    ring = list(raw_points)
    if ring and ring[0] == ring[-1]:
        ring = ring[:-1]
    if not ring:
        return []

    selected: list[list[float]] = []
    if len(ring) <= max_points:
        selected = ring
    else:
        step = (len(ring) - 1) / (max_points - 1)
        selected = [ring[round(index * step)] for index in range(max_points)]

    try:
        polygon = shape(geometry)
    except Exception:
        polygon = None

    if polygon is None or polygon.is_empty:
        centroid = [
            statistics.fmean(point[0] for point in ring),
            statistics.fmean(point[1] for point in ring),
        ]
        selected.append(centroid)
    else:
        if polygon.geom_type == "Polygon":
            poly = polygon
        elif polygon.geom_type == "MultiPolygon":
            poly = max(polygon.geoms, key=lambda item: item.area)
        else:
            poly = polygon.convex_hull
        centroid_point = poly.centroid
        centroid = [float(centroid_point.x), float(centroid_point.y)]
        minx, miny, maxx, maxy = poly.bounds
        target = max(16, min(49, max_points * 2))
        side = max(4, int(target**0.5))
        lon_step = (maxx - minx) / (side + 1)
        lat_step = (maxy - miny) / (side + 1)
        grid: list[list[float]] = []
        if lon_step > 0 and lat_step > 0:
            for row in range(1, side + 1):
                lat = miny + lat_step * row
                for col in range(1, side + 1):
                    lon = minx + lon_step * col
                    point = Point(lon, lat)
                    if poly.covers(point):
                        grid.append([lon, lat])
        if len(grid) > 48:
            step_g = (len(grid) - 1) / 47
            grid = [grid[round(i * step_g)] for i in range(48)]
        selected.extend(grid)
        selected.append(centroid)

    # dedupe rounded coords
    deduped: list[list[float]] = []
    seen: set[tuple[float, float]] = set()
    for point in selected:
        key = (round(point[0], 6), round(point[1], 6))
        if key in seen:
            continue
        seen.add(key)
        deduped.append(point)

    # hard cap to avoid huge external requests
    if len(deduped) > 80:
        step = (len(deduped) - 1) / 79
        deduped = [deduped[round(i * step)] for i in range(80)]

    return [{"longitude": point[0], "latitude": point[1]} for point in deduped]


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
    max_points: int = 24,
) -> dict[str, Any] | None:
    points = _sample_points(geometry, max_points)
    if not points:
        return None
    elevations: list[float] = []
    batch_size = 100
    for start_index in range(0, len(points), batch_size):
        batch = points[start_index : start_index + batch_size]
        params = {
            "latitude": ",".join(str(point["latitude"]) for point in batch),
            "longitude": ",".join(str(point["longitude"]) for point in batch),
        }
        try:
            response = client.get(settings.terrain_elevation_url, params=params)
            response.raise_for_status()
            payload = response.json()
        except (httpx.HTTPError, ValueError):
            return None
        values = payload.get("elevation")
        if not isinstance(values, list) or len(values) != len(batch):
            return None
        elevations.extend(float(value) for value in values)
    samples = [
        {
            **point,
            "elevation_m": round(elevation, 2),
        }
        for point, elevation in zip(points, elevations, strict=False)
    ]
    summary = _summarize_elevation(samples)
    if summary is None:
        return None
    important = _select_important_points(samples, limit=10)
    return {
        **summary,
        "samples": important,
        "sample_count": len(samples),
        "method": "open_meteo_elevation_api_sampled_grid_and_centroid",
        "validation_status": "not_applicable",
    }


def fetch_osm_layers(
    geometry: dict[str, Any],
    settings: Settings,
    client: httpx.Client,
) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any], list[str]]:
    bbox = bbox_from_geometry(geometry)
    if bbox is None:
        return (
            _empty_collection(),
            _empty_collection(),
            _empty_collection(),
            ["Perímetro indisponível para consulta ao OpenStreetMap."],
        )
    query = build_overpass_query(bbox)
    endpoints = [
        settings.terrain_overpass_url,
        "https://overpass.kumi.systems/api/interpreter",
        "https://overpass-api.de/api/interpreter",
    ]
    seen: set[str] = set()
    ordered_endpoints: list[str] = []
    for endpoint in endpoints:
        if endpoint and endpoint not in seen:
            seen.add(endpoint)
            ordered_endpoints.append(endpoint)

    elements: list[dict[str, Any]] | None = None
    for endpoint in ordered_endpoints:
        try:
            response = client.post(
                endpoint,
                data={"data": query},
                headers={"User-Agent": "AgroDigitalTwin/1.0"},
                timeout=settings.terrain_http_timeout_seconds,
            )
            response.raise_for_status()
            payload = response.json().get("elements", [])
        except (httpx.HTTPError, ValueError):
            continue
        if isinstance(payload, list):
            elements = [item for item in payload if isinstance(item, dict)]
            break

    if elements is None:
        return (
            _empty_collection(),
            _empty_collection(),
            _empty_collection(),
            ["OpenStreetMap indisponível para a área consultada."],
        )

    vegetation = osm_to_geojson(
        [element for element in elements if _is_vegetation(element)]
    )
    water = osm_to_geojson([element for element in elements if _is_water(element)])
    buildings = osm_to_geojson(
        [element for element in elements if _is_building(element)]
    )
    limitations = [
        "OpenStreetMap pode não cobrir toda a propriedade rural; "
        "ausência de feição não indica ausência real de vegetação, água ou construções."
    ]
    if (
        not vegetation.get("features")
        and not water.get("features")
        and not buildings.get("features")
    ):
        limitations.append(
            "Nenhuma feição de vegetação/água/construção encontrada no OpenStreetMap "
            "para esta área. Em áreas rurais, isso pode indicar falta de "
            "mapeamento OSM."
        )
    return vegetation, water, buildings, limitations


def _osm_unavailable(limitations: list[str]) -> bool:
    return any("OpenStreetMap indisponível" in item for item in limitations)


def _latest_indicator_summary(session: Session, property_id) -> dict[str, Any] | None:
    scalars = getattr(session, "scalars", None)
    if scalars is None:
        return None
    rows = scalars(
        select(Indicator)
        .where(
            Indicator.property_id == property_id,
            Indicator.code.in_(["NDVI", "NDWI"]),
        )
        .order_by(Indicator.computed_at.desc())
    ).all()
    if not rows:
        return None
    latest: dict[str, Indicator] = {}
    for row in rows:
        latest.setdefault(row.code, row)
    summary: dict[str, Any] = {"available": True}
    if ndvi := latest.get("NDVI"):
        summary["ndvi"] = {
            "value": ndvi.value,
            "unit": ndvi.unit,
            "computed_at": ndvi.computed_at.isoformat(),
            "method": ndvi.method,
            "validation_status": ndvi.validation_status,
        }
    if ndwi := latest.get("NDWI"):
        summary["ndwi"] = {
            "value": ndwi.value,
            "unit": ndwi.unit,
            "computed_at": ndwi.computed_at.isoformat(),
            "method": ndwi.method,
            "validation_status": ndwi.validation_status,
        }
    return summary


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
        payload = snapshot.payload or {}
        topo = payload.get("topography")
        samples = topo.get("samples") if isinstance(topo, dict) else None
        has_new_shape = (
            isinstance(topo, dict)
            and isinstance(samples, list)
            and topo.get("sample_count")
            and len(samples) <= 12
        )
        if has_new_shape:
            return {
                **payload,
                "buildings": payload.get("buildings") or _empty_collection(),
                "stale": False,
            }

    geometry = _geometry_geojson(property_)
    topography = fetch_elevation(geometry, settings, client, max_points=24)
    vegetation, water, buildings, limitations = fetch_osm_layers(
        geometry, settings, client
    )
    osm_unavailable = _osm_unavailable(limitations)
    limitations = [item for item in limitations if not _osm_unavailable([item])]
    sentinel = _latest_indicator_summary(session, property_.id)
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
        "buildings": buildings,
        "limitations": limitations,
    }
    if sentinel is not None:
        payload["sentinel"] = sentinel
        sources.append(
            _source(
                "Sentinel-2 NDVI/NDWI (pipeline)",
                "https://dataspace.copernicus.eu/",
                "Copernicus Sentinel data",
                "ndvi_ndwi_pipeline",
                now,
            )
        )

    if status == "unavailable":
        if snapshot is not None:
            payload = snapshot.payload or {}
            return {
                **payload,
                "buildings": payload.get("buildings") or _empty_collection(),
                "stale": True,
            }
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
