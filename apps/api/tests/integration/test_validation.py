from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import box, mapping, shape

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
EDITED_POLYGON = mapping(box(-43.938, -19.918, -43.936, -19.916))
OUTSIDE_POLYGON = mapping(box(-44.5, -20.5, -44.4, -20.4))


@pytest.fixture
def users(db_session):
    owner = User(
        name="Produtor usuário",
        email="owner@validacao.simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor",
        email="other@validacao.simulado.local",
        password_hash="simulado",
    )
    db_session.add_all([owner, other])
    db_session.commit()
    return owner, other


@pytest.fixture
def property_(db_session, users):
    property_record = Property(
        owner_id=users[0].id,
        name="Fazenda Validação",
        geometry=from_shape(shape(POLYGON), srid=4326),
        area_ha=Decimal("12.3456"),
        perimeter_m=Decimal("1500.00"),
        activities=["pecuaria"],
        geometry_source="user_drawing",
        validation_status="confirmed",
        created_by=users[0].id,
    )
    db_session.add(property_record)
    db_session.commit()
    return property_record


@pytest.fixture
def suggestion(db_session, property_, users):
    record = TerritoryElement(
        property_id=property_.id,
        category="vegetation",
        name="Mata observada",
        geometry=from_shape(shape(EDITED_POLYGON), srid=4326),
        attributes={"suggestion_key": "OpenStreetMap:way:11:vegetation"},
        confidence=Decimal("0.5000"),
        detection_method="osm_feature_mapping_and_clipping",
        validation_status="pending_confirmation",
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


def validation_url(property_, suggestion):
    return f"/api/v1/properties/{property_.id}/elements/{suggestion.id}/validation"


def test_validation_confirms_suggestion_and_records_actor(
    client, db_session, property_, suggestion, users
):
    response = client.post(
        validation_url(property_, suggestion), json={"status": "confirmed"}
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["validation_status"] == "confirmed"
    assert payload["validated_by"] == str(users[0].id)
    assert payload["validated_at"] is not None
    db_session.refresh(suggestion)
    assert suggestion.validation_status == "confirmed"
    assert suggestion.validated_by == users[0].id
    assert suggestion.updated_by == users[0].id


def test_validation_persists_edited_geometry(client, db_session, property_, suggestion):
    other_geometry = mapping(box(-43.939, -19.919, -43.937, -19.917))

    response = client.post(
        validation_url(property_, suggestion),
        json={
            "status": "corrected",
            "geometry": other_geometry,
            "name": "Mata revisada",
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["validation_status"] == "corrected"
    assert payload["name"] == "Mata revisada"
    db_session.refresh(suggestion)
    assert to_shape(suggestion.geometry).equals(shape(other_geometry))
    assert suggestion.validation_status == "corrected"


def test_validation_rejects_geometry_outside_property(
    client, db_session, property_, suggestion
):
    response = client.post(
        validation_url(property_, suggestion),
        json={"status": "corrected", "geometry": OUTSIDE_POLYGON},
    )

    assert response.status_code == 422
    db_session.refresh(suggestion)
    assert suggestion.validation_status == "pending_confirmation"


def test_patch_cannot_set_validation_status(client, property_, suggestion):
    response = client.patch(
        f"/api/v1/properties/{property_.id}/elements/{suggestion.id}",
        json={"validation_status": "confirmed"},
    )

    assert response.status_code == 422


def test_validation_rejects_correction_without_change_http(
    client, db_session, property_, suggestion
):
    response = client.post(
        validation_url(property_, suggestion),
        json={"status": "corrected"},
    )

    assert response.status_code == 422
    db_session.refresh(suggestion)
    assert suggestion.validation_status == "pending_confirmation"


def test_validation_isolated_by_owner(other_client, db_session, property_, suggestion):
    response = other_client.post(
        validation_url(property_, suggestion), json={"status": "confirmed"}
    )

    assert response.status_code == 404
    db_session.refresh(suggestion)
    assert suggestion.validation_status == "pending_confirmation"
