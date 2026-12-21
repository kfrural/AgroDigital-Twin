import math

import pytest
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box

from agrodigital.services.classification import classify_fiscal_module
from agrodigital.services.geometry import (
    area_hectares,
    clip_to_property,
    perimeter_meters,
    validate_polygon,
)

PROPERTY = box(-43.94, -19.92, -43.93, -19.91)


def test_validate_polygon_rejects_invalid_geometry(bowtie_wgs84: Polygon) -> None:
    with pytest.raises(ValueError, match="topologically valid"):
        validate_polygon(bowtie_wgs84)


def test_validate_polygon_rejects_non_polygon() -> None:
    with pytest.raises(ValueError, match="must be a Polygon"):
        validate_polygon(Point(0.0, 0.0))


def test_area_hectares_known_value(square_wgs84: Polygon) -> None:
    assert math.isclose(area_hectares(square_wgs84), 123.1, rel_tol=0.02)


def test_perimeter_meters_known_value(square_wgs84: Polygon) -> None:
    assert math.isclose(perimeter_meters(square_wgs84), 4438.0, rel_tol=0.02)


@pytest.mark.parametrize(
    ("area_ha", "modulo_fiscal", "expected"),
    [
        (80.0, 20.0, "pequena"),
        (80.01, 20.0, "media"),
        (300.0, 20.0, "media"),
        (300.01, 20.0, "grande"),
    ],
)
def test_classify_fiscal_module_boundaries(
    area_ha: float,
    modulo_fiscal: float,
    expected: str,
) -> None:
    assert classify_fiscal_module(area_ha, modulo_fiscal) == expected


def test_classify_fiscal_module_rejects_invalid_module() -> None:
    with pytest.raises(ValueError, match="modulo_fiscal"):
        classify_fiscal_module(10.0, 0.0)


def test_clip_to_property_keeps_contained_polygon() -> None:
    geometry = box(-43.938, -19.918, -43.934, -19.914)

    result = clip_to_property(geometry, PROPERTY)

    assert result.equals(geometry)


def test_clip_to_property_clips_crossing_polygon() -> None:
    geometry = box(-43.941, -19.919, -43.935, -19.915)

    result = clip_to_property(geometry, PROPERTY)

    assert result.covered_by(PROPERTY)
    assert result.equals(box(-43.94, -19.919, -43.935, -19.915))


def test_clip_to_property_clips_crossing_line() -> None:
    geometry = LineString(
        [(-43.945, -19.915), (-43.935, -19.915), (-43.925, -19.915)]
    )

    result = clip_to_property(geometry, PROPERTY)

    assert result.covered_by(PROPERTY)
    assert result.equals(LineString([(-43.94, -19.915), (-43.93, -19.915)]))


def test_clip_to_property_rejects_outside_point() -> None:
    with pytest.raises(ValueError, match="inside the property"):
        clip_to_property(Point(-44.5, -20.5), PROPERTY)


def test_clip_to_property_returns_largest_polygon_from_collection() -> None:
    geometry = box(-43.95, -19.925, -43.935, -19.915)
    property_parts = MultiPolygon(
        [
            box(-43.94, -19.92, -43.938, -19.91),
            box(-43.936, -19.918, -43.93, -19.911),
        ]
    )

    result = clip_to_property(geometry, property_parts)

    assert result.equals(box(-43.94, -19.92, -43.938, -19.915))
