from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Alert, Indicator, TerrainSnapshot, TerritoryElement, User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration


@pytest.fixture
def users(db_session) -> tuple[User, User]:
    owner = User(
        name="Produtor demo",
        email=f"demo-owner-{uuid4().hex}@simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor demo",
        email=f"demo-other-{uuid4().hex}@simulado.local",
        password_hash="simulado",
    )
    db_session.add_all([owner, other])
    db_session.commit()
    return owner, other


@pytest.fixture
def client(db_session, users) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[0]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def other_client(db_session, users) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[1]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_create_demo_property_with_simulated_observations(db_session, client, other_client, users):
    app.dependency_overrides[get_current_user] = lambda: users[0]
    response = client.post("/api/v1/properties/demo")
    assert response.status_code == 201
    data = response.json()
    assert data["name"].startswith("Propriedade demo")
    assert data["geometry_source"] == "simulado"
    assert float(data["area_ha"]) > 0
    property_id = data["id"]

    elements = db_session.scalars(
        select(TerritoryElement).where(TerritoryElement.property_id == property_id)
    ).all()
    indicators = db_session.scalars(
        select(Indicator).where(Indicator.property_id == property_id)
    ).all()
    alerts = db_session.scalars(select(Alert).where(Alert.property_id == property_id)).all()
    terrain = db_session.scalar(
        select(TerrainSnapshot).where(TerrainSnapshot.property_id == property_id)
    )

    assert len(elements) >= 5
    assert all(el.attributes.get("simulated") is True for el in elements)
    assert all(el.attributes.get("source") == "simulado" for el in elements)
    assert {ind.code for ind in indicators} == {"NDVI", "NDWI"}
    assert all("simulado" in (ind.method or "") for ind in indicators)
    assert len(alerts) >= 1
    assert all(alert.evidence.get("simulated") is True for alert in alerts)
    assert terrain is not None
    assert terrain.payload.get("status") == "ok"
    assert "simulado" in str(terrain.payload.get("limitations", [])).lower()

    app.dependency_overrides[get_current_user] = lambda: users[1]
    assert other_client.get(f"/api/v1/properties/{property_id}").status_code == 404
    app.dependency_overrides[get_current_user] = lambda: users[0]

    series = client.post(
        f"/api/v1/properties/{property_id}/ndvi/timeseries",
        json={
            "property_id": property_id,
            "start_date": (datetime.now(timezone.utc) - timedelta(days=120)).isoformat(),
            "end_date": (datetime.now(timezone.utc) + timedelta(minutes=1)).isoformat(),
            "include_ndwi": True,
        },
    )
    assert series.status_code == 200
    assert len(series.json()["data_points"]) >= 6
    assert len(series.json()["ndwi_points"]) >= 6
