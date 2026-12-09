from agrodigital.services.terrain import (
    bbox_from_geometry,
    build_overpass_query,
    osm_to_geojson,
    summarize_elevation,
)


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
    assert "-20.9,-42.8,-20.8,-42.7" in query
