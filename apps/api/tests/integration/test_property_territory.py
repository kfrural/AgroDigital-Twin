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


def test_create_property_fills_municipality_and_fiscal_module(db_session, monkeypatch):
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
    try:
        with TestClient(app) as client:
            response = client.post(
                "/api/v1/properties",
                json=property_payload(box(0, 0, 0.01, 0.01)),
            )
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 201
    assert response.json()["municipality"] == "Santa Barbara"
    assert response.json()["state"] == "MG"
    assert Decimal(str(response.json()["fiscal_module_ha"])) == Decimal("10.0")
