from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import shape
from sqlalchemy import select

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Property, TerritoryElement, User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration

POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [-43.9400, -19.9200],
            [-43.9300, -19.9200],
            [-43.9300, -19.9100],
            [-43.9400, -19.9100],
            [-43.9400, -19.9200],
        ]
    ],
}

POINT = {"type": "Point", "coordinates": [-43.9350, -19.9150]}
OUTSIDE_POINT = {"type": "Point", "coordinates": [-44.5000, -20.5000]}


@pytest.fixture
def users(db_session):
    owner = User(
        name="Produtor usuário",
        email="owner@elementos.simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor",
        email="other@elementos.simulado.local",
        password_hash="simulado",
    )
    db_session.add_all([owner, other])
    db_session.commit()
    return owner, other


@pytest.fixture
def property_(db_session, users):
    property_record = Property(
        owner_id=users[0].id,
        name="Fazenda Serra",
        geometry=from_shape(shape(POLYGON), srid=4326),
        area_ha=Decimal("12.3456"),
        perimeter_m=Decimal("1500.00"),
        activities=["pecuaria"],
        geometry_source="user_drawing",
        validation_status="validated",
        created_by=users[0].id,
    )
    db_session.add(property_record)
    db_session.commit()
    return property_record


@pytest.fixture
def element(db_session, property_, users):
    record = TerritoryElement(
        property_id=property_.id,
        category="casa",
        name="Casa principal",
        geometry=from_shape(shape(POINT), srid=4326),
        attributes={},
        confidence=Decimal("0.8000"),
        validation_status="confirmed",
        created_by=users[0].id,
    )
    db_session.add(record)
    db_session.commit()
    return record


@pytest.fixture
def client(db_session, users):
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[0]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def other_client(db_session, users):
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[1]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_get_element_returns_saved_record(client, property_, element):
    response = client.get(f"/api/v1/properties/{property_.id}/elements/{element.id}")

    assert response.status_code == 200
    assert response.json()["name"] == "Casa principal"
    assert response.json()["category"] == "casa"


def test_patch_element_updates_metadata(client, property_, element):
    response = client.patch(
        f"/api/v1/properties/{property_.id}/elements/{element.id}",
        json={
            "name": "Casa revisada",
            "confidence": 0.9,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["name"] == "Casa revisada"
    assert payload["validation_status"] == "confirmed"
    assert float(payload["confidence"]) == 0.9
    assert payload["category"] == "casa"


def test_patch_element_rejects_geometry_outside_property(client, property_, element):
    response = client.patch(
        f"/api/v1/properties/{property_.id}/elements/{element.id}",
        json={"geometry": OUTSIDE_POINT},
    )

    assert response.status_code == 422
    assert response.json()["detail"] == "Element geometry must be inside the property"


def test_create_element_clips_polygon_to_property_boundary(client, property_):
    response = client.post(
        f"/api/v1/properties/{property_.id}/elements",
        json={
            "category": "pasture-fence",
            "name": "Cerca cortada",
            "geometry": {
                "type": "Polygon",
                "coordinates": [[
                    [-43.95, -19.925],
                    [-43.935, -19.925],
                    [-43.935, -19.915],
                    [-43.95, -19.915],
                    [-43.95, -19.925],
                ]],
            },
        },
    )

    assert response.status_code == 201
    coords = response.json()["geometry"]["coordinates"][0]
    lons = [p[0] for p in coords]
    lats = [p[1] for p in coords]
    assert min(lons) >= -43.95 - 1e-9
    assert max(lons) <= -43.935 + 1e-9
    assert min(lats) >= -19.925 - 1e-9
    assert max(lats) <= -19.915 + 1e-9
    assert shape(response.json()["geometry"]).covered_by(shape(POLYGON))


def test_delete_element_removes_record(client, db_session, property_, element):
    response = client.delete(f"/api/v1/properties/{property_.id}/elements/{element.id}")

    assert response.status_code == 204
    assert (
        db_session.scalar(
            select(TerritoryElement).where(TerritoryElement.id == element.id)
        )
        is None
    )


def test_other_owner_cannot_read_update_or_delete_element(
    other_client, property_, element
):
    path = f"/api/v1/properties/{property_.id}/elements/{element.id}"

    assert other_client.get(path).status_code == 404
    assert other_client.patch(path, json={"name": "Alteração"}).status_code == 404
    assert other_client.delete(path).status_code == 404
