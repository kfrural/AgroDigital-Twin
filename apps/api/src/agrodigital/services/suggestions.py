from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any

from shapely.geometry import mapping
from shapely.geometry.base import BaseGeometry

from agrodigital.services.geometry import as_geometry, clip_to_property

PROCESSING_VERSION = "2026.12.21-sugestoes-v1"
CONFIDENCE = Decimal("0.5000")
OSM_SOURCE_NAME = "OpenStreetMap"
COLLECTION_NAMES = ("vegetation", "water", "buildings")


@dataclass(frozen=True)
class SuggestionRecord:
    category: str
    name: str | None
    geometry: dict[str, Any]
    source_name: str
    source_url: str
    license: str
    method: str
    confidence: Decimal
    observed_at: datetime
    attributes: dict[str, Any]


def _source_info(terrain: Mapping[str, Any]) -> dict[str, Any]:
    sources = terrain.get("sources")
    if not isinstance(sources, list):
        return {}
    for source in sources:
        if isinstance(source, dict) and source.get("name") == OSM_SOURCE_NAME:
            return source
    for source in sources:
        if isinstance(source, dict):
            return source
    return {}


def _observed_at(
    properties: Mapping[str, Any],
    source: Mapping[str, Any],
    processed_at: datetime,
) -> datetime:
    raw = properties.get("osm_timestamp") or source.get("fetched_at")
    if isinstance(raw, str):
        try:
            return datetime.fromisoformat(raw.replace("Z", "+00:00"))
        except ValueError:
            pass
    return processed_at


def _category(collection_name: str, geometry: BaseGeometry) -> str:
    if collection_name == "vegetation":
        return "vegetation"
    if collection_name == "buildings":
        return "building"
    if geometry.geom_type in {"LineString", "MultiLineString"}:
        return "watercourse"
    if geometry.geom_type in {"Point", "MultiPoint"}:
        return "mina"
    return "waterbody"


def _name(category: str, properties: Mapping[str, Any]) -> str:
    tags = properties.get("tags")
    if isinstance(tags, Mapping) and isinstance(tags.get("name"), str):
        return tags["name"]
    return {
        "vegetation": "Vegetação observada",
        "waterbody": "Corpo d'água observado",
        "watercourse": "Curso d'água observado",
        "mina": "Ponto de água observado",
        "building": "Construção observada",
    }[category]


def build_suggestions(
    terrain: Mapping[str, Any],
    property_geometry: BaseGeometry,
    *,
    processed_at: datetime,
) -> list[SuggestionRecord]:
    source = _source_info(terrain)
    source_name = str(source.get("name") or "desconhecida")
    source_url = str(source.get("url") or "simulado")
    license_ = str(source.get("license") or "simulado")
    simulated = "simulado" in source_name.lower() or str(
        source.get("method") or ""
    ).lower() == "simulado"
    method = "osm_feature_mapping_and_clipping"
    if simulated:
        method = "osm_feature_mapping_and_clipping_simulado"
    base_flags = ["confianca_heuristica_nao_calibrada"]
    if simulated:
        base_flags.append("simulado")

    suggestions: list[SuggestionRecord] = []
    for collection_name in COLLECTION_NAMES:
        collection = terrain.get(collection_name)
        features = collection.get("features") if isinstance(collection, dict) else None
        if not isinstance(features, list):
            continue
        for item in features:
            if not isinstance(item, dict):
                continue
            try:
                geometry = as_geometry(item.get("geometry"))
            except (TypeError, ValueError):
                continue
            if geometry.is_empty or not geometry.is_valid:
                continue
            quality_flags = list(base_flags)
            clipped = geometry
            if not property_geometry.covers(geometry):
                try:
                    clipped = clip_to_property(geometry, property_geometry)
                except (TypeError, ValueError):
                    continue
                quality_flags.append("clipped_to_property")
            category = _category(collection_name, clipped)
            properties = item.get("properties")
            if not isinstance(properties, Mapping):
                properties = {}
            osm_id = properties.get("osm_id") or item.get("id") or "desconhecido"
            osm_type = properties.get("osm_type") or "way"
            attributes = {
                "source": source_name,
                "source_url": source_url,
                "license": license_,
                "osm_id": osm_id,
                "osm_type": osm_type,
                "tags": dict(properties.get("tags") or {}),
                "observed_at": properties.get("osm_timestamp") or source.get(
                    "fetched_at"
                ),
                "quality_flags": quality_flags,
                "simulated": simulated,
                "processing_version": PROCESSING_VERSION,
                "suggestion_key": f"{source_name}:{osm_type}:{osm_id}:{category}",
            }
            suggestions.append(
                SuggestionRecord(
                    category=category,
                    name=_name(category, properties),
                    geometry=dict(mapping(clipped)),
                    source_name=source_name,
                    source_url=source_url,
                    license=license_,
                    method=method,
                    confidence=CONFIDENCE,
                    observed_at=_observed_at(properties, source, processed_at),
                    attributes=attributes,
                )
            )
    return suggestions
