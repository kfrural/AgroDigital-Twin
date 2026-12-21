import json
from pathlib import Path

import pytest
from shapely.geometry import LineString, box, mapping

from agrodigital.services.territory import identify_municipality, resolve_fiscal_module


@pytest.fixture
def far_away_wgs84():
    return box(1.0, 1.0, 1.01, 1.01)


@pytest.fixture
def municipalities_mg():
    path = Path(__file__).parents[1] / "src/agrodigital/data/municipalities_mg.geojson"
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture
def adjacent_municipalities():
    def feature(name, min_x, max_x):
        return {
            "type": "Feature",
            "properties": {
                "name": name,
                "state": "MG",
                "source": "simulado",
                "observed_at": "2026-11-27",
            },
            "geometry": mapping(box(min_x, 0.0, max_x, 0.02)),
        }

    return {
        "type": "FeatureCollection",
        "features": [
            feature("Santa Barbara", 0.0, 0.02),
            feature("Municipio Limitrofe", 0.02, 0.03),
        ],
    }


@pytest.fixture
def fiscal_modules():
    path = Path(__file__).parents[1] / "src/agrodigital/data/fiscal_modules.json"
    return json.loads(path.read_text(encoding="utf-8"))


def test_identify_municipality_returns_containing_feature(
    square_wgs84,
    municipalities_mg,
):
    result = identify_municipality(mapping(square_wgs84), municipalities_mg)
    assert result == {
        "name": "Santa Barbara",
        "state": "MG",
        "source": "simulado",
        "source_url": None,
        "license": None,
        "observed_at": "2026-11-27",
        "method": "contains",
        "confidence": 1.0,
    }


def test_identify_municipality_returns_none_outside_collection(
    far_away_wgs84,
    municipalities_mg,
):
    assert identify_municipality(mapping(far_away_wgs84), municipalities_mg) is None


def test_identify_municipality_prefers_largest_intersection(
    adjacent_municipalities,
):
    result = identify_municipality(
        mapping(box(0.019, 0.005, 0.024, 0.015)),
        adjacent_municipalities,
    )
    assert result["name"] == "Municipio Limitrofe"
    assert result["method"] == "largest_intersection"
    assert result["confidence"] == pytest.approx(0.8)


def test_identify_municipality_breaks_ties_by_name(adjacent_municipalities):
    result = identify_municipality(
        mapping(box(0.019, 0.005, 0.021, 0.015)),
        adjacent_municipalities,
    )
    assert result["name"] == "Municipio Limitrofe"
    assert result["confidence"] == pytest.approx(0.5)


def test_identify_municipality_returns_none_confidence_without_area(
    adjacent_municipalities,
):
    result = identify_municipality(
        mapping(LineString([(0.005, 0.005), (0.015, 0.015)])),
        adjacent_municipalities,
    )
    assert result["name"] == "Santa Barbara"
    assert result["method"] == "contains"
    assert result["confidence"] is None


def test_resolve_fiscal_module_returns_traceable_simulated_value(fiscal_modules):
    result = resolve_fiscal_module("Santa Barbara", fiscal_modules)
    assert result["module_ha"] == 10.0
    assert result["source"] == "simulado"
    assert result["simulated"] is True


def test_resolve_fiscal_module_distinguishes_homonymous_states(fiscal_modules):
    minas_gerais = resolve_fiscal_module("Santa Barbara", fiscal_modules, "MG")
    assert minas_gerais["module_ha"] == 10.0
    sao_paulo = resolve_fiscal_module("Santa Barbara", fiscal_modules, "SP")
    assert sao_paulo["module_ha"] == 20.0
    assert sao_paulo["state"] == "SP"
