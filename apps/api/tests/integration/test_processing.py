from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape, to_shape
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
SNAPSHOT: dict[str, Any] = {
    "status": "ok",
    "stale": False,
    "generated_at": "2026-12-21T10:00:00+00:00",
    "sources": [
        {
            "name": "OpenStreetMap",
            "url": "https://overpass-api.de/api/interpreter",
            "license": "ODbL",
            "fetched_at": "2026-12-21T10:00:00+00:00",
            "method": "overpass",
        }
    ],
    "vegetation": {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "id": "way/11",
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [-43.938, -19.918],
                            [-43.936, -19.918],
                            [-43.936, -19.916],
                            [-43.938, -19.916],
                            [-43.938, -19.918],
                        ]
                    ],
                },
                "properties": {
                    "osm_id": 11,
                    "osm_type": "way",
                    "osm_timestamp": "2026-12-20T10:00:00+00:00",
                    "tags": {"natural": "wood", "name": "Mata"},
                },
            }
        ],
    },
    "water": {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "id": "node/12",
                "geometry": {"type": "Point", "coordinates": [-43.935, -19.915]},
                "properties": {
                    "osm_id": 12,
                    "osm_type": "node",
                    "osm_timestamp": "2026-12-20T10:00:00+00:00",
                    "tags": {"natural": "spring"},
                },
            }
        ],
    },
    "buildings": {"type": "FeatureCollection", "features": []},
    "limitations": [],
}


@pytest.fixture
def users(db_session):
    owner = User(
        name="Produtor usuário",
        email="owner@processamento.simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor",
        email="other@processamento.simulado.local",
        password_hash="simulado",
    )
    db_session.add_all([owner, other])
    db_session.commit()
    return owner, other


@pytest.fixture
def property_(db_session, users):
    property_record = Property(
        owner_id=users[0].id,
        name="Fazenda Processamento",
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
def client(db_session, users, monkeypatch):
    monkeypatch.setattr(
        "agrodigital.routers.processing.load_or_refresh_terrain",
        lambda property_record, session, settings, http_client: SNAPSHOT,
    )
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[0]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def other_client(db_session, users, monkeypatch):
    monkeypatch.setattr(
        "agrodigital.routers.processing.load_or_refresh_terrain",
        lambda property_record, session, settings, http_client: SNAPSHOT,
    )
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[1]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_process_creates_traceable_suggestions(client, db_session, property_, users):
    response = client.post(f"/api/v1/properties/{property_.id}/process")

    assert response.status_code == 200
    payload = response.json()
    assert payload["created"] == 2
    assert len(payload["suggestions"]) == 2
    records = db_session.scalars(
        select(TerritoryElement).where(TerritoryElement.property_id == property_.id)
    ).all()
    assert len(records) == 2
    assert all(item.validation_status == "pending_confirmation" for item in records)
    assert all(item.created_by == users[0].id for item in records)
    assert all(item.source_id is not None for item in records)
    assert {
        item.attributes["suggestion_key"] for item in records
    } == {
        "OpenStreetMap:way:11:vegetation",
        "OpenStreetMap:node:12:mina",
    }
    assert all(
        to_shape(item.geometry).covered_by(shape(POLYGON)) for item in records
    )


def test_property_read_includes_pending_suggestions(client, property_):
    client.post(f"/api/v1/properties/{property_.id}/process")

    response = client.get(f"/api/v1/properties/{property_.id}")

    assert response.status_code == 200
    categories = {item["category"] for item in response.json()["inferences"]}
    assert {"vegetation", "mina"} <= categories


def test_process_is_idempotent_for_pending_suggestions(client, db_session, property_):
    first = client.post(f"/api/v1/properties/{property_.id}/process")
    second = client.post(f"/api/v1/properties/{property_.id}/process")

    assert first.json()["created"] == 2
    assert second.json()["created"] == 0
    assert second.json()["updated"] == 2
    records = db_session.scalars(
        select(TerritoryElement).where(TerritoryElement.property_id == property_.id)
    ).all()
    assert len(records) == 2


def test_process_keeps_decided_suggestion(client, db_session, property_):
    client.post(f"/api/v1/properties/{property_.id}/process")
    records = db_session.scalars(
        select(TerritoryElement).where(TerritoryElement.property_id == property_.id)
    ).all()
    decided = next(item for item in records if item.category == "vegetation")
    decided.validation_status = "confirmed"
    db_session.commit()

    response = client.post(f"/api/v1/properties/{property_.id}/process")

    assert response.json()["skipped"] == 1
    db_session.refresh(decided)
    assert decided.validation_status == "confirmed"


def test_process_isolated_by_owner(other_client, db_session, property_):
    response = other_client.post(f"/api/v1/properties/{property_.id}/process")

    assert response.status_code == 404
    records = db_session.scalars(
        select(TerritoryElement).where(TerritoryElement.property_id == property_.id)
    ).all()
    assert records == []
