from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import shape
from sqlalchemy import select

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Alert, Indicator, Property, TerritoryElement, User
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

OTHER_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [-44.0400, -20.0200],
            [-44.0200, -20.0200],
            [-44.0200, -20.0000],
            [-44.0400, -20.0000],
            [-44.0400, -20.0200],
        ]
    ],
}

BOWTIE_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [-43.9400, -19.9200],
            [-43.9300, -19.9100],
            [-43.9300, -19.9200],
            [-43.9400, -19.9100],
            [-43.9400, -19.9200],
        ]
    ],
}


@pytest.fixture
def users(db_session):
    owner = User(
        name="Produtor usuário",
        email="owner@propriedades.simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor",
        email="other@propriedades.simulado.local",
        password_hash="simulado",
    )
    db_session.add_all([owner, other])
    db_session.commit()
    return owner, other


@pytest.fixture
def client(db_session, users):
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[0]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def auth_headers():
    return {}


@pytest.fixture
def property_factory(db_session, users):
    def create(**overrides):
        values = {
            "owner_id": users[0].id,
            "name": "Fazenda Serra",
            "geometry": from_shape(shape(POLYGON), srid=4326),
            "area_ha": Decimal("12.3456"),
            "perimeter_m": Decimal("1500.00"),
            "municipality": "Santa Barbara",
            "state": "MG",
            "fiscal_module_ha": Decimal("10.0000"),
            "size_class": "small",
            "activities": ["pecuaria"],
            "geometry_source": "user_drawing",
            "validation_status": "validated",
            "created_by": users[0].id,
        }
        values.update(overrides)
        property_ = Property(**values)
        db_session.add(property_)
        db_session.commit()
        return property_

    return create


@pytest.fixture
def other_user_property_id(db_session, users):
    property_ = Property(
        owner_id=users[1].id,
        name="Fazenda do outro produtor",
        geometry=from_shape(shape(POLYGON), srid=4326),
        area_ha=Decimal("50.0000"),
        perimeter_m=Decimal("3000.00"),
        municipality="Santa Barbara",
        state="MG",
        activities=["agricultura"],
        geometry_source="user_drawing",
        validation_status="validated",
        created_by=users[1].id,
    )
    db_session.add(property_)
    db_session.commit()
    return property_.id


def test_list_properties_filters_by_name_and_state(
    client, auth_headers, property_factory
):
    property_factory(name="Fazenda Serra", state="MG")
    property_factory(name="Sítio Serra", state="SP")
    response = client.get(
        "/api/v1/properties?name=Serra&state=MG", headers=auth_headers
    )
    assert response.status_code == 200
    assert [item["name"] for item in response.json()] == ["Fazenda Serra"]


def test_list_properties_limits_and_offsets(client, auth_headers, property_factory):
    property_factory(name="Primeira")
    property_factory(name="Segunda")
    response = client.get("/api/v1/properties?limit=1&offset=1", headers=auth_headers)
    assert response.status_code == 200
    assert [item["name"] for item in response.json()] == ["Primeira"]


def test_patch_property_updates_metadata(client, auth_headers, property_factory):
    property_ = property_factory()
    response = client.patch(
        f"/api/v1/properties/{property_.id}",
        json={"name": "Novo nome", "activities": ["agricultura"]},
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert response.json()["name"] == "Novo nome"
    assert response.json()["activities"] == ["agricultura"]


@pytest.mark.parametrize(
    "field",
    ["name", "activities", "geometry_source", "validation_status"],
)
def test_patch_property_rejects_explicit_null_in_required_fields(
    client, auth_headers, property_factory, field
):
    property_ = property_factory()
    response = client.patch(
        f"/api/v1/properties/{property_.id}",
        json={field: None},
        headers=auth_headers,
    )
    assert response.status_code == 422


def test_patch_property_accepts_explicit_null_in_optional_fields(
    client, auth_headers, property_factory
):
    property_ = property_factory()
    response = client.patch(
        f"/api/v1/properties/{property_.id}",
        json={"municipality": None, "state": None},
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert response.json()["municipality"] is None
    assert response.json()["state"] is None


def test_put_geometry_recalculates_area_and_preserves_municipality(
    client, auth_headers, property_factory
):
    property_ = property_factory()
    response = client.put(
        f"/api/v1/properties/{property_.id}/geometry",
        json={"geometry": OTHER_POLYGON},
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert str(response.json()["area_ha"]) != "12.3456"
    assert response.json()["municipality"] == "Santa Barbara"
    assert response.json()["state"] == "MG"
    assert response.json()["fiscal_module_ha"] == "10.0000"


def test_invalid_geometry_returns_422(client, auth_headers, property_factory):
    property_ = property_factory()
    response = client.put(
        f"/api/v1/properties/{property_.id}/geometry",
        json={"geometry": {"type": "Polygon", "coordinates": []}},
        headers=auth_headers,
    )
    assert response.status_code == 422


def test_create_property_rejects_topologically_invalid_polygon_with_422(
    client, auth_headers
):
    response = client.post(
        "/api/v1/properties",
        json={
            "name": "Polígono inválido",
            "geometry": BOWTIE_POLYGON,
            "geometry_source": "user_drawing",
        },
        headers=auth_headers,
    )
    assert response.status_code == 422
    assert response.json()["detail"] == "Polygon must be topologically valid"


def test_delete_property_is_owner_scoped(client, auth_headers, other_user_property_id):
    response = client.delete(
        f"/api/v1/properties/{other_user_property_id}", headers=auth_headers
    )
    assert response.status_code == 404


def test_delete_property_removes_owned_property(client, auth_headers, property_factory):
    property_ = property_factory()
    response = client.delete(f"/api/v1/properties/{property_.id}", headers=auth_headers)
    assert response.status_code == 204
    detail = client.get(f"/api/v1/properties/{property_.id}", headers=auth_headers)
    assert detail.status_code == 404


def test_delete_property_cascades_elements_indicators_and_alerts(
    client, auth_headers, property_factory, db_session
):
    property_ = property_factory()
    property_id = property_.id
    geometry = from_shape(shape(POLYGON), srid=4326)
    db_session.add_all(
        [
            TerritoryElement(
                property_id=property_id,
                category="pastagem",
                name="Talhão",
                geometry=geometry,
                attributes={},
                validation_status="pending_confirmation",
            ),
            Indicator(
                property_id=property_id,
                code="ndvi",
                value=0.5,
                unit="index",
                validation_status="pending",
            ),
            Alert(
                property_id=property_id,
                kind="vegetation",
                severity="warning",
                title="Variação observada",
                description="Indicador de observação.",
                evidence={},
                validation_status="pending",
            ),
        ]
    )
    db_session.commit()

    response = client.delete(f"/api/v1/properties/{property_id}", headers=auth_headers)

    assert response.status_code == 204
    assert db_session.scalar(select(Property).where(Property.id == property_id)) is None
    assert (
        db_session.scalar(
            select(TerritoryElement).where(TerritoryElement.property_id == property_id)
        )
        is None
    )
    assert (
        db_session.scalar(select(Indicator).where(Indicator.property_id == property_id))
        is None
    )
    assert (
        db_session.scalar(select(Alert).where(Alert.property_id == property_id)) is None
    )
