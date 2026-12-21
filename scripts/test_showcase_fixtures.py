import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))

from showcase_fixtures import (
    PROPERTY_ID,
    alert_payloads,
    element_payloads,
    indicator_payloads,
    property_payload,
    terrain_payload,
)


def test_property_fixture_is_simulated_and_measured() -> None:
    payload = property_payload()
    assert payload["id"] == PROPERTY_ID
    assert payload["area_ha"] == 124.6
    assert payload["perimeter_m"] == 4680
    assert payload["geometry_source"] == "simulado"
    assert payload["validation_status"] == "validated"
    assert payload["geometry"]["type"] == "Polygon"


def test_element_fixtures_have_simulated_categories() -> None:
    elements = element_payloads()
    assert {element["category"] for element in elements} == {
        "casa",
        "lago",
        "lavoura",
        "curral",
        "rio",
        "cerca",
    }
    assert all(element["attributes"]["simulated"] is True for element in elements)
    assert all(element["attributes"]["source"] == "simulado" for element in elements)
    assert all(element["validation_status"] == "confirmed" for element in elements)
    # Check we have irregular polygons for lavoura and lago
    lavoura_geoms = [e["geometry"] for e in elements if e["category"] == "lavoura"]
    assert all(g["type"] == "Polygon" for g in lavoura_geoms)
    lago = next(e for e in elements if e["category"] == "lago")
    assert lago["geometry"]["type"] == "Polygon"
    rio = next(e for e in elements if e["category"] == "rio")
    assert rio["geometry"]["type"] == "LineString"


def test_terrain_fixture_has_layers_and_samples() -> None:
    payload = terrain_payload()
    assert payload["status"] == "ok"
    assert payload["stale"] is False
    assert len(payload["vegetation"]["features"]) == 2
    assert len(payload["water"]["features"]) == 2
    assert len(payload["topography"]["samples"]) == 4
    # Check water has polygon and linestring
    water_types = {f["geometry"]["type"] for f in payload["water"]["features"]}
    assert "Polygon" in water_types
    assert "LineString" in water_types


def test_signals_are_simulated_observations() -> None:
    indicators = indicator_payloads()
    alerts = alert_payloads()
    assert {item["code"] for item in indicators} == {"NDVI", "NDWI"}
    assert {item["severity"] for item in alerts} == {"warning", "info"}
    assert all("simulado" in str(item["method"]).lower() for item in indicators)
    assert all("simulado" in item["kind"].lower() for item in alerts)


if __name__ == "__main__":
    raise SystemExit(pytest.main([__file__, "-q"]))
