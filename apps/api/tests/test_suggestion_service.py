from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from shapely.geometry import box, shape

from agrodigital.services.suggestions import PROCESSING_VERSION, build_suggestions

PROCESSED_AT = datetime(2026, 12, 21, 12, 0, tzinfo=timezone.utc)
OBSERVED_AT = "2026-12-20T10:00:00+00:00"
PROPERTY = box(-43.94, -19.92, -43.93, -19.91)
SOURCE_URL = "https://overpass-api.de/api/interpreter"


def feature(
    geometry: dict[str, Any],
    osm_id: int,
    tags: dict[str, Any],
    osm_type: str = "way",
) -> dict[str, Any]:
    return {
        "type": "Feature",
        "id": f"{osm_type}/{osm_id}",
        "geometry": geometry,
        "properties": {
            "osm_id": osm_id,
            "osm_type": osm_type,
            "osm_timestamp": OBSERVED_AT,
            "tags": tags,
        },
    }


def polygon(min_x: float, min_y: float, max_x: float, max_y: float) -> dict[str, Any]:
    return {
        "type": "Polygon",
        "coordinates": [
            [
                [min_x, min_y],
                [max_x, min_y],
                [max_x, max_y],
                [min_x, max_y],
                [min_x, min_y],
            ]
        ],
    }


def terrain(
    *,
    name: str = "OpenStreetMap",
    vegetation: list[dict[str, Any]] | None = None,
    water: list[dict[str, Any]] | None = None,
    buildings: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    return {
        "sources": [
            {
                "name": name,
                "url": SOURCE_URL if name == "OpenStreetMap" else "simulado",
                "license": "ODbL" if name == "OpenStreetMap" else "simulado",
                "fetched_at": PROCESSED_AT.isoformat(),
                "method": "overpass" if name == "OpenStreetMap" else "simulado",
            }
        ],
        "vegetation": {"type": "FeatureCollection", "features": vegetation or []},
        "water": {"type": "FeatureCollection", "features": water or []},
        "buildings": {"type": "FeatureCollection", "features": buildings or []},
    }


def test_build_suggestions_maps_osm_categories() -> None:
    snapshot = terrain(
        vegetation=[
            feature(
                polygon(-43.938, -19.918, -43.936, -19.916),
                101,
                {"natural": "wood", "name": "Mata"},
            ),
        ],
        water=[
            feature(
                polygon(-43.934, -19.918, -43.932, -19.916),
                201,
                {"natural": "water"},
            ),
            feature(
                {
                    "type": "LineString",
                    "coordinates": [[-43.938, -19.914], [-43.932, -19.914]],
                },
                202,
                {"waterway": "stream"},
            ),
            feature(
                {"type": "Point", "coordinates": [-43.935, -19.913]},
                203,
                {"natural": "spring"},
                osm_type="node",
            ),
        ],
        buildings=[
            feature(
                polygon(-43.939, -19.913, -43.937, -19.912),
                301,
                {"building": "yes"},
            ),
        ],
    )

    suggestions = build_suggestions(snapshot, PROPERTY, processed_at=PROCESSED_AT)

    assert [item.category for item in suggestions] == [
        "vegetation",
        "waterbody",
        "watercourse",
        "mina",
        "building",
    ]
    assert suggestions[0].name == "Mata"


def test_build_suggestions_clips_and_flags_outside_feature() -> None:
    snapshot = terrain(
        vegetation=[
            feature(
                polygon(-43.941, -19.919, -43.935, -19.915),
                102,
                {"natural": "wood"},
            ),
        ]
    )

    suggestions = build_suggestions(snapshot, PROPERTY, processed_at=PROCESSED_AT)

    assert len(suggestions) == 1
    assert shape(suggestions[0].geometry).covered_by(PROPERTY)
    assert "clipped_to_property" in suggestions[0].attributes["quality_flags"]


def test_build_suggestions_skips_empty_after_clip() -> None:
    snapshot = terrain(
        vegetation=[
            feature(polygon(-44.5, -20.5, -44.4, -20.4), 103, {"natural": "wood"}),
        ]
    )

    assert build_suggestions(snapshot, PROPERTY, processed_at=PROCESSED_AT) == []


def test_build_suggestions_labels_simulated_terrain() -> None:
    snapshot = terrain(
        name="simulado",
        vegetation=[
            feature(
                polygon(-43.938, -19.918, -43.936, -19.916),
                104,
                {"natural": "wood"},
            ),
        ],
    )

    suggestions = build_suggestions(snapshot, PROPERTY, processed_at=PROCESSED_AT)

    assert len(suggestions) == 1
    assert suggestions[0].source_name == "simulado"
    assert "simulado" in suggestions[0].attributes["quality_flags"]
    assert "simulado" in suggestions[0].method
    assert suggestions[0].attributes["simulated"] is True


def test_build_suggestions_has_traceability_fields() -> None:
    snapshot = terrain(
        vegetation=[
            feature(
                polygon(-43.938, -19.918, -43.936, -19.916),
                101,
                {"natural": "wood"},
            ),
        ]
    )

    first = build_suggestions(snapshot, PROPERTY, processed_at=PROCESSED_AT)[0]
    second = build_suggestions(snapshot, PROPERTY, processed_at=PROCESSED_AT)[0]

    assert first.source_name == "OpenStreetMap"
    assert first.source_url == SOURCE_URL
    assert first.license == "ODbL"
    assert first.method == "osm_feature_mapping_and_clipping"
    assert first.confidence == Decimal("0.5")
    assert first.observed_at == datetime(2026, 12, 20, 10, 0, tzinfo=timezone.utc)
    assert first.attributes["processing_version"] == PROCESSING_VERSION
    assert first.attributes["suggestion_key"] == "OpenStreetMap:way:101:vegetation"
    assert first.attributes["suggestion_key"] == second.attributes["suggestion_key"]
