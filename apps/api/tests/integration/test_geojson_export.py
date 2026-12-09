import json
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import shape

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


@pytest.fixture
def users(db_session):
    owner = User(
        name="Produtor usuário",
        email="owner@geojson.simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor",
        email="other@geojson.simulado.local",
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
        attributes={"simulated": True},
        confidence=Decimal("0.8000"),
        detection_method="manual",
        validation_status="validated",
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


@pytest.fixture
def anonymous_client(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_geojson_export_structure(client, property_, element):
    response = client.get(f"/api/v1/properties/{property_.id}/geojson")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/geo+json")
    disposition = response.headers["content-disposition"]
    assert "attachment" in disposition
    assert "propriedade-" in disposition
    assert disposition.endswith('.geojson"')
    body = json.loads(response.content)
    assert body["type"] == "FeatureCollection"
    assert len(body["features"]) == 2
    property_feature = body["features"][0]
    assert property_feature["properties"]["name"] == "Fazenda Serra"
    assert property_feature["properties"]["area_ha"] == 12.3456
    assert property_feature["geometry"]["type"] == "Polygon"
    element_feature = body["features"][1]
    assert element_feature["properties"]["category"] == "casa"
    assert element_feature["properties"]["name"] == "Casa principal"
    assert element_feature["properties"]["confidence"] == 0.8
    assert element_feature["properties"]["detection_method"] == "manual"
    assert element_feature["properties"]["validation_status"] == "validated"
    assert element_feature["properties"]["attributes"] == {"simulated": True}
    assert element_feature["geometry"]["type"] == "Point"


def test_geojson_export_without_elements(client, property_):
    response = client.get(f"/api/v1/properties/{property_.id}/geojson")

    assert response.status_code == 200
    body = json.loads(response.content)
    assert body["type"] == "FeatureCollection"
    assert len(body["features"]) == 1
    assert body["features"][0]["properties"]["name"] == "Fazenda Serra"


def test_geojson_export_denied_for_other_user(other_client, property_):
    response = other_client.get(f"/api/v1/properties/{property_.id}/geojson")

    assert response.status_code == 404


def test_geojson_export_unauthenticated(anonymous_client, property_):
    response = anonymous_client.get(f"/api/v1/properties/{property_.id}/geojson")

    assert response.status_code == 401
