from typing import Any

from agrodigital.config import get_settings
from agrodigital.services.terrain import (
    bbox_from_geometry,
    build_overpass_query,
    fetch_osm_layers,
    osm_to_geojson,
    summarize_elevation,
)


class FakeResponse:
    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict[str, Any]:
        return {
            "elements": [
                {
                    "type": "way",
                    "id": 4,
                    "tags": {"building": "yes"},
                    "geometry": [
                        {"lon": -42.8, "lat": -20.9},
                        {"lon": -42.7, "lat": -20.9},
                        {"lon": -42.8, "lat": -20.9},
                    ],
                }
            ]
        }


class FakeClient:
    def __init__(self) -> None:
        self.query = ""

    def post(self, url: str, **kwargs: Any) -> FakeResponse:
        self.query = str(kwargs.get("data"))
        return FakeResponse()


def test_osm_to_geojson_converts_node_and_closed_way():
    result = osm_to_geojson(
        [
            {
                "type": "node",
                "id": 1,
                "lat": -20.9,
                "lon": -42.8,
                "tags": {"natural": "water"},
            },
            {
                "type": "way",
                "id": 2,
                "geometry": [
                    {"lat": -20.9, "lon": -42.8},
                    {"lat": -20.9, "lon": -42.7},
                    {"lat": -20.8, "lon": -42.7},
                    {"lat": -20.9, "lon": -42.8},
                ],
                "tags": {"natural": "wood"},
            },
        ]
    )

    assert [feature["geometry"]["type"] for feature in result["features"]] == [
        "Point",
        "Polygon",
    ]
    assert result["features"][1]["properties"]["osm_id"] == 2


def test_osm_to_geojson_keeps_open_way_as_linestring():
    result = osm_to_geojson(
        [
            {
                "type": "way",
                "id": 3,
                "geometry": [
                    {"lat": -20.9, "lon": -42.8},
                    {"lat": -20.9, "lon": -42.7},
                ],
                "tags": {"waterway": "stream"},
            },
        ]
    )

    assert result["features"][0]["geometry"]["type"] == "LineString"


def test_summarize_elevation_returns_none_without_samples():
    assert summarize_elevation([]) is None


def test_summarize_elevation_calculates_relief():
    result = summarize_elevation(
        [
            {"longitude": -42.8, "latitude": -20.9, "elevation_m": 402.0},
            {"longitude": -42.7, "latitude": -20.9, "elevation_m": 443.0},
        ]
    )

    assert result is not None
    assert result["min_elevation_m"] == 402.0
    assert result["max_elevation_m"] == 443.0
    assert result["relief_m"] == 41.0


def test_bbox_from_polygon_and_build_overpass_query():
    bbox = bbox_from_geometry(
        {
            "type": "Polygon",
            "coordinates": [
                [
                    [-42.8, -20.9],
                    [-42.7, -20.9],
                    [-42.7, -20.8],
                    [-42.8, -20.9],
                ]
            ],
        }
    )

    assert bbox == (-42.8, -20.9, -42.7, -20.8)
    assert bbox is not None
    query = build_overpass_query(bbox)
    assert "natural" in query
    assert "water" in query
    assert '["building"]' in query
    assert "-20.9,-42.8,-20.8,-42.7" in query


def test_fetch_osm_layers_returns_buildings_collection() -> None:
    geometry = {
        "type": "Polygon",
        "coordinates": [
            [
                [-42.8, -20.9],
                [-42.7, -20.9],
                [-42.7, -20.8],
                [-42.8, -20.8],
                [-42.8, -20.9],
            ]
        ],
    }
    client = FakeClient()

    vegetation, water, buildings, limitations = fetch_osm_layers(
        geometry, get_settings(), client
    )

    assert vegetation["features"] == []
    assert water["features"] == []
    assert [item["properties"]["osm_id"] for item in buildings["features"]] == [4]
    assert limitations
