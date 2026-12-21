import json
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from shapely.geometry import box, mapping

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration


def load_municipalities_fixture():
    path = Path(__file__).parents[2] / "src/agrodigital/data/municipalities_mg.geojson"
    return json.loads(path.read_text(encoding="utf-8"))


def load_fiscal_modules():
    path = Path(__file__).parents[2] / "src/agrodigital/data/fiscal_modules.json"
    return json.loads(path.read_text(encoding="utf-8"))


def property_payload(geometry):
    return {
        "name": "Propriedade simulada",
        "geometry": mapping(geometry),
        "activities": ["pecuaria"],
    }


@pytest.fixture
def property_client(db_session, monkeypatch):
    monkeypatch.setattr(
        "agrodigital.routers.properties.reference_municipalities",
        load_municipalities_fixture,
    )
    monkeypatch.setattr(
        "agrodigital.routers.properties.reference_fiscal_modules",
        load_fiscal_modules,
    )
    user = User(
        name="Produtor simulado",
        email="cadastro-territorio@simulado.local",
        password_hash="simulado",
    )
    db_session.add(user)
    db_session.commit()
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: user
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def post_property(client, **overrides):
    payload = property_payload(box(0, 0, 0.01, 0.01))
    payload.update(overrides)
    return client.post("/api/v1/properties", json=payload)


def test_create_property_fills_municipality_and_fiscal_module(property_client):
    response = post_property(property_client)
    assert response.status_code == 201
    assert response.json()["municipality"] == "Santa Barbara"
    assert response.json()["state"] == "MG"
    assert Decimal(str(response.json()["fiscal_module_ha"])) == Decimal("10.0")


def test_create_property_records_pending_inferences(property_client):
    response = post_property(property_client)
    assert response.status_code == 201
    inferences = response.json()["inferences"]
    assert {item["category"] for item in inferences} == {
        "municipality_inference",
        "state_inference",
        "fiscal_module_inference",
    }
    assert all(
        item["validation_status"] == "pending_confirmation" for item in inferences
    )
    assert all(item["geometry"]["type"] == "Polygon" for item in inferences)


def test_municipality_inference_keeps_source_method_and_observation(property_client):
    response = post_property(property_client)
    inferences = response.json()["inferences"]
    municipality_inference = next(
        item for item in inferences if item["category"] == "municipality_inference"
    )
    assert municipality_inference["name"] == "Santa Barbara"
    assert municipality_inference["detection_method"] == "contains"
    assert Decimal(str(municipality_inference["confidence"])) == Decimal("1.0000")
    assert municipality_inference["observed_at"] is not None
    assert municipality_inference["attributes"]["source"] == "simulado"
    assert municipality_inference["attributes"]["simulated"] is True
    assert municipality_inference["attributes"]["observed_at"] is not None


def test_explicit_values_do_not_create_inferences(property_client):
    response = post_property(
        property_client,
        municipality="Santa Barbara",
        state="MG",
        fiscal_module_ha="10",
    )
    assert response.status_code == 201
    assert response.json()["inferences"] == []


def test_create_property_uses_effective_state_for_fiscal_module(
    property_client,
    monkeypatch,
):
    municipalities = load_municipalities_fixture()
    municipalities["features"][0]["properties"]["state"] = "SP"
    monkeypatch.setattr(
        "agrodigital.routers.properties.reference_municipalities",
        lambda: municipalities,
    )
    response = post_property(property_client)
    assert response.status_code == 201
    assert response.json()["state"] == "SP"
    assert Decimal(str(response.json()["fiscal_module_ha"])) == Decimal("20.0")


def test_inferences_are_available_in_get_and_list(property_client):
    created = post_property(property_client).json()
    detail = property_client.get(f"/api/v1/properties/{created['id']}").json()
    listed = property_client.get("/api/v1/properties").json()
    assert detail["inferences"] == created["inferences"]
    assert listed[0]["inferences"] == created["inferences"]
