import json
from pathlib import Path

import pytest
from shapely.geometry import box, mapping

from agrodigital.services.territory import identify_municipality, resolve_fiscal_module


@pytest.fixture
def far_away_wgs84():
    return box(1.0, 1.0, 1.01, 1.01)


@pytest.fixture
def municipalities_mg():
    path = Path(__file__).parents[1] / "src/agrodigital/data/municipalities_mg.geojson"
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture
def fiscal_modules():
    path = Path(__file__).parents[1] / "src/agrodigital/data/fiscal_modules.json"
    return json.loads(path.read_text(encoding="utf-8"))


def test_identify_municipality_returns_containing_feature(
    square_wgs84,
    municipalities_mg,
):
    result = identify_municipality(mapping(square_wgs84), municipalities_mg)
    assert result == {"name": "Santa Barbara", "state": "MG", "source": "simulado"}


def test_identify_municipality_returns_none_outside_collection(
    far_away_wgs84,
    municipalities_mg,
):
    assert identify_municipality(mapping(far_away_wgs84), municipalities_mg) is None


def test_resolve_fiscal_module_returns_traceable_simulated_value(fiscal_modules):
    result = resolve_fiscal_module("Santa Barbara", fiscal_modules)
    assert result["module_ha"] == 10.0
    assert result["source"] == "simulado"
    assert result["simulated"] is True
