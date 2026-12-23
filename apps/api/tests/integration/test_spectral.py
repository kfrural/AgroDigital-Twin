"""Testes de integracao para o endpoint de indices espectrais (AGD-011 a 014)."""
from __future__ import annotations

from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import box

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Indicator, Property, User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration

RED_BAND = [0.05, 0.06, 0.04, 0.05]
NIR_BAND = [0.50, 0.55, 0.48, 0.52]
GREEN_BAND = [0.08, 0.09, 0.07, 0.08]


def post_spectral_indices(client, property_id, **overrides):
    payload = {
        "red": {"name": "B04", "values": RED_BAND},
        "nir": {"name": "B08", "values": NIR_BAND},
        "green": {"name": "B03", "values": GREEN_BAND},
    }
    payload.update(overrides)
    return client.post(
        f"/api/v1/properties/{property_id}/spectral-indices", json=payload
    )


def test_compute_spectral_indices_creates_ndvi_and_ndwi(db_session):
    user = User(
        name="Produtor espectral",
        email="espectral@simulado.local",
        password_hash="simulado",
    )
    db_session.add(user)
    db_session.commit()

    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        with TestClient(app) as client:
            prop = Property(
                owner_id=user.id,
                name="Fazenda Espectral",
                geometry=from_shape(box(-47.45, -18.37, -47.44, -18.36), srid=4326),
                area_ha=Decimal("10.0"),
                perimeter_m=Decimal("1000.0"),
                activities=["agricultura"],
                geometry_source="user_drawing",
                validation_status="validated",
                created_by=user.id,
            )
            db_session.add(prop)
            db_session.commit()

            response = post_spectral_indices(client, prop.id)
            assert response.status_code == 201, response.text
            body = response.json()
            assert "indices" in body
            codes = {item["code"] for item in body["indices"]}
            assert "NDVI" in codes
            assert "NDWI" in codes
    finally:
        app.dependency_overrides.clear()


def test_spectral_indices_saved_to_db(db_session):
    user = User(
        name="Produtor espectral 2",
        email="espectral2@simulado.local",
        password_hash="simulado",
    )
    db_session.add(user)
    db_session.commit()

    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        with TestClient(app) as client:
            prop = Property(
                owner_id=user.id,
                name="Fazenda Espectral 2",
                geometry=from_shape(box(-47.45, -18.37, -47.44, -18.36), srid=4326),
                area_ha=Decimal("10.0"),
                perimeter_m=Decimal("1000.0"),
                activities=["pecuaria"],
                geometry_source="user_drawing",
                validation_status="validated",
                created_by=user.id,
            )
            db_session.add(prop)
            db_session.commit()

            post_spectral_indices(client, prop.id)

            indicators = (
                db_session.query(Indicator)
                .filter(Indicator.property_id == prop.id)
                .filter(Indicator.code.in_(["NDVI", "NDWI"]))
                .all()
            )
            assert len(indicators) == 2
            for ind in indicators:
                assert ind.validation_status == "pending"
                assert ind.unit == "ratio"
                assert ind.method is not None
    finally:
        app.dependency_overrides.clear()


def test_spectral_indices_isolated_by_owner(db_session):
    user = User(
        name="Produtor espectral",
        email="espectral@simulado.local",
        password_hash="simulado",
    )
    other_user = User(
        name="Outro produtor",
        email="outro@espectral.local",
        password_hash="simulado",
    )
    db_session.add_all([user, other_user])
    db_session.commit()

    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        with TestClient(app) as client:
            prop = Property(
                owner_id=other_user.id,
                name="Fazenda outro dono",
                geometry=from_shape(box(-47.45, -18.37, -47.44, -18.36), srid=4326),
                area_ha=Decimal("10.0"),
                perimeter_m=Decimal("1000.0"),
                activities=["agricultura"],
                geometry_source="user_drawing",
                validation_status="validated",
                created_by=other_user.id,
            )
            db_session.add(prop)
            db_session.commit()

            response = post_spectral_indices(client, prop.id)
            assert response.status_code == 404
    finally:
        app.dependency_overrides.clear()
