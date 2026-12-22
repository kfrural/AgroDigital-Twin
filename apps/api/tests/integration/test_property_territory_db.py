"""Testes de integracao para municipio e modulo fiscal via banco de dados (PostGIS).

Usa as tabelas municipalities e fiscal_modules populadas via seed, em vez do
arquivo JSON estatico, validando AGD-041 e AGD-042.
"""
from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import shape

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import (
    FiscalModule,
    Municipality,
    TerritoryElement,
    User,
)
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration

POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [-47.4890, -18.3737],
            [-47.4884, -18.3737],
            [-47.4884, -18.3731],
            [-47.4890, -18.3731],
            [-47.4890, -18.3737],
        ]
    ],
}


def load_municipalities_fixture():
    path = Path(__file__).parents[2] / "src/agrodigital/data/municipalities_mg.geojson"
    return json.loads(path.read_text(encoding="utf-8"))


def load_fiscal_modules():
    path = Path(__file__).parents[2] / "src/agrodigital/data/fiscal_modules.json"
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture
def populated_db(db_session):
    """Popula as tabelas municipalities e fiscal_modules a partir dos JSON."""
    geo = load_municipalities_fixture()
    for feature in geo.get("features", []):
        props = feature.get("properties", {})
        geom = feature.get("geometry")
        if not geom:
            continue
        muni = Municipality(
            code=str(props.get("code", "")),
            name=str(props.get("name", "")),
            state=str(props.get("state", "MG")),
            geometry=from_shape(shape(dict(geom)), srid=4326),
            source_name=str(props.get("source_name", "IBGE - Malha Municipal 2023")),
            source_url=str(
                props.get(
                    "source_url",
                    geo.get("metadata", {}).get("source_url", ""),
                )
            ),
            license=str(props.get("license", "Licenca Aberta IBGE")),
            observed_at=None,
            validation_status="validated",
        )
        db_session.add(muni)

    fiscal = load_fiscal_modules()
    for record in fiscal:
        mod = FiscalModule(
            municipality=str(record.get("municipality", "")),
            state=str(record.get("state", "MG")),
            module_ha=Decimal(str(record.get("module_ha", 0))),
            source_name=str(record.get("source", "INCRA")),
            source_url=str(record.get("source_url", "")),
            license=str(record.get("license", "LAI")),
            observed_at=None,
            validation_status="validated",
            simulated=bool(record.get("simulated", False)),
        )
        db_session.add(mod)

    db_session.commit()


@pytest.fixture
def db_client(db_session, populated_db):
    user = User(
        name="Produtor territorio DB",
        email="cadastro-territorio-db@simulado.local",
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
    payload = {
        "name": "Propriedade territorio DB",
        "geometry": POLYGON,
        "activities": ["pecuaria"],
    }
    payload.update(overrides)
    return client.post("/api/v1/properties", json=payload)


def test_create_property_fills_municipality_from_db(db_client):
    response = post_property(db_client)
    assert response.status_code == 201, response.text
    assert response.json()["municipality"] == "Abadia dos Dourados"
    assert response.json()["state"] == "MG"


def test_create_property_fills_fiscal_module_from_db(db_client):
    response = post_property(db_client)
    assert response.status_code == 201, response.text
    assert Decimal(str(response.json()["fiscal_module_ha"])) == Decimal("18.0")


def test_create_property_records_pending_inferences_from_db(db_client):
    response = post_property(db_client)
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


def test_municipality_inference_from_db_has_source(db_client):
    response = post_property(db_client)
    inferences = response.json()["inferences"]
    mun_inf = next(i for i in inferences if i["category"] == "municipality_inference")
    assert mun_inf["name"] == "Abadia dos Dourados"
    assert mun_inf["attributes"]["source"] == "IBGE - Malha Municipal 2023"
    assert mun_inf["attributes"]["simulated"] is False


def test_fiscal_module_inference_from_db_has_source(db_client):
    response = post_property(db_client)
    inferences = response.json()["inferences"]
    fm_inf = next(i for i in inferences if i["category"] == "fiscal_module_inference")
    assert fm_inf["attributes"]["source"].startswith("INCRA")
    assert fm_inf["attributes"]["simulated"] is False


def test_create_property_creates_territory_elements(db_client, db_session):
    response = post_property(db_client)
    assert response.status_code == 201
    prop_id = response.json()["id"]
    elements = (
        db_session.query(TerritoryElement)
        .filter(TerritoryElement.property_id == prop_id)
        .all()
    )
    assert len(elements) == 3
    categories = {e.category for e in elements}
    assert categories == {
        "municipality_inference",
        "state_inference",
        "fiscal_module_inference",
    }
