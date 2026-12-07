from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import box

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.terrain import get_terrain_client


class FakeSession:
    def __init__(self, property_: object | None, snapshot: object | None) -> None:
        self._property = property_
        self._snapshot = snapshot
        self._property_read = False
        self.added: list[object] = []
        self.committed = False

    def scalar(self, _statement: object) -> object | None:
        if not self._property_read:
            self._property_read = True
            return self._property
        return self._snapshot

    def add(self, value: object) -> None:
        self.added.append(value)

    def commit(self) -> None:
        self.committed = True

    def refresh(self, _value: object) -> None:
        return None


class FailingClient:
    def get(self, *_args: object, **_kwargs: object) -> object:
        raise httpx.ConnectError("offline", request=httpx.Request("GET", "https://x"))

    def post(self, *_args: object, **_kwargs: object) -> object:
        raise httpx.ConnectError("offline", request=httpx.Request("POST", "https://x"))


def _sample_property(owner_id: object):
    return SimpleNamespace(
        id=uuid4(),
        owner_id=owner_id,
        name="Fazenda",
        geometry=from_shape(box(-42.8, -20.9, -42.7, -20.8), srid=4326),
        area_ha=Decimal("12.3"),
        perimeter_m=Decimal("1500"),
        fiscal_module_ha=None,
        size_class=None,
        municipality="São Geraldo",
        state="MG",
        activities=["agricultura"],
        geometry_source="user_drawing",
        validation_status="validated",
        created_at=datetime(2026, 12, 4, tzinfo=timezone.utc),
    )


@pytest.fixture
def fake_user():
    return SimpleNamespace(id=uuid4(), name="Produtor", is_active=True)


def test_terrain_requires_authentication():
    with TestClient(app) as client:
        response = client.get(f"/api/v1/properties/{uuid4()}/terrain")

    assert response.status_code == 401


def test_terrain_returns_404_for_other_owner(fake_user):
    session = FakeSession(property_=None, snapshot=None)
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{uuid4()}/terrain")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 404


def test_terrain_returns_unavailable_when_providers_fail(fake_user):
    property_ = _sample_property(fake_user.id)
    session = FakeSession(property_=property_, snapshot=None)
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_terrain_client] = lambda: FailingClient()
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{property_.id}/terrain")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "unavailable"
    assert body["stale"] is False
    assert body["topography"] is None
    assert body["vegetation"]["features"] == []
    assert body["water"]["features"] == []
    assert body["limitations"]


def test_terrain_returns_open_meteo_and_osm_data(fake_user):
    property_ = _sample_property(fake_user.id)
    session = FakeSession(property_=property_, snapshot=None)

    def handler(request: httpx.Request) -> httpx.Response:
        if "elevation" in str(request.url):
            latitudes = str(request.url.params.get("latitude", "")).split(",")
            count = len([value for value in latitudes if value])
            elevations = [400.0 + (index % 5) * 10 for index in range(count)]
            return httpx.Response(200, json={"elevation": elevations})
        return httpx.Response(
            200,
            json={
                "elements": [
                    {
                        "type": "node",
                        "id": 10,
                        "lat": -20.85,
                        "lon": -42.75,
                        "tags": {"natural": "water"},
                    },
                    {
                        "type": "way",
                        "id": 11,
                        "geometry": [
                            {"lat": -20.9, "lon": -42.8},
                            {"lat": -20.9, "lon": -42.7},
                            {"lat": -20.8, "lon": -42.7},
                            {"lat": -20.9, "lon": -42.8},
                        ],
                        "tags": {"natural": "wood"},
                    },
                ]
            },
        )

    client = httpx.Client(transport=httpx.MockTransport(handler))
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_terrain_client] = lambda: client
    try:
        with TestClient(app) as test_client:
            response = test_client.get(f"/api/v1/properties/{property_.id}/terrain")
    finally:
        app.dependency_overrides.clear()
        client.close()

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["topography"]["min_elevation_m"] == 400.0
    assert body["topography"]["max_elevation_m"] == 440.0
    assert body["topography"]["sample_count"] >= 20
    assert len(body["vegetation"]["features"]) == 1
    assert len(body["water"]["features"]) == 1
    assert session.committed is True
