import math

import pytest
from shapely.geometry import Point, Polygon

from agrodigital.services.classification import classify_fiscal_module
from agrodigital.services.geometry import (
    area_hectares,
    perimeter_meters,
    validate_polygon,
)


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
